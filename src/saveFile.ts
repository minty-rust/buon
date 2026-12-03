// Hands a generated file to the user. In a Home Screen app on iOS a download link can leave
// the user stuck in a file preview, so there the share sheet ("Save to Files") is used.

function isHomeScreenApp() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

/**
 * Resolves to 'saved', 'cancelled', or 'needs-tap' when the share sheet requires a fresh tap
 * (the original tap expired while the file was being prepared); call again from a new tap.
 */
export async function saveFile(file: File): Promise<'saved' | 'cancelled' | 'needs-tap'> {
  if (!isHomeScreenApp() || !navigator.canShare?.({ files: [file] })) {
    download(file)
    return 'saved'
  }
  try {
    await navigator.share({ files: [file] })
    return 'saved'
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') return 'cancelled'
    if (cause instanceof DOMException && cause.name === 'NotAllowedError') return 'needs-tap'
    throw cause
  }
}
