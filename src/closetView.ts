import { daysAgo, localDate, nameOf, type Category, type ItemSummary } from './data'

export type Sort = 'most' | 'least' | 'stale'
export type CategoryFilter = Category | 'All'
export interface ClosetFilter { category: CategoryFilter; sort: Sort }

export const sortLabels: Record<Sort, string> = {
  most: 'Most worn',
  least: 'Least worn',
  stale: 'Not worn in 90+ days',
}

const byName = (left: ItemSummary, right: ItemSummary) => nameOf(left).localeCompare(nameOf(right))

function inCategory(items: ItemSummary[], category: CategoryFilter) {
  return items.filter(item => !item.archived && (category === 'All' || item.category === category))
}

/** Unworn for 90+ days: last worn on or before the cutoff, or never worn and added before it. */
function isStale(item: ItemSummary, cutoff: string) {
  return (item.lastWorn ?? localDate(new Date(item.createdAt))) <= cutoff
}

/** Active items for the closet grid, filtered and sorted. */
export function closetItems(items: ItemSummary[], { category, sort }: ClosetFilter, now = new Date()) {
  const shown = inCategory(items, category)
  if (sort === 'stale') {
    const cutoff = daysAgo(90, now)
    return shown.filter(item => isStale(item, cutoff))
      .sort((left, right) => (left.lastWorn ?? '').localeCompare(right.lastWorn ?? '') || byName(left, right))
  }
  const direction = sort === 'most' ? -1 : 1
  return shown.sort((left, right) => direction * (left.count - right.count) || byName(left, right))
}

/** Active items for the "Log today" picker, alphabetical so pieces stay in place. */
export function pickerItems(items: ItemSummary[], category: CategoryFilter) {
  return inCategory(items, category).sort(byName)
}
