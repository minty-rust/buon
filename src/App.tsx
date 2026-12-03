import { useState } from 'react'
import { BarChart3, Check, Settings2, Shirt } from 'lucide-react'
import { addItem, deleteItem, logWears, nameOf, removeWear, setArchived, updateItem } from './data'
import { forgetPhoto } from './photoUrls'
import type { ClosetFilter } from './closetView'
import { Empty } from './components'
import { formatDay, wearLabel } from './format'
import { useCloset } from './useCloset'
import { Closet } from './screens/Closet'
import { AddItem } from './screens/AddItem'
import { ItemDetail } from './screens/ItemDetail'
import { Insights } from './screens/Insights'
import { Settings, type Run } from './screens/Settings'

type Page = 'closet' | 'add' | 'edit' | 'detail' | 'insights' | 'settings'
type Tab = 'closet' | 'insights' | 'settings'

const tabs = [
  { page: 'closet', label: 'Closet', Icon: Shirt },
  { page: 'insights', label: 'Insights', Icon: BarChart3 },
  { page: 'settings', label: 'Settings', Icon: Settings2 },
] as const

/** Navigation, shared messages and the busy state; each screen owns its own UI. */
export function App() {
  const closet = useCloset()
  const [page, setPage] = useState<Page>('closet')
  const [tab, setTab] = useState<Tab>('closet')
  const [itemId, setItemId] = useState('')
  const [filter, setFilter] = useState<ClosetFilter>({ category: 'All', sort: 'most' })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function go(next: Page) {
    setPage(next)
    if (next === 'closet' || next === 'insights' || next === 'settings') setTab(next)
    setError('')
    setNotice('')
    window.scrollTo(0, 0)
  }

  function openItem(id: string) {
    setItemId(id)
    go('detail')
  }

  const run: Run = async action => {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const message = await action()
      if (message) setNotice(message)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const log = (ids: string[], date: string) => run(async () => {
    const count = await logWears(ids, date)
    return count ? `${wearLabel(count)} logged.` : 'This wear was already logged.'
  })

  function screen() {
    if (closet === undefined) return <p role="status">Opening your closet…</p>
    if (closet === null) return <p className="message error" role="alert">Buon couldn’t open this browser’s local storage. Reload to try again.</p>
    const { items, wears } = closet
    const item = items.find(candidate => candidate.id === itemId)
    switch (page) {
      case 'closet':
        return <Closet items={items} filter={filter} onFilter={setFilter} busy={busy}
          onAdd={() => go('add')} onOpen={openItem} onLog={log} />
      case 'add':
        return <AddItem busy={busy} onCancel={() => go('closet')} onSave={fields => void run(async () => {
          await addItem(fields)
          setFilter({ category: 'All', sort: 'most' })
          go('closet')
          return 'Item added.'
        })} />
      case 'detail':
        return item ? <ItemDetail key={item.id} item={item} busy={busy} onBack={() => go(tab)}
          onLog={date => void log([item.id], date)}
          onRemoveWear={date => {
            if (!window.confirm(`Remove the wear on ${formatDay(date)}?`)) return
            void run(async () => {
              await removeWear(item.id, date)
              return 'Wear removed.'
            })
          }}
          onEdit={() => go('edit')}
          onDelete={() => {
            const history = item.count ? ` and its ${wearLabel(item.count)}` : ''
            if (!window.confirm(`Delete “${nameOf(item)}”${history} permanently? This can’t be undone. Archive it instead to keep its history.`)) return
            void run(async () => {
              await deleteItem(item.id)
              forgetPhoto(item.id)
              go(tab)
              return 'Item deleted.'
            })
          }}
          onToggleArchive={() => void run(async () => {
            await setArchived(item.id, !item.archived)
            return item.archived ? 'Item returned to your closet.' : 'Item archived.'
          })} /> :
          <Empty title="This item is unavailable" action={<button className="button secondary" onClick={() => go('closet')}>Back to closet</button>} />
      case 'edit':
        return item ? <AddItem key={item.id} item={item} busy={busy} onCancel={() => go('detail')} onSave={fields => void run(async () => {
          await updateItem(item.id, fields)
          if (fields.photo !== item.photo) forgetPhoto(item.id)
          go('detail')
          return 'Changes saved.'
        })} /> :
          <Empty title="This item is unavailable" action={<button className="button secondary" onClick={() => go('closet')}>Back to closet</button>} />
      case 'insights':
        return <Insights items={items} wears={wears} onOpen={openItem} />
      case 'settings':
        return <Settings items={items} wearCount={wears.length} busy={busy} run={run} onOpen={openItem} />
    }
  }

  return <div className="app">
    <header className="masthead">
      <div className="masthead-inner">
        <button className="brand" onClick={() => go('closet')} aria-label="Buon home">
          <span className="brand-icon"><Shirt size={18} strokeWidth={1.8} /></span>
          buon<span className="brand-period">.</span>
        </button>
        <nav aria-label="Main navigation">
          {tabs.map(({ page: target, label, Icon }) =>
            <button key={target} className={tab === target ? 'current' : ''} onClick={() => go(target)}><Icon size={18} />{label}</button>)}
        </nav>
      </div>
    </header>
    <main>
      {notice && <p className="message" role="status"><Check size={18} />{notice}</p>}
      {error && <p className="message error" role="alert">{error}</p>}
      {screen()}
    </main>
  </div>
}
