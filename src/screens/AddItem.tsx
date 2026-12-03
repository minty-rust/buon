import { useState, type FormEvent } from 'react'
import { Camera, ImagePlus, Upload } from 'lucide-react'
import { categories, localDate, validDate, type Category, type Item, type NewItem } from '../data'
import { compressPhoto } from '../images'
import { Back, Heading, PreviewPhoto } from '../components'

/** Adds a new item, or edits `item` when it is given. */
export function AddItem({ item, busy, onSave, onCancel }: {
  item?: Item
  busy: boolean
  onSave: (fields: NewItem) => void
  onCancel: () => void
}) {
  const [photo, setPhoto] = useState<Blob | undefined>(item?.photo)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  async function choose(file?: File) {
    if (!file) return
    setError('')
    setProcessing(true)
    try {
      setPhoto(await compressPhoto(file))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open the photo.')
    } finally {
      setProcessing(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!photo || processing || busy) return
    const fields = new FormData(event.currentTarget)
    const read = (key: string) => String(fields.get(key) ?? '').trim() || undefined
    const category = read('category') as Category
    if (!categories.includes(category)) return
    const price = read('price')
    const purchaseDate = read('purchaseDate')
    if (purchaseDate && (!validDate(purchaseDate) || purchaseDate > localDate())) {
      setError('Choose today or a past purchase date.')
      return
    }
    onSave({
      photo, category, name: read('name'), brand: read('brand'),
      price: price === undefined ? undefined : Number(price), purchaseDate,
    })
  }

  const photoInput = (capture: boolean) => <input type="file" accept="image/*" capture={capture ? 'environment' : undefined}
    aria-label={capture ? 'Take photo' : 'Upload photo'} disabled={processing || busy}
    onChange={event => { void choose(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />

  return <>
    <Back onClick={onCancel} label={item ? 'Back' : undefined} />
    <Heading title={item ? 'Edit item' : 'Add an item'} />
    <form className="item-form" onSubmit={submit}>
      <div>
        <div className="photo-area">{photo ? <PreviewPhoto blob={photo} alt="Item preview" /> : <ImagePlus size={42} strokeWidth={1.3} />}</div>
        <div className="photo-actions">
          <label className="button secondary file-control"><Camera size={18} /> {item ? 'Retake photo' : 'Take photo'}{photoInput(true)}</label>
          <label className="button secondary file-control"><Upload size={18} /> {item ? 'Replace photo' : 'Upload photo'}{photoInput(false)}</label>
        </div>
        {processing && <p role="status">Preparing photo…</p>}
        {error && <p className="message error" role="alert">{error}</p>}
      </div>
      <fieldset disabled={busy}>
        <label>Category <span className="required">*</span><select name="category" required defaultValue={item?.category ?? ''}>
          <option value="" disabled>Choose a category</option>
          {categories.map(category => <option key={category}>{category}</option>)}
        </select></label>
        <label>Name <input name="name" placeholder="e.g. Linen shirt" maxLength={100} defaultValue={item?.name} /></label>
        <label>Brand <input name="brand" maxLength={100} defaultValue={item?.brand} /></label>
        <label>Price (AUD) <input name="price" type="number" min="0" step="0.01" inputMode="decimal" defaultValue={item?.price} /></label>
        <label>Purchase date <input name="purchaseDate" type="date" max={localDate()} defaultValue={item?.purchaseDate} /></label>
        <button className="button primary" disabled={!photo || processing || busy} type="submit">{item ? 'Save changes' : 'Save item'}</button>
      </fieldset>
    </form>
  </>
}
