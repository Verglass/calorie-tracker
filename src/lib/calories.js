/**
 * Calorie math and day-status rules.
 *
 * A food stores EITHER a fixed `calories` value (per unit) OR a
 * `calories_per_gram` value; the `foods_must_have_calorie_source` constraint
 * guarantees exactly one of the two.
 *
 * Dependency-free so it can be unit tested.
 */

export const DEFAULT_GOAL = 2000
export const GOAL_MIN = 500
export const GOAL_MAX = 10000

const STATUS_CLASSES = {
  under: {
    key: 'under',
    label: 'Under',
    borderClass: 'border-l-4 border-l-gray-300 dark:border-l-gray-600',
    textClass: 'text-gray-700 dark:text-gray-300',
    dotClass: 'bg-gray-300 dark:bg-gray-600',
    barClass: 'bg-gray-400 dark:bg-gray-500',
    ringClass: 'text-emerald-400 dark:text-emerald-500',
    badgeClass: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300',
  },
  onTarget: {
    key: 'onTarget',
    label: 'On target',
    borderClass: 'border-l-4 border-l-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    dotClass: 'bg-emerald-500',
    barClass: 'bg-emerald-500',
    ringClass: 'text-emerald-600 dark:text-emerald-400',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400',
  },
  over: {
    key: 'over',
    label: 'Over',
    borderClass: 'border-l-4 border-l-red-500',
    textClass: 'text-red-500',
    dotClass: 'bg-red-500',
    barClass: 'bg-red-500',
    ringClass: 'text-red-500',
    badgeClass: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
  },
}

/**
 * Calories contributed by one entry, rounded to a whole number.
 * Returns 0 rather than NaN when data is incomplete (e.g. a per-gram entry
 * with a missing weight).
 */
export function entryCalories(entry) {
  const food = entry?.foods
  if (!food) return 0

  if (food.calories != null) {
    const quantity = Number(entry.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) return 0
    return Math.round(Number(food.calories) * quantity)
  }

  if (food.calories_per_gram != null) {
    const weight = Number(entry.weight_grams)
    if (!Number.isFinite(weight) || weight <= 0) return 0
    return Math.round(Number(food.calories_per_gram) * weight)
  }

  return 0
}

/** Total calories for a list of entries. */
export function sumCalories(entries) {
  if (!Array.isArray(entries)) return 0
  return entries.reduce((sum, entry) => sum + entryCalories(entry), 0)
}

/** True when a per-gram entry has no weight, so it cannot be counted yet. */
export function isMissingWeight(entry) {
  const food = entry?.foods
  if (!food) return false
  const perGram = food.calories == null && food.calories_per_gram != null
  return perGram && !(Number(entry.weight_grams) > 0)
}

/** "140 kcal" / "1.65 kcal/g" / "—" */
export function foodCalorieLabel(food) {
  if (!food) return '—'
  if (food.calories != null) return `${food.calories} kcal`
  if (food.calories_per_gram != null) return `${food.calories_per_gram} kcal/g`
  return '—'
}

/** Human label for a quantity/weight pair, e.g. "2×", "150 g", "2× · 150 g". */
export function entryAmountLabel(entry) {
  const parts = []
  const quantity = Number(entry?.quantity)
  if (Number.isFinite(quantity) && quantity > 1) parts.push(`${quantity}×`)
  const weight = Number(entry?.weight_grams)
  if (Number.isFinite(weight) && weight > 0) parts.push(`${weight} g`)
  return parts.join(' · ')
}

/** Validate a goal value: a whole number within the allowed range. */
export function isValidGoal(value) {
  const goal = Number(value)
  return Number.isInteger(goal) && goal >= GOAL_MIN && goal <= GOAL_MAX
}

/**
 * Status for a day. Single source of truth for the thresholds — previously
 * the border went red above 1.1 while the bar/text went red above 1.0.
 */
export function dayStatus(total, goal) {
  const target = Number(goal)
  const eaten = Number(total)
  const ratio =
    Number.isFinite(target) && target > 0 ? (Number.isFinite(eaten) ? eaten : 0) / target : 0

  if (ratio > 1) return { ...STATUS_CLASSES.over, ratio }
  if (ratio >= 0.9) return { ...STATUS_CLASSES.onTarget, ratio }
  return { ...STATUS_CLASSES.under, ratio }
}
