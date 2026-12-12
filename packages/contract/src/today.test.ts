import { describe, expect, test } from 'bun:test'
import { nextDayOf, plannedLine } from './today.ts'

const days = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('the next day (GLOSSARY.md)', () => {
  test('is the one after the day trained last, in plan order', () => {
    expect(nextDayOf(days, 'a')?.id).toBe('b')
    expect(nextDayOf(days, 'b')?.id).toBe('c')
  })

  test('goes back to the first after the last', () => {
    expect(nextDayOf(days, 'c')?.id).toBe('a')
  })

  test('starts at the first day when none of its days was trained yet', () => {
    expect(nextDayOf(days, 'removed')?.id).toBe('a')
    expect(nextDayOf(days, null)?.id).toBe('a')
  })

  test('is none in a plan with no days', () => {
    expect(nextDayOf<{ id: string }>([], 'a')).toBeUndefined()
  })
})

describe('an entry of the next day, as Today lists it', () => {
  const target = { reps: 5, weightG: 107_500, reserve: 2, durationS: null, distanceMm: null }
  test('says its working sets, then what each asks', () => {
    expect(plannedLine({ sets: 5, target, tracking: 'weight_reps' }, 'kg')).toBe('5 × 5 × 107.5 kg')
    expect(
      plannedLine(
        {
          sets: 3,
          target: { reps: null, weightG: null, reserve: null, durationS: 80, distanceMm: null },
          tracking: 'duration',
        },
        'kg',
      ),
    ).toBe('3 × 1:20')
  })

  test("says a weight in the reader's unit", () => {
    expect(plannedLine({ sets: 3, target, tracking: 'weight_reps' }, 'lb')).toMatch(
      /^3 × 5 × .* lb$/u,
    )
  })
})
