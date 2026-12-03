import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronRight, Shirt } from 'lucide-react'
import { nameOf, type ItemSummary } from './data'
import { photoUrl } from './photoUrls'

/** A saved item's photo; its URL is cached per item. */
export function ItemPhoto({ item, alt = '' }: { item: ItemSummary; alt?: string }) {
  return <img src={photoUrl(item.id, item.photo)} alt={alt} />
}

/** A photo that is not saved yet, such as the add-item preview. */
export function PreviewPhoto({ blob, alt }: { blob: Blob; alt: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return src ? <img src={src} alt={alt} /> : null
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="heading"><h1>{title}</h1>{children}</div>
}

export function Back({ onClick, label = 'Back to closet' }: { onClick: () => void; label?: string }) {
  return <button className="back" onClick={onClick}><ArrowLeft size={18} /> {label}</button>
}

export function Empty({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="empty">
    <div className="empty-icon"><Shirt size={34} strokeWidth={1.35} /></div>
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {action}
  </div>
}

export function ItemList({ items, onOpen, label, empty }: {
  items: ItemSummary[]; onOpen: (id: string) => void; label: (item: ItemSummary) => string; empty: string
}) {
  if (!items.length) return <p className="muted">{empty}</p>
  return <ul className="item-list">{items.map(item => <li key={item.id}>
    <button onClick={() => onOpen(item.id)}><span className="thumb"><ItemPhoto item={item} /></span>
      <span className="row-name">{nameOf(item)}{item.archived && <small>Archived</small>}</span>
      <span className="row-value">{label(item)}</span><ChevronRight aria-hidden="true" size={16} /></button>
  </li>)}</ul>
}
