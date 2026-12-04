import { nameOf, type ItemSummary, type Wear } from './data'

export function insights(items: ItemSummary[], wears: Wear[], listSize = 5) {
  const worn = items.filter(item => item.count > 0)
    .sort((left, right) => right.count - left.count || nameOf(left).localeCompare(nameOf(right)))
  const months = new Map<string, number>()
  for (const wear of wears) {
    const month = wear.date.slice(0, 7)
    months.set(month, (months.get(month) ?? 0) + 1)
  }
  return {
    wornCount: worn.length,
    mostWorn: worn.slice(0, listSize),
    leastWorn: worn.slice().reverse().slice(0, listSize),
    costPerWear: worn.filter(item => item.cost !== undefined).sort((left, right) => left.cost! - right.cost!).slice(0, listSize),
    neverWorn: items.filter(item => item.count === 0),
    /** Newest month first. */
    monthly: [...months.entries()].sort(([left], [right]) => right.localeCompare(left))
      .map(([month, count]) => ({ month, count })),
  }
}
