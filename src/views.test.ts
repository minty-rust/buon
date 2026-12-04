import { describe, expect, it } from 'vitest'
import { closetItems, pickerItems } from './closetView'
import { summarize, type Item, type Wear } from './data'
import { insights } from './insights'
import { photoUrl } from './photoUrls'

const now = new Date(2026, 11, 1, 12)

function item(id: string, fields: Partial<Item> = {}): Item {
  return { id, name: id, photo: new Blob([id]), category: 'Tops', archived: false, createdAt: new Date(2026, 0, 1).toISOString(), ...fields }
}

const wear = (itemId: string, date: string): Wear => ({ itemId, date, source: 'manual' })

const items = summarize([
  item('shirt', { price: 90 }),
  item('tee', { price: 20 }),
  item('jeans', { category: 'Bottoms' }),
  item('new', { createdAt: new Date(2026, 10, 20).toISOString() }),
  item('old', { archived: true }),
], [
  wear('shirt', '2026-11-30'), wear('shirt', '2026-11-01'), wear('shirt', '2026-10-15'),
  wear('tee', '2026-08-01'), wear('old', '2026-11-30'),
])
const ids = (list: { id: string }[]) => list.map(entry => entry.id)

describe('closet view', () => {
  it('sorts active items by wears, then by name', () => {
    expect(ids(closetItems(items, { category: 'All', sort: 'most' }, now))).toEqual(['shirt', 'tee', 'jeans', 'new'])
    expect(ids(closetItems(items, { category: 'All', sort: 'least' }, now))).toEqual(['jeans', 'new', 'tee', 'shirt'])
  })

  it('shows pieces unworn for 90+ days, never-worn first, but not recent additions', () => {
    expect(ids(closetItems(items, { category: 'All', sort: 'stale' }, now))).toEqual(['jeans', 'tee'])
  })

  it('filters by category and lists the picker alphabetically', () => {
    expect(ids(closetItems(items, { category: 'Bottoms', sort: 'most' }, now))).toEqual(['jeans'])
    expect(ids(pickerItems(items, 'Tops'))).toEqual(['new', 'shirt', 'tee'])
  })
})

describe('insights', () => {
  it('ranks wear, cost per wear, never worn and monthly totals', () => {
    const stats = insights(items, [wear('shirt', '2026-11-30'), wear('shirt', '2026-11-01'), wear('tee', '2026-08-01')], 2)
    expect(ids(stats.mostWorn)).toEqual(['shirt', 'old'])
    expect(ids(stats.leastWorn)).toEqual(['tee', 'old'])
    expect(stats.costPerWear.map(entry => [entry.id, entry.cost])).toEqual([['tee', 20], ['shirt', 30]])
    expect(ids(stats.neverWorn)).toEqual(['jeans', 'new'])
    expect(stats.monthly).toEqual([{ month: '2026-11', count: 2 }, { month: '2026-08', count: 1 }])
    expect(ids(insights(items, [wear('shirt', '2026-11-30'), wear('tee', '2026-08-01')], 1).costPerWear)).toEqual(['tee'])
  })
})

describe('photo URLs', () => {
  it('reuses one URL per item across fresh Blob copies', () => {
    const first = photoUrl('shirt', new Blob(['photo']))
    expect(photoUrl('shirt', new Blob(['photo']))).toBe(first)
    expect(photoUrl('shirt', new Blob(['edited photo']))).not.toBe(first)
  })
})
