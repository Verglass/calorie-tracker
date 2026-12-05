/**
 * Fold text for searching: lower-case and strip diacritics, so typing
 * "zolty ser" finds "Żółty ser". Normalising to NFD splits letters like
 * "ż" into "z" + a combining mark, which is then removed. "ł" has no such
 * decomposition, so it is mapped by hand.
 */
export function foldText(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
}

/** True when `name` contains `query`, ignoring case and diacritics. */
export function matchesSearch(name, query) {
  const needle = foldText(query).trim()
  return !needle || foldText(name).includes(needle)
}
