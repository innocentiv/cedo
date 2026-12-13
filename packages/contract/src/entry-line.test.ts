import { describe, expect, test } from 'bun:test'
import { entryPieces, runPieces } from './entry-line.ts'
import type { Progression, SetTarget } from './progression.ts'

const at = (reps: number, kg: number, reserve: number | null = null): SetTarget => ({
  reps,
  weightG: kg * 1000,
  reserve,
  durationS: null,
  distanceMm: null,
})
const working = (...targets: SetTarget[]) => targets.map((target) => ({ isWarmup: false, target }))
const warmup = (target: SetTarget) => ({ isWarmup: true, target })

/** The viewer's target, as the server reads it: moved off the plan by their steps, or not. */
const moved = (target: SetTarget) => ({ target, changed: true })
const unmoved = (target: SetTarget) => ({ target, changed: false })

const DOUBLE: Progression = { kind: 'double', repRange: [8, 12], incrementG: 5000 }
const MANUAL: Progression = { kind: 'none' }

/**
 * An entry as its outline line says it (docs/08-frontend.md, "Editing a workout"): its working sets,
 * the rule, and the viewer's own target only where it differs from the plan (ADR-0026).
 */
describe('entryPieces', () => {
  test('under a rule: the sets, what they ask, and the rule in full', () => {
    const sets = [warmup(at(5, 10)), ...working(at(10, 20), at(10, 20), at(10, 20))]
    expect(entryPieces(sets, DOUBLE, 'weight_reps', 'kg', null)).toEqual({
      sets: '3 sets, 10 × 20 kg',
      rule: 'Double 8–12, +5 kg',
      next: null,
    })
  })

  test('the target after it, only when it differs from the plan', () => {
    const sets = working(at(10, 20), at(10, 20), at(10, 20))
    expect(entryPieces(sets, DOUBLE, 'weight_reps', 'kg', moved(at(12, 40)))).toEqual({
      sets: '3 sets, 10 × 20 kg',
      rule: 'Double 8–12, +5 kg',
      next: '12 × 40 kg',
    })
    expect(entryPieces(sets, DOUBLE, 'weight_reps', 'kg', unmoved(at(10, 20)))).toEqual({
      sets: '3 sets, 10 × 20 kg',
      rule: 'Double 8–12, +5 kg',
      next: null,
    })
  })

  test('reps in reserve neither split a run nor make a target differ', () => {
    const ramp = working(at(10, 20, 2), at(10, 20, 1), at(10, 20, 0))
    expect(entryPieces(ramp, DOUBLE, 'weight_reps', 'kg', unmoved(at(10, 20, 2)))).toEqual({
      sets: '3 sets, 10 × 20 kg',
      rule: 'Double 8–12, +5 kg',
      next: null,
    })
  })

  /**
   * Snapping is not progress (#36): a 22.5 kg plan the athlete's dumbbells load as 22 reads the
   * same, though the target says 22 — the server's `changed` says whether it moved.
   */
  test('a target only snapped to the equipment is no next', () => {
    const sets = working(at(10, 22.5), at(10, 22.5))
    expect(entryPieces(sets, DOUBLE, 'weight_reps', 'kg', unmoved(at(10, 22)))).toEqual({
      sets: '2 sets, 10 × 22.5 kg',
      rule: 'Double 8–12, +5 kg',
      next: null,
    })
  })

  test('a manual entry whose sets differ says each run of equal sets', () => {
    const topAndBackOffs = working(at(6, 90), at(8, 80), at(8, 80))
    expect(entryPieces(topAndBackOffs, MANUAL, 'weight_reps', 'kg', null)).toEqual({
      sets: '1 set 6 × 90 kg, 2 sets 8 × 80 kg',
      rule: 'Manual',
      next: null,
    })
  })

  test('a manual entry says no target: its numbers are the plan’s', () => {
    const sets = working(at(8, 60), at(8, 60))
    expect(entryPieces(sets, MANUAL, 'weight_reps', 'kg', moved(at(9, 60)))).toEqual({
      sets: '2 sets, 8 × 60 kg',
      rule: 'Manual',
      next: null,
    })
  })

  test('an entry with no working set says so', () => {
    expect(entryPieces([warmup(at(5, 10))], MANUAL, 'weight_reps', 'kg', null)).toEqual({
      sets: 'no working sets',
      rule: 'Manual',
      next: null,
    })
  })
})

/** The day's list in a session: each run of equal working sets, its count and what each asks. */
describe('the working sets as runs, in pieces', () => {
  test('is one run when every working set asks the same, warm-ups aside', () => {
    expect(
      runPieces([warmup(at(5, 40)), ...working(at(5, 100), at(5, 100))], 'weight_reps', 'kg'),
    ).toEqual(['2 × 5 × 100 kg'])
  })

  test('is a top set and its back-offs, each a piece', () => {
    expect(runPieces(working(at(6, 90), at(8, 80), at(8, 80)), 'weight_reps', 'kg')).toEqual([
      '1 × 6 × 90 kg',
      '2 × 8 × 80 kg',
    ])
  })

  test('says when there is nothing to do', () => {
    expect(runPieces([warmup(at(5, 40))], 'weight_reps', 'kg')).toEqual(['no working sets'])
  })
})
