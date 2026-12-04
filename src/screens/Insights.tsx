import type { ItemSummary, Wear } from '../data'
import { Heading, ItemList } from '../components'
import { formatMoney, formatMonth, pieceLabel, wearLabel } from '../format'
import { insights } from '../insights'

export function Insights({ items, wears, onOpen }: { items: ItemSummary[]; wears: Wear[]; onOpen: (id: string) => void }) {
  const stats = insights(items, wears)
  const byWears = (item: ItemSummary) => wearLabel(item.count)
  const lists = [
    { title: 'Most loved', subtitle: 'Most worn', items: stats.mostWorn, label: byWears, empty: 'Log a wear to see the pieces you love most.' },
    { title: 'Needs some love', subtitle: 'Least worn', items: stats.leastWorn, label: byWears, empty: 'Log a wear to see which pieces need some love.' },
    { title: 'Best value', subtitle: 'Cost per wear', items: stats.costPerWear, label: (item: ItemSummary) => formatMoney(item.cost!), empty: 'Add a price and log a wear to see your best value pieces.' },
    { title: 'Waiting for their debut', subtitle: 'Never worn', items: stats.neverWorn, label: byWears, empty: 'Nothing waiting. You’ve worn everything!' },
  ]
  const maxWears = Math.max(1, ...stats.monthly.map(month => month.count))

  return <>
    <Heading title="Insights" />
    <p className="intro">{wearLabel(wears.length)} across {pieceLabel(stats.wornCount)}</p>
    <div className="insights-grid">
      {lists.map(({ title, subtitle, ...list }) => <section className="panel" key={title}>
        <h2>{title}</h2><span className="panel-subtitle">{subtitle}</span>
        <ItemList {...list} onOpen={onOpen} />
      </section>)}
      <section className="panel monthly"><h2>Wears per month</h2>
        {stats.monthly.length ? <ul className="months">{stats.monthly.map(({ month, count }) => <li key={month}>
          <span>{formatMonth(month)}</span>
          <div className="bar" aria-hidden="true"><div style={{ width: `${100 * count / maxWears}%` }} /></div>
          <strong>{count}</strong>
        </li>)}</ul> : <p className="muted">Monthly totals appear after your first wear.</p>}
      </section>
    </div>
  </>
}
