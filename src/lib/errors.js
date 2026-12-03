/**
 * Normalise anything thrown or returned by Supabase into a readable string.
 * Supabase errors carry `message`; Postgrest errors can also carry
 * `details`/`hint`; auth errors use `error_description`.
 */
export function errorMessage(error, fallback = 'Something went wrong') {
  if (!error) return fallback
  if (typeof error === 'string') return error
  if (error.name === 'AbortError') return 'The request was cancelled.'
  const text =
    error.message || error.error_description || error.details || error.hint || error.error
  if (typeof text === 'string' && text.trim()) return text
  return fallback
}

/**
 * Turn a Postgres foreign-key violation into something a user can act on.
 * Entries reference foods with ON DELETE RESTRICT, so deleting a food that has
 * history fails with SQLSTATE 23503.
 */
export function isForeignKeyViolation(error) {
  return error?.code === '23503'
}
