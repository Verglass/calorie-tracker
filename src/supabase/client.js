import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Fail fast with an actionable message instead of an opaque
// `createClient(undefined, undefined)` error later on.
const missing = []
if (!supabaseUrl) missing.push('VITE_SUPABASE_URL')
if (!supabaseAnonKey) missing.push('VITE_SUPABASE_ANON_KEY')
if (missing.length > 0) {
  throw new Error(
    `Missing Supabase environment ${missing.length > 1 ? 'variables' : 'variable'}: ${missing.join(', ')}. ` +
      'Copy .env.example to .env.local and fill in your project URL and anon key, then restart the dev server.',
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export const FOOD_ICON_BUCKET = 'food-icons'
export const MAX_ICON_BYTES = 2 * 1024 * 1024

// Extension is derived from the verified MIME type rather than the
// user-supplied filename, so a misleading filename cannot smuggle in
// an unsupported type.
const MIME_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

function randomId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Returns a user-facing problem string, or null when the file is acceptable. */
export function validateIconFile(file) {
  if (!file) return 'Choose an image file.'
  if (!MIME_EXTENSIONS[file.type]) {
    return 'Unsupported image type. Use PNG, JPEG, WebP, GIF or AVIF.'
  }
  if (file.size > MAX_ICON_BYTES) {
    const mb = MAX_ICON_BYTES / 1024 / 1024
    return `Image is too large. The limit is ${mb} MB.`
  }
  return null
}

/**
 * Upload a food icon to the caller's own folder in the food-icons bucket.
 * The storage policies confine each user to `user_<uid>/`.
 *
 * @param {File} file
 * @param {string} userId
 * @returns {Promise<{ publicUrl: string, path: string }>}
 */
export async function uploadFoodIcon(file, userId) {
  const problem = validateIconFile(file)
  if (problem) throw new Error(problem)
  if (!userId) throw new Error('You must be signed in.')

  const path = `user_${userId}/${randomId()}.${MIME_EXTENSIONS[file.type]}`

  const { error } = await supabase.storage.from(FOOD_ICON_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '31536000',
  })
  if (error) throw error

  const {
    data: { publicUrl },
  } = supabase.storage.from(FOOD_ICON_BUCKET).getPublicUrl(path)

  return { publicUrl, path }
}

/**
 * Delete a food icon by its storage path.
 * Resolves to true when the object was removed, false when there was nothing
 * to remove or the removal failed (callers treat icon cleanup as best-effort).
 *
 * @param {string} path
 */
export async function deleteFoodIcon(path) {
  if (!path) return false
  const { error } = await supabase.storage.from(FOOD_ICON_BUCKET).remove([path])
  if (error) {
    console.warn('Failed to delete food icon:', error)
    return false
  }
  return true
}

/**
 * Derive a storage path from a public URL.
 * Fallback for rows created before `foods.icon_path` existed; prefer the
 * stored `icon_path` column when it is present.
 *
 * @param {string} publicUrl
 * @returns {string|null}
 */
export function extractStoragePath(publicUrl) {
  if (!publicUrl) return null
  try {
    const url = new URL(publicUrl)
    // Path looks like: /object/storage/<ref>/<bucket>/user_<id>/<file>
    const parts = url.pathname.split('/')
    const bucketIndex = parts.indexOf(FOOD_ICON_BUCKET)
    if (bucketIndex === -1 || bucketIndex >= parts.length - 1) return null
    return parts.slice(bucketIndex + 1).join('/')
  } catch {
    return null
  }
}

/** Storage path for a food row, preferring the explicit `icon_path`. */
export function resolveIconPath(food) {
  if (!food) return null
  return food.icon_path || extractStoragePath(food.icon_url)
}
