import { describe, expect, test } from 'bun:test'
import { joinMeta } from './meta.ts'

describe('a line of meta, said as one string', () => {
  test('puts its pieces between dots, in order', () => {
    expect(joinMeta(['5 × 60 kg', '1 in reserve'])).toBe('5 × 60 kg · 1 in reserve')
  })

  test('is the piece alone, or nothing', () => {
    expect(joinMeta(['5 × 60 kg'])).toBe('5 × 60 kg')
    expect(joinMeta([])).toBe('')
  })
})
