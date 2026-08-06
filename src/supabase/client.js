import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

const BUCKET = 'food-icons'

/**
 * Upload a file to the food-icons bucket.
 * @param {File} file
 * @param {string} userId
 * @returns {Promise<{ publicUrl: string, path: string }>}
 */
export async function uploadFoodIcon(file, userId) {
  const ext = file.name.split('.').pop()
  const filename = `${crypto.randomUUID()}.${ext}`
  const path = `user_${userId}/${filename}`

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { upsert: true })

  if (error) throw error

  const { data: { publicUrl } } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path)

  return { publicUrl, path }
}

/**
 * Delete a file from the food-icons bucket by its storage path.
 * @param {string} path
 */
export async function deleteFoodIcon(path) {
  if (!path) return
  const { error } = await supabase.storage
    .from(BUCKET)
    .remove([path])
  if (error) console.warn('Failed to delete food icon:', error)
}

/**
 * Store the current icon's path on a food object so it can be deleted later.
 * The path is embedded in the public URL, so we extract it.
 * @param {string} publicUrl
 * @returns {string|null}
 */
export function extractStoragePath(publicUrl) {
  if (!publicUrl) return null
  try {
    const url = new URL(publicUrl)
    // Path looks like: /object/storage/<ref>/<bucket>/user_<id>/<file>
    const parts = url.pathname.split('/')
    const bucketIndex = parts.indexOf(BUCKET)
    if (bucketIndex === -1 || bucketIndex >= parts.length - 1) return null
    return parts.slice(bucketIndex + 1).join('/')
  } catch {
    return null
  }
}
