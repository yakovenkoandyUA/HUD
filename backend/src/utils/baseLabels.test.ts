import { describe, it, expect } from 'vitest'
import { planBaseLabelSync, BASE_LABEL_COLORS } from './baseLabels'

describe('planBaseLabelSync', () => {
  it('creates the full base set for a user without labels', () => {
    expect(planBaseLabelSync([], new Set())).toEqual({ deleteIds: [], createColors: BASE_LABEL_COLORS })
  })

  it('removes unused legacy defaults and fills base colors', () => {
    const existing = [
      { id: 'a', title: 'it-tv', color: '#AE2E24' },
      { id: 'b', title: '', color: '#9F8FEF' },
      { id: 'c', title: 'work', color: '#0C66E4' },
    ]
    const plan = planBaseLabelSync(existing, new Set())
    expect(plan.deleteIds).toEqual(['a'])
    expect(plan.createColors).toEqual(['#94C748', '#F5CD47', '#C9372C'])
  })

  it('keeps legacy labels that tasks still use', () => {
    const plan = planBaseLabelSync([{ id: 'a', title: 'fly', color: '#0C66E4' }], new Set(['a']))
    expect(plan.deleteIds).toEqual([])
    expect(plan.createColors).not.toContain('#0C66E4')
  })

  it('does nothing when the base set already exists', () => {
    const existing = BASE_LABEL_COLORS.map((color, i) => ({ id: String(i), title: '', color: color.toLowerCase() }))
    expect(planBaseLabelSync(existing, new Set())).toEqual({ deleteIds: [], createColors: [] })
  })
})
