import { useLiveQuery } from 'dexie-react-hooks'
import { db, summarize } from './data'

/**
 * Live view of the closet: undefined while loading, null if local storage cannot be opened.
 */
export function useCloset() {
  return useLiveQuery(async () => {
    try {
      const [items, wears] = await db.transaction('r', db.items, db.wears,
        () => Promise.all([db.items.toArray(), db.wears.toArray()]))
      return { items: summarize(items, wears), wears }
    } catch {
      return null
    }
  }, [])
}
