// One object URL per item photo for the lifetime of the page. Every database query returns
// new Blob objects, so without this cache each wear logged would re-create every photo URL
// and make the grid flicker. Call forgetPhoto when an item's photo is replaced or deleted.
const cache = new Map<string, { size: number; url: string }>()

export function photoUrl(itemId: string, photo: Blob) {
  const cached = cache.get(itemId)
  if (cached?.size === photo.size) return cached.url
  if (cached) URL.revokeObjectURL(cached.url)
  const url = URL.createObjectURL(photo)
  cache.set(itemId, { size: photo.size, url })
  return url
}

export function forgetPhoto(itemId: string) {
  const cached = cache.get(itemId)
  if (cached) URL.revokeObjectURL(cached.url)
  cache.delete(itemId)
}
