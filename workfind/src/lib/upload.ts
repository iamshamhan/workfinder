import { createClient } from '@/lib/supabase/client'

const MB = 1024 * 1024
const PHOTOS = ['image/jpeg', 'image/png', 'image/webp']
const DOCUMENTS = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']

/** The same limits as the storage buckets in supabase/migrations. */
const BUCKETS = {
  'profile-pictures': { max: 5 * MB, types: PHOTOS },
  'business-logos': { max: 5 * MB, types: PHOTOS },
  'cover-images': { max: 10 * MB, types: PHOTOS },
  'listing-images': { max: 10 * MB, types: PHOTOS },
  'job-attachments': { max: 20 * MB, types: PHOTOS },
  'chat-attachments': { max: 20 * MB, types: [...PHOTOS, 'image/gif', ...DOCUMENTS] },
}

/** An id made in the browser. `crypto.randomUUID` is missing when a phone opens the site over plain http. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * Uploads a file from the browser. The storage rules check the first folder,
 * so it must be the owner's id (see the storage migration for which id).
 */
export async function upload(bucket: keyof typeof BUCKETS, folder: string, file: File) {
  const { max, types } = BUCKETS[bucket]
  if (!types.includes(file.type)) {
    throw new Error(`${file.name} can't be used here. Choose a ${types === PHOTOS ? 'JPG, PNG or WebP photo' : 'photo, PDF or Word document'}.`)
  }
  if (file.size > max) throw new Error(`${file.name} is too big. The limit is ${max / MB} MB.`)

  const name = file.name.replace(/[^a-zA-Z0-9.-]+/g, '-').slice(-60)
  const storage = createClient().storage.from(bucket)
  const { data, error } = await storage.upload(`${folder}/${newId().slice(0, 8)}-${name}`, file)
  if (error) {
    console.error('Upload failed:', error)
    throw new Error(`${file.name} was not uploaded. Check your connection and try again.`)
  }
  return { path: data.path, url: storage.getPublicUrl(data.path).data.publicUrl }
}
