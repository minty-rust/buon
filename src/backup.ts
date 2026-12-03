import { categories, db, localDate, validDate, type Category, type Item, type Wear } from './data'

const imageTypes = ['image/jpeg', 'image/webp', 'image/png']

async function toBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  }
  return btoa(binary)
}

/**
 * The backup as one JSON file. Items are encoded one at a time into separate Blob parts,
 * so only one photo's base64 text is held as a string at once.
 */
export async function exportBackup(database = db) {
  const [items, wears] = await database.transaction('r', database.items, database.wears,
    () => Promise.all([database.items.toArray(), database.wears.toArray()]))
  const parts: BlobPart[] = ['{"format":"buon","version":1,"items":[']
  for (const [index, { photo, ...item }] of items.entries()) {
    const encoded = JSON.stringify({ ...item, photo: { type: photo.type, data: await toBase64(photo) } })
    parts.push(new Blob([index ? ',' : '', encoded]))
  }
  parts.push(`],"wears":${JSON.stringify(wears)}}`)
  return new File(parts, `buon-backup-${localDate()}.json`, { type: 'application/json' })
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Buon backup.')
  return value as Record<string, unknown>
}

export function parseBackup(raw: string) {
  const backup = object(JSON.parse(raw))
  if (backup.format !== 'buon' || backup.version !== 1 ||
      !Array.isArray(backup.items) || !Array.isArray(backup.wears)) {
    throw new Error('Choose a Buon version 1 backup.')
  }

  const ids = new Set<string>()
  const items: Item[] = backup.items.map(value => {
    const { id, name, brand, price, purchaseDate, category, archived, createdAt, photo } = object(value)
    const { type, data } = object(photo)
    if (typeof id !== 'string' || !id || ids.has(id) ||
        (name !== undefined && typeof name !== 'string') ||
        (brand !== undefined && typeof brand !== 'string') ||
        (price !== undefined && (typeof price !== 'number' || !Number.isFinite(price) || price < 0)) ||
        (purchaseDate !== undefined && !validDate(purchaseDate)) ||
        !categories.includes(category as Category) || typeof archived !== 'boolean' ||
        typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt)) ||
        typeof type !== 'string' || !imageTypes.includes(type) ||
        typeof data !== 'string' || !data) throw new Error('The backup contains an invalid item.')
    ids.add(id)
    const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0))
    return { id, name, brand, price, purchaseDate, category: category as Category, archived, createdAt, photo: new Blob([bytes], { type }) }
  })

  const itemDates = new Map<string, Set<string>>()
  const wears: Wear[] = backup.wears.map(value => {
    const { itemId, date, source } = object(value)
    if (typeof itemId !== 'string' || !ids.has(itemId) || !validDate(date) ||
        (source !== 'manual' && source !== 'selfie')) throw new Error('The backup contains an invalid wear.')
    const dates = itemDates.get(itemId) ?? new Set<string>()
    if (dates.has(date)) throw new Error('The backup contains duplicate wears.')
    dates.add(date)
    itemDates.set(itemId, dates)
    return { itemId, date, source }
  })
  return { items, wears }
}

export function restoreBackup({ items, wears }: ReturnType<typeof parseBackup>, database = db) {
  return database.transaction('rw', database.items, database.wears, async () => {
    await database.wears.clear()
    await database.items.clear()
    await database.items.bulkAdd(items)
    await database.wears.bulkAdd(wears)
  })
}
