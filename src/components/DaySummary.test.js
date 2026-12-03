import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import DaySummary from './DaySummary.vue'

function mountSummary(props = {}) {
  return mount(DaySummary, {
    props: {
      date: '2026-01-02',
      today: '2026-01-02',
      total: 1000,
      goal: 2000,
      defaultGoal: 2000,
      goalIsOverride: false,
      isToday: true,
      loaded: true,
      saveGoal: vi.fn(),
      resetGoal: vi.fn(),
      ...props,
    },
    // Render the modal inline so it can be queried like the rest of the tree.
    global: { stubs: { teleport: true } },
  })
}

function goalChip(wrapper) {
  return wrapper.findAll('button').find((button) => button.text().includes('Goal:'))
}

describe('DaySummary', () => {
  it('shows the total against the goal and what is left', () => {
    const wrapper = mountSummary({ total: 1250 })

    expect(wrapper.text()).toContain('1250')
    expect(wrapper.text()).toContain('Goal: 2000 kcal')
    expect(wrapper.text()).toContain('750 remaining')
    expect(wrapper.text()).toContain('Under')
  })

  it('reports the overage when the day is over goal', () => {
    const wrapper = mountSummary({ total: 2450 })

    expect(wrapper.text()).toContain('450 over')
    expect(wrapper.text()).toContain('Over')
  })

  it('marks a day inside 90-100% of goal as on target', () => {
    const wrapper = mountSummary({ total: 1900 })
    expect(wrapper.text()).toContain('On target')
  })

  it('uses the pinned goal and offers a reset only for an overridden past day', () => {
    const wrapper = mountSummary({
      date: '2025-12-24',
      total: 1800,
      goal: 1500,
      goalIsOverride: true,
      isToday: false,
    })

    expect(wrapper.text()).toContain('Goal: 1500 kcal')
    expect(wrapper.text()).toContain('300 over')
    expect(goalChip(wrapper).text()).toContain('1500')
  })

  it('does not offer a reset when there is no override', () => {
    const wrapper = mountSummary({ isToday: false, goalIsOverride: false })
    expect(wrapper.find('#goal-input').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Reset this day')
  })

  it('saves a valid goal', async () => {
    const saveGoal = vi.fn().mockResolvedValue(undefined)
    const wrapper = mountSummary({ saveGoal })

    await goalChip(wrapper).trigger('click')
    expect(wrapper.find('#goal-input').exists()).toBe(true)

    await wrapper.get('#goal-input').setValue(1800)
    await wrapper.get('form').trigger('submit')

    expect(saveGoal).toHaveBeenCalledWith(1800)
    expect(wrapper.emitted('saved')).toHaveLength(1)
    // The dialog closes itself on success.
    expect(wrapper.find('#goal-input').exists()).toBe(false)
  })

  it('rejects an out-of-range goal without calling saveGoal', async () => {
    const saveGoal = vi.fn()
    const wrapper = mountSummary({ saveGoal })

    await goalChip(wrapper).trigger('click')
    await wrapper.get('#goal-input').setValue(100)
    await wrapper.get('form').trigger('submit')

    expect(saveGoal).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Enter a whole number between 500 and 10000')
  })

  it('surfaces a save failure inside the dialog', async () => {
    const saveGoal = vi.fn().mockRejectedValue(new Error('goal write failed'))
    const wrapper = mountSummary({ saveGoal })

    await goalChip(wrapper).trigger('click')
    await wrapper.get('#goal-input').setValue(1800)
    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).toContain('goal write failed')
    expect(wrapper.find('#goal-input').exists()).toBe(true)
  })

  it('resets a past-day override to the default goal', async () => {
    const resetGoal = vi.fn().mockResolvedValue(undefined)
    const wrapper = mountSummary({
      date: '2025-12-24',
      isToday: false,
      goalIsOverride: true,
      goal: 1500,
      defaultGoal: 2000,
      resetGoal,
    })

    await goalChip(wrapper).trigger('click')
    const resetButton = wrapper
      .findAll('button')
      .find((button) => button.text().includes('Reset this day'))

    expect(resetButton).toBeTruthy()
    await resetButton.trigger('click')

    expect(resetGoal).toHaveBeenCalledTimes(1)
  })

  it('renders a placeholder instead of numbers before the day has loaded', () => {
    const wrapper = mountSummary({ loaded: false, total: 0 })
    expect(wrapper.find('.skeleton').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('remaining')
  })
})
