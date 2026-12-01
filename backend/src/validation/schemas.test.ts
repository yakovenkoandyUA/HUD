import { describe, it, expect } from 'vitest'
import { createTransactionSchema } from './schemas'

describe('createTransactionSchema', () => {
  it('keeps the optional link fields instead of stripping them', () => {
    const parsed = createTransactionSchema.parse({
      type: 'income',
      amount: 100,
      date: '2026-12-01',
      incomeCategory: 'зарплата',
      subcategory: 'кава',
      tripMemoryId: 'm1',
    })
    expect(parsed.incomeCategory).toBe('зарплата')
    expect(parsed.subcategory).toBe('кава')
    expect(parsed.tripMemoryId).toBe('m1')
  })
})
