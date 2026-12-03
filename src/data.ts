import Dexie, { type EntityTable } from 'dexie'

export const categories = ['Tops', 'Bottoms', 'Outerwear', 'Shoes', 'Dresses', 'Accessories', 'Other'] as const
export type Category = (typeof categories)[number]

export interface Item {
  id: string
  photo: Blob
  category: Category
  name?: string
  brand?: string
  price?: number
  purchaseDate?: string
  archived: boolean
  createdAt: string
}

export interface Wear {
  itemId: string
  date: string
  source: 'manual' | 'selfie'
}

export class ClosetDatabase extends Dexie {
  items!: EntityTable<Item, 'id'>
  wears!: Dexie.Table<Wear, [string, string]>

  constructor(name = 'buon') {
    super(name)
    this.version(1).stores({ items: 'id', wears: '[itemId+date], itemId, date' })
  }
}

export const db = new ClosetDatabase()

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-')
}

export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith('0000')) return false
  const parsed = new Date(value)
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value
}

export function daysAgo(days: number, now = new Date()) {
  const date = new Date(now)
  date.setDate(date.getDate() - days)
  return localDate(date)
}

export type NewItem = Omit<Item, 'id' | 'archived' | 'createdAt'>

export function addItem(fields: NewItem, database = db) {
  return database.items.add({
    ...fields,
    id: crypto.randomUUID(),
    archived: false,
    createdAt: new Date().toISOString(),
  })
}

export async function logWears(itemIds: string[], date: string, database = db) {
  if (!validDate(date) || date > localDate()) throw new Error('Choose today or a past date.')
  return database.transaction('rw', database.items, database.wears, async () => {
    let count = 0
    for (const id of new Set(itemIds)) {
      const item = await database.items.get(id)
      if (!item || item.archived || await database.wears.get([id, date])) continue
      await database.wears.add({ itemId: id, date, source: 'manual' })
      count++
    }
    return count
  })
}

export function setArchived(itemId: string, archived: boolean, database = db) {
  return database.items.update(itemId, { archived })
}

/** Replaces an item's editable fields; fields left undefined are cleared. */
export function updateItem(itemId: string, fields: NewItem, database = db) {
  return database.transaction('rw', database.items, async () => {
    const item = await database.items.get(itemId)
    if (!item) throw new Error('This item no longer exists.')
    const { id, archived, createdAt } = item
    await database.items.put({ ...fields, id, archived, createdAt })
  })
}

/** Permanently removes an item and its whole wear history. */
export function deleteItem(itemId: string, database = db) {
  return database.transaction('rw', database.items, database.wears, async () => {
    await database.wears.where('itemId').equals(itemId).delete()
    await database.items.delete(itemId)
  })
}

export function removeWear(itemId: string, date: string, database = db) {
  return database.wears.delete([itemId, date])
}

export function summarize(items: Item[], wears: Wear[]) {
  const history = new Map<string, string[]>()
  for (const wear of wears) {
    const dates = history.get(wear.itemId) ?? []
    dates.push(wear.date)
    history.set(wear.itemId, dates)
  }
  return items.map(item => {
    const dates = (history.get(item.id) ?? []).sort().reverse()
    return { ...item, dates, count: dates.length, lastWorn: dates[0], cost: costPerWear(item.price, dates.length) }
  })
}

export type ItemSummary = ReturnType<typeof summarize>[number]

export function costPerWear(price: number | undefined, count: number) {
  return price === undefined || count === 0 ? undefined : price / count
}

export function nameOf(item: Item) {
  return item.name || item.category
}
