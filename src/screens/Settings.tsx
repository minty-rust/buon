import { useEffect, useState } from 'react'
import { Download, FolderOpen, Share } from 'lucide-react'
import type { ItemSummary } from '../data'
import { exportBackup, parseBackup, restoreBackup } from '../backup'
import { saveFile } from '../saveFile'
import { Heading, ItemList } from '../components'
import { wearLabel } from '../format'

/** Runs an action with the app's busy state; the action may return a confirmation message. */
export type Run = (action: () => Promise<string | void>) => Promise<boolean>

export function Settings({ items, wearCount, busy, run, onOpen }: {
  items: ItemSummary[]; wearCount: number; busy: boolean; run: Run; onOpen: (id: string) => void
}) {
  return <>
    <Heading title="Settings" />
    <div className="settings-grid">
      <StorageSection busy={busy} run={run} changeKey={`${items.length}:${wearCount}`} />
      <BackupSection busy={busy} run={run} />
      <section className="panel"><h2>Archived items</h2>
        <ItemList items={items.filter(item => item.archived)} onOpen={onOpen} label={item => wearLabel(item.count)} empty="No archived items." />
      </section>
    </div>
  </>
}

function StorageSection({ busy, run, changeKey }: { busy: boolean; run: Run; changeKey: string }) {
  const [usage, setUsage] = useState<number>()
  const [persistent, setPersistent] = useState<boolean>()
  const storage = navigator.storage
  const canPersist = typeof storage?.persist === 'function'

  useEffect(() => {
    void storage?.estimate?.().then(estimate => setUsage(estimate.usage)).catch(() => setUsage(undefined))
    void storage?.persisted?.().then(setPersistent).catch(() => setPersistent(undefined))
  }, [changeKey, storage])

  return <section className="panel"><h2>Device storage</h2>
    <p>{usage === undefined ? 'Storage estimate unavailable' :
      `${(usage / 1024 / 1024).toLocaleString('en-AU', { maximumFractionDigits: 2 })} MB used on this device`}</p>
    <p className="muted">{persistent ? 'Persistent storage is enabled.' : 'Photos and wear history are stored on this device.'}</p>
    {canPersist && !persistent && <button className="button secondary" disabled={busy} onClick={() => void run(async () => {
      const granted = await storage.persist()
      setPersistent(granted)
      return granted ? 'Persistent storage enabled.' : 'Your browser didn’t grant persistent storage.'
    })}>Request persistent storage</button>}
  </section>
}

function BackupSection({ busy, run }: { busy: boolean; run: Run }) {
  // A prepared backup waiting for a second tap, when the share sheet needs a fresh tap.
  const [pending, setPending] = useState<File>()

  async function save(file: File) {
    const result = await saveFile(file)
    setPending(result === 'needs-tap' ? file : undefined)
    return result === 'saved' ? 'Backup exported.' : undefined
  }

  function restore(file?: File) {
    if (!file) return
    void run(async () => {
      const backup = parseBackup(await file.text())
      if (!window.confirm(`Replace your current closet and wear history with this backup of ${backup.items.length} items and ${wearLabel(backup.wears.length)}?`)) return
      await restoreBackup(backup)
      return 'Backup restored.'
    })
  }

  return <section className="panel"><h2>Backups</h2><p className="muted">Export your closet, photos, and wear history in a single file.</p>
    <div className="actions">
      {pending ?
        <button className="button primary" disabled={busy} onClick={() => void run(() => save(pending))}><Share size={18} /> Save backup file</button> :
        <button className="button secondary" disabled={busy} onClick={() => void run(async () => save(await exportBackup()))}>
          <Download size={18} /> Export backup</button>}
      <label className="button secondary file-control"><FolderOpen size={18} /> Import backup
        <input type="file" aria-label="Import backup" accept=".json,application/json" disabled={busy} onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          restore(file)
        }} />
      </label>
    </div>
  </section>
}
