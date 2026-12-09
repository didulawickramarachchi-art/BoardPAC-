import { api } from './client'
import { FILE_ENDPOINTS } from './endpoints'
import { uploadedFilePath } from './response'

export const publicImageUrl = value => {
  if (!value) return ''
  try {
    // Upload responses commonly return a root-relative path. Resolve those
    // against the API origin so the browser requests the file from the backend.
    const apiBaseUrl = api.defaults.baseURL || window.location.origin
    const url = new URL(value, `${new URL(apiBaseUrl, window.location.origin).origin}/`)
    if (url.pathname.startsWith('/api/files/public/')) return `${url.pathname}${url.search}`
    return url.href
  } catch {
    return value
  }
}

export const uploadFile = async ({ file, meetingId, paperId, onProgress }) => {
  const body = new FormData()
  body.append('file', file, file.name)
  if (meetingId != null) body.append('meetingId', meetingId)
  if (paperId != null) body.append('paperId', paperId)
  const { data } = await api.post(FILE_ENDPOINTS.upload, body, { onUploadProgress: onProgress })
  return uploadedFilePath(data)
}

export const loadImage = async url => {
  if (!url) return ''
  const { data } = await api.get(url, { responseType: 'blob' })
  return URL.createObjectURL(data)
}

export const downloadFile = async (url, fallbackName = 'document', config = {}) => {
  if (!url) throw new Error('A download URL is required.')
  const { data, headers } = await api.get(url, { ...config, responseType: 'blob' })
  const objectUrl = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  const disposition = headers?.['content-disposition'] || ''
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1]
  anchor.download = encodedName ? decodeURIComponent(encodedName) : plainName || fallbackName
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0)
}
