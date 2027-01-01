import { describe, expect, it } from 'vitest'
import { localDateKey, shiftDateKey } from './dates'

describe('localDateKey', () => {
  it('formats local calendar parts without UTC conversion', () => {
    expect(localDateKey(new Date(2027, 2, 8, 23, 59))).toBe('2027-03-08')
  })

  it('handles month and year boundaries', () => {
    expect(shiftDateKey('2027-01-01', -1)).toBe('2026-12-31')
    expect(shiftDateKey('2027-12-31', 1)).toBe('2028-01-01')
  })

  it('handles leap days', () => {
    expect(shiftDateKey('2028-02-28', 1)).toBe('2028-02-29')
  })
})
