import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { categories, localDate, nameOf, type ItemSummary } from '../data'
import { closetItems, pickerItems, sortLabels, type ClosetFilter, type Sort } from '../closetView'
import { ItemPhoto, Empty, Heading } from '../components'
import { pieceLabel, wearLabel } from '../format'
import { useToday } from '../useToday'

/** The closet grid, which doubles as the "Log today" multi-select picker. */
export function Closet({ items, filter, onFilter, busy, onAdd, onOpen, onLog }: {
  items: ItemSummary[]
  filter: ClosetFilter
  onFilter: (filter: ClosetFilter) => void
  busy: boolean
  onAdd: () => void
  onOpen: (id: string) => void
  /** Resolves to true when the wears were saved. */
  onLog: (ids: string[], date: string) => Promise<boolean>
}) {
  const today = useToday()
  const [logging, setLogging] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const active = items.filter(item => !item.archived)
  const visible = logging ? pickerItems(items, filter.category) : closetItems(items, filter)
  const loggedToday = (item: ItemSummary) => item.dates.includes(today)
  const selection = selected.filter(id => active.some(item => item.id === id && !loggedToday(item)))

  function stopLogging() {
    setLogging(false)
    setSelected([])
  }

  function toggle(id: string) {
    setSelected(ids => ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id])
  }

  async function save() {
    if (await onLog(selection, localDate())) stopLogging()
  }

  return <>
    <Heading title={logging ? 'Log today' : 'Your closet'}>
      {logging ? <button className="button secondary" onClick={stopLogging} disabled={busy}>Cancel</button> :
        <div className="actions">
          <button className="button secondary" disabled={!active.length} onClick={() => {
            setLogging(true)
            onFilter({ ...filter, category: 'All' })
          }}><Check size={18} /> Log today</button>
          <button className="button primary" onClick={onAdd}><Plus size={19} /> Add item</button>
        </div>}
    </Heading>
    <p className="intro">{logging ? 'Select the pieces you wore today.' : `${pieceLabel(active.length)} in your wardrobe`}</p>
    <div className="toolbar">
      <div className="chips" aria-label="Filter by category">
        {(['All', ...categories] as const).map(option =>
          <button key={option} aria-pressed={filter.category === option} onClick={() => onFilter({ ...filter, category: option })}>{option}</button>)}
      </div>
      {!logging && <label className="sort"><span className="sr-only">Sort items</span>
        <select value={filter.sort} onChange={event => onFilter({ ...filter, sort: event.target.value as Sort })}>
          {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>}
    </div>
    {visible.length ? <div className="closet-grid">
      {visible.map(item => {
        const logged = logging && loggedToday(item)
        const checked = logging && (logged || selection.includes(item.id))
        return <button key={item.id} className={`item-card ${checked ? 'selected' : ''}`}
          aria-pressed={logging ? checked : undefined} disabled={logged || busy}
          onClick={() => logging ? toggle(item.id) : onOpen(item.id)}>
          <div className="card-image"><ItemPhoto item={item} />
            {logging ? <span className="checkmark">{checked && <Check size={17} />}</span> :
              <span className="wear-badge">{wearLabel(item.count)}</span>}
          </div>
          <div className="card-info"><strong>{nameOf(item)}</strong><span>{logged ? 'Logged today' : item.brand || item.category}</span></div>
        </button>
      })}
    </div> : !active.length && !logging ?
      <Empty title="Start with a piece" description="Take a photo or upload one to add your first item."
        action={<button className="button primary" onClick={onAdd}><Plus size={18} /> Add first item</button>} /> :
      <Empty title="No matching pieces" />}
    {logging && <div className="save-bar"><span>{selection.length} selected</span>
      <button className="button primary" onClick={() => void save()} disabled={busy || !selection.length}>Save wears</button>
    </div>}
  </>
}
