import { describe, expect, it } from 'vitest'
import { foldText, matchesSearch } from './search'

describe('foldText', () => {
  it('strips every Polish diacritic, upper and lower case', () => {
    expect(foldText('ĄĆĘŁŃÓŚŹŻ ąćęłńóśźż')).toBe('acelnoszz acelnoszz')
  })
})

describe('matchesSearch', () => {
  it('finds a Polish name from plain ASCII input', () => {
    expect(matchesSearch('Żółty ser', 'zolty')).toBe(true)
    expect(matchesSearch('Jabłko', 'jablko')).toBe(true)
    expect(matchesSearch('Pierś z kurczaka', 'piers z kurcz')).toBe(true)
  })

  it('still matches when the query itself has diacritics', () => {
    expect(matchesSearch('Zolty ser', 'żółty')).toBe(true)
    expect(matchesSearch('Żółty ser', 'ŻÓŁ')).toBe(true)
  })

  it('matches everything for an empty query and nothing for a miss', () => {
    expect(matchesSearch('Banan', '  ')).toBe(true)
    expect(matchesSearch('Banan', 'ser')).toBe(false)
  })
})
