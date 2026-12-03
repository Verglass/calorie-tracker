import { describe, expect, it } from 'vitest'
import {
  DEFAULT_GOAL,
  GOAL_MAX,
  GOAL_MIN,
  dayStatus,
  entryAmountLabel,
  entryCalories,
  foodCalorieLabel,
  isMissingWeight,
  isValidGoal,
  sumCalories,
} from './calories'

const coke = { id: 'f1', name: 'Coke', calories: 140, calories_per_gram: null }
const chicken = { id: 'f2', name: 'Chicken', calories: null, calories_per_gram: 1.65 }

describe('entryCalories', () => {
  it('multiplies fixed calories by quantity', () => {
    expect(entryCalories({ quantity: 2, weight_grams: null, foods: coke })).toBe(280)
    expect(entryCalories({ quantity: 1, weight_grams: null, foods: coke })).toBe(140)
  })

  it('multiplies calories per gram by weight and rounds once', () => {
    expect(entryCalories({ quantity: 1, weight_grams: 150, foods: chicken })).toBe(248)
    expect(entryCalories({ quantity: 1, weight_grams: 100, foods: chicken })).toBe(165)
  })

  it('ignores weight for fixed foods and quantity for per-gram foods', () => {
    expect(entryCalories({ quantity: 2, weight_grams: 500, foods: coke })).toBe(280)
    expect(entryCalories({ quantity: 9, weight_grams: 100, foods: chicken })).toBe(165)
  })

  it('coerces numeric strings coming from PostgREST', () => {
    expect(entryCalories({ quantity: '2', weight_grams: null, foods: { calories: '140' } })).toBe(
      280,
    )
    expect(
      entryCalories({ quantity: '1', weight_grams: '150', foods: { calories_per_gram: '1.65' } }),
    ).toBe(248)
  })

  it('returns 0 for incomplete data instead of NaN', () => {
    expect(entryCalories({ quantity: 1, weight_grams: null, foods: chicken })).toBe(0)
    expect(entryCalories({ quantity: 1, weight_grams: 0, foods: chicken })).toBe(0)
    expect(entryCalories({ quantity: 0, weight_grams: null, foods: coke })).toBe(0)
    expect(entryCalories({ quantity: -1, weight_grams: null, foods: coke })).toBe(0)
    expect(entryCalories({ quantity: 1, weight_grams: null, foods: null })).toBe(0)
    expect(entryCalories({ quantity: 1, weight_grams: null, foods: {} })).toBe(0)
    expect(entryCalories(null)).toBe(0)
  })
})

describe('sumCalories', () => {
  it('adds a mixed day', () => {
    const entries = [
      { quantity: 2, weight_grams: null, foods: coke },
      { quantity: 1, weight_grams: 150, foods: chicken },
    ]
    expect(sumCalories(entries)).toBe(528)
  })

  it('returns 0 for empty or missing input', () => {
    expect(sumCalories([])).toBe(0)
    expect(sumCalories(null)).toBe(0)
  })
})

describe('isMissingWeight', () => {
  it('flags only per-gram entries without a weight', () => {
    expect(isMissingWeight({ quantity: 1, weight_grams: null, foods: chicken })).toBe(true)
    expect(isMissingWeight({ quantity: 1, weight_grams: 0, foods: chicken })).toBe(true)
    expect(isMissingWeight({ quantity: 1, weight_grams: 150, foods: chicken })).toBe(false)
    expect(isMissingWeight({ quantity: 1, weight_grams: null, foods: coke })).toBe(false)
  })
})

describe('labels', () => {
  it('describes a food', () => {
    expect(foodCalorieLabel(coke)).toBe('140 kcal')
    expect(foodCalorieLabel(chicken)).toBe('1.65 kcal/g')
    expect(foodCalorieLabel({})).toBe('—')
    expect(foodCalorieLabel(null)).toBe('—')
  })

  it('describes an entry amount', () => {
    expect(entryAmountLabel({ quantity: 2, weight_grams: null })).toBe('2×')
    expect(entryAmountLabel({ quantity: 1, weight_grams: 150 })).toBe('150 g')
    expect(entryAmountLabel({ quantity: 2, weight_grams: 150 })).toBe('2× · 150 g')
    expect(entryAmountLabel({ quantity: 1, weight_grams: null })).toBe('')
  })
})

describe('isValidGoal', () => {
  it('accepts whole numbers inside the allowed range', () => {
    expect(isValidGoal(GOAL_MIN)).toBe(true)
    expect(isValidGoal(GOAL_MAX)).toBe(true)
    expect(isValidGoal(2000)).toBe(true)
    expect(isValidGoal('2000')).toBe(true)
  })

  it('rejects values outside the range and non-integers', () => {
    expect(isValidGoal(GOAL_MIN - 1)).toBe(false)
    expect(isValidGoal(GOAL_MAX + 1)).toBe(false)
    expect(isValidGoal(2000.5)).toBe(false)
    expect(isValidGoal(null)).toBe(false)
    expect(isValidGoal('')).toBe(false)
    expect(isValidGoal('abc')).toBe(false)
    expect(isValidGoal(Number.NaN)).toBe(false)
    expect(isValidGoal(0)).toBe(false)
  })

  it('exposes a sane default', () => {
    expect(isValidGoal(DEFAULT_GOAL)).toBe(true)
  })
})

describe('dayStatus', () => {
  it('applies one consistent threshold set', () => {
    expect(dayStatus(1780, 2000).key).toBe('under') // 0.89
    expect(dayStatus(1800, 2000).key).toBe('onTarget') // 0.9
    expect(dayStatus(2000, 2000).key).toBe('onTarget') // 1.0
    expect(dayStatus(2001, 2000).key).toBe('over') // just over
    expect(dayStatus(2400, 2000).key).toBe('over')
  })

  it('carries the ratio and the presentation classes for the key', () => {
    const status = dayStatus(1000, 2000)
    expect(status.ratio).toBe(0.5)
    expect(status.label).toBe('Under')
    expect(status.textClass).toBe(dayStatus(0, 2000).textClass)
  })

  it('falls back to "under" for a zero or missing goal', () => {
    expect(dayStatus(500, 0).key).toBe('under')
    expect(dayStatus(500, null).key).toBe('under')
    expect(dayStatus(500, 0).ratio).toBe(0)
  })

  it('treats missing totals as zero', () => {
    expect(dayStatus(null, 2000).key).toBe('under')
    expect(dayStatus('1000', '2000').ratio).toBe(0.5)
  })
})
