import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exportBackup, parseBackup, restoreBackup } from './backup'
import { addItem, ClosetDatabase, costPerWear, daysAgo, deleteItem, localDate, logWears, removeWear, summarize, updateItem } from './data'

let database: ClosetDatabase

beforeEach(() => {
  database = new ClosetDatabase(crypto.randomUUID())
})

afterEach(async () => {
  await database.delete()
})

function addShirt() {
  return addItem({ photo: new Blob(['photo bytes'], { type: 'image/jpeg' }), category: 'Tops', name: 'Shirt', price: 60 }, database)
}

describe('wears', () => {
  it('records each item at most once per day, including concurrent logs', async () => {
    const shirt = await addShirt()
    const coat = await addItem({ photo: new Blob(), category: 'Outerwear' }, database)
    const [first, second] = await Promise.all([
      logWears([shirt, coat, shirt], localDate(), database),
      logWears([shirt, coat], localDate(), database),
    ])
    expect(first + second).toBe(2)
    expect(await logWears([shirt], daysAgo(1), database)).toBe(1)
    await database.items.update(coat, { archived: true })
    expect(await logWears([coat, 'missing'], daysAgo(1), database)).toBe(0)
    expect(await database.wears.count()).toBe(3)
  })

  it('counts wears and uses the latest local calendar date', async () => {
    const shirt = await addShirt()
    await logWears([shirt], localDate(), database)
    await logWears([shirt], daysAgo(1), database)
    const [summary] = summarize(await database.items.toArray(), await database.wears.toArray())
    expect(summary).toMatchObject({ count: 2, lastWorn: localDate(), dates: [localDate(), daysAgo(1)], cost: 30 })
    await expect(logWears([shirt], '2025-02-30', database)).rejects.toThrow()
  })

  it('computes cost per wear for priced, worn pieces', () => {
    expect(costPerWear(75, 3)).toBe(25)
    expect(costPerWear(0, 1)).toBe(0)
    expect(costPerWear(60, 0)).toBeUndefined()
    expect(costPerWear(undefined, 2)).toBeUndefined()
  })
})

describe('editing and deleting', () => {
  it('updates fields, clears removed ones, and keeps id, archive state, and history', async () => {
    const shirt = await addShirt()
    await logWears([shirt], daysAgo(2), database)
    await database.items.update(shirt, { archived: true })
    const before = (await database.items.get(shirt))!
    const photo = new Blob(['new photo'], { type: 'image/webp' })
    await updateItem(shirt, { photo, category: 'Outerwear', brand: 'Uniqlo' }, database)
    const after = (await database.items.get(shirt))!
    expect(after).toMatchObject({ id: shirt, category: 'Outerwear', brand: 'Uniqlo', archived: true, createdAt: before.createdAt })
    expect(after.name).toBeUndefined()
    expect(after.price).toBeUndefined()
    expect(await after.photo.text()).toBe('new photo')
    expect(await database.wears.count()).toBe(1)
    await expect(updateItem('missing', { photo, category: 'Tops' }, database)).rejects.toThrow()
  })

  it('deletes an item with its wears and removes single wears', async () => {
    const shirt = await addShirt()
    const coat = await addItem({ photo: new Blob(), category: 'Outerwear' }, database)
    await logWears([shirt, coat], localDate(), database)
    await logWears([shirt], daysAgo(1), database)
    await removeWear(shirt, daysAgo(1), database)
    expect(await database.wears.where('itemId').equals(shirt).count()).toBe(1)
    await deleteItem(shirt, database)
    expect(await database.items.get(shirt)).toBeUndefined()
    expect(await database.wears.toArray()).toEqual([{ itemId: coat, date: localDate(), source: 'manual' }])
  })

  it('exports edited closets in the same version 1 backup format', async () => {
    const shirt = await addShirt()
    await updateItem(shirt, { photo: new Blob(['x'], { type: 'image/jpeg' }), category: 'Tops', name: 'Tee' }, database)
    const raw = JSON.parse(await (await exportBackup(database)).text())
    expect(raw).toMatchObject({ format: 'buon', version: 1 })
    expect(Object.keys(raw.items[0]).sort()).toEqual(['archived', 'category', 'createdAt', 'id', 'name', 'photo'])
    expect(parseBackup(JSON.stringify(raw)).items[0].name).toBe('Tee')
  })
})

describe('backups', () => {
  const exportText = async () => (await exportBackup(database)).text()

  it('round-trips images, archived items, and wear history and replaces existing data', async () => {
    const shirt = await addShirt()
    await logWears([shirt], daysAgo(3), database)
    await database.items.update(shirt, { archived: true })
    const backup = await exportText()
    const discarded = await addShirt()
    await logWears([discarded], localDate(), database)

    await restoreBackup(parseBackup(backup), database)
    expect(JSON.parse(await exportText())).toEqual(JSON.parse(backup))
    expect(await database.items.get(discarded)).toBeUndefined()
    expect(await database.wears.get([discarded, localDate()])).toBeUndefined()
    const item = await database.items.get(shirt)
    expect(item?.archived).toBe(true)
    expect(item?.photo.type).toBe('image/jpeg')
    expect(await item?.photo.text()).toBe('photo bytes')
  })

  it('encodes several large binary photos into one named JSON file', async () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, index) => (index * 7) % 256)
    for (const type of ['image/jpeg', 'image/webp']) {
      await addItem({ photo: new Blob([bytes], { type }), category: 'Shoes' }, database)
    }
    const file = await exportBackup(database)
    expect(file.name).toBe(`buon-backup-${localDate()}.json`)
    const { items } = parseBackup(await file.text())
    expect(items).toHaveLength(2)
    for (const item of items) expect(new Uint8Array(await item.photo.arrayBuffer())).toEqual(bytes)
  })

  it('rejects missing item references and rolls back a failed restore', async () => {
    const shirt = await addShirt()
    await logWears([shirt], localDate(), database)
    const raw = JSON.parse(await exportText())
    raw.wears[0].itemId = 'missing'
    expect(() => parseBackup(JSON.stringify(raw))).toThrow('invalid wear')

    const item = (await database.items.get(shirt))!
    await expect(restoreBackup({ items: [item, item], wears: [] }, database)).rejects.toThrow()
    expect(await database.items.count()).toBe(1)
    expect(await database.wears.count()).toBe(1)
  })
})
