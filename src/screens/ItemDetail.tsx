import { useState } from 'react'
import { Archive, Check, Pencil, Trash2, X } from 'lucide-react'
import { daysAgo, localDate, nameOf, type ItemSummary } from '../data'
import { Back, Heading, ItemPhoto } from '../components'
import { formatDay, formatMoney } from '../format'
import { useToday } from '../useToday'

export function ItemDetail({ item, busy, onBack, onLog, onRemoveWear, onEdit, onToggleArchive, onDelete }: {
  item: ItemSummary
  busy: boolean
  onBack: () => void
  onLog: (date: string) => void
  onRemoveWear: (date: string) => void
  onEdit: () => void
  onToggleArchive: () => void
  onDelete: () => void
}) {
  const today = useToday()
  const [pastDate, setPastDate] = useState('')
  const [backdating, setBackdating] = useState(false)
  const logged = item.dates.includes(today)

  return <>
    <Back onClick={onBack} label="Back" />
    <Heading title={nameOf(item)} />
    <p className="intro">{[item.category, item.brand, item.archived && 'Archived'].filter(Boolean).join(' · ')}</p>
    <div className="detail-grid">
      <div className="detail-photo"><ItemPhoto item={item} alt={nameOf(item)} /></div>
      <div className="detail-content">
        <dl className="metrics">
          <div><dt>Total wears</dt><dd>{item.count}</dd></div>
          <div><dt>Last worn</dt><dd>{item.lastWorn ? formatDay(item.lastWorn) : 'Never'}</dd></div>
          {item.cost !== undefined && <div><dt>Cost per wear</dt><dd>{formatMoney(item.cost)}</dd></div>}
        </dl>
        {!item.archived && <>
          <div className="actions">
            <button className="button primary" disabled={busy || logged} onClick={() => onLog(localDate())}>
              <Check size={18} />{logged ? 'Logged today' : 'Wore it today'}</button>
            <button className="button secondary" disabled={busy} aria-expanded={backdating} onClick={() => setBackdating(!backdating)}>Log a past date</button>
          </div>
          {backdating && <form className="date-form" onSubmit={event => { event.preventDefault(); onLog(pastDate) }}>
            <label><span className="sr-only">Past wear date</span>
              <input type="date" value={pastDate} max={daysAgo(1)} required onChange={event => setPastDate(event.target.value)} /></label>
            <button className="button secondary" type="submit" disabled={busy || !pastDate}>Save date</button>
          </form>}
        </>}
        <section className="history">
          <h2>Wear history</h2>
          {item.dates.length ? <ul>{item.dates.map(date => <li key={date}><time dateTime={date}>{formatDay(date)}</time>
            <button className="icon-button" disabled={busy} aria-label={`Remove wear on ${formatDay(date)}`}
              onClick={() => onRemoveWear(date)}><X size={16} /></button></li>)}</ul> :
            <p>No wears logged yet.</p>}
        </section>
        <div className="actions">
          <button className="button secondary" disabled={busy} onClick={onEdit}><Pencil size={18} /> Edit item</button>
          <button className="button secondary" disabled={busy} onClick={onToggleArchive}>
            <Archive size={18} /> {item.archived ? 'Return to closet' : 'Archive item'}</button>
          <button className="button secondary danger" disabled={busy} onClick={onDelete}><Trash2 size={18} /> Delete item</button>
        </div>
      </div>
    </div>
  </>
}
