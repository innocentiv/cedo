import { type Effort, formatEffort } from './effort.ts'
import type { TrackingMode } from './exercise.ts'
import type { Progression } from './progression.ts'
import { describeProgression } from './progression-words.ts'
import { type WeightUnit, formatWeight } from './units.ts'

/** A set as the outline reads it, from a plan as read or a draft through `setTargetOf`. */
interface LineSet {
  readonly isWarmup: boolean
  readonly target: Effort
}

const count = (n: number): string => `${n} set${n === 1 ? '' : 's'}`

/**
 * The working sets as runs of equal ones, in order — reps in reserve aside, which may ramp under
 * any rule: `3 sets, 10 × 20 kg`, or a top set and its back-offs, `1 set 6 × 90 kg, 2 sets 8 ×
 * 80 kg`. Under a rule every working set asks the same (ADR-0026), so it is one run.
 */
export function workingRuns(
  sets: readonly LineSet[],
  tracking: TrackingMode | null,
  unit: WeightUnit,
): string {
  const grouped = runsOf(sets, tracking, unit)
  const [only] = grouped
  if (only === undefined) return 'no working sets'
  if (grouped.length === 1) return `${count(only.n)}, ${only.effort}`
  return grouped.map((g) => `${count(g.n)} ${g.effort}`).join(', ')
}

/**
 * The same runs as pieces, each its count and what each set asks — `5 × 5 × 100 kg`, or a top set
 * and its back-offs, `1 × 6 × 90 kg` and `2 × 8 × 80 kg` — as Today says an entry (`plannedLine`):
 * the day's list in a session.
 */
export const runPieces = (
  sets: readonly LineSet[],
  tracking: TrackingMode | null,
  unit: WeightUnit,
): string[] => {
  const grouped = runsOf(sets, tracking, unit)
  return grouped.length === 0
    ? ['no working sets']
    : grouped.map((g) => `${String(g.n)} × ${g.effort}`)
}

/** The working sets, said, as runs of equal ones in order. */
function runsOf(
  sets: readonly LineSet[],
  tracking: TrackingMode | null,
  unit: WeightUnit,
): { effort: string; n: number }[] {
  const grouped: { effort: string; n: number }[] = []
  for (const set of sets) {
    if (set.isWarmup) continue
    const effort = formatEffort(set.target, tracking, unit)
    const last = grouped.at(-1)
    if (last?.effort === effort) last.n += 1
    else grouped.push({ effort, n: 1 })
  }
  return grouped
}

/** An entry as its outline row says it, in pieces the row lays out (`entryPieces`). */
export interface EntryPieces {
  /** Its working sets as runs: `3 sets, 10 × 20 kg` (`workingRuns`). */
  readonly sets: string
  /** Its rule in full, Manual too: `Double 8–12, +5 kg`. */
  readonly rule: string
  /** Under a rule, the viewer's own target, only when it moved off the plan: `12 × 40 kg`. */
  readonly next: string | null
}

/**
 * An entry as its outline row says it (docs/08-frontend.md, "Editing a workout"): its working sets,
 * its rule in full — Manual too — and, under a rule, the viewer's own target, only when it moved
 * off the plan. Whether it moved is the server's `changed`, not a comparison here: its target is in
 * a weight the equipment loads (#36), the plan as written — 22.5 kg read as 22 has not progressed.
 * A target says no reps in reserve: each set asks the plan's own.
 */
export function entryPieces(
  sets: readonly LineSet[],
  rule: Progression,
  tracking: TrackingMode | null,
  unit: WeightUnit,
  own: { readonly target: Effort; readonly changed: boolean } | null,
): EntryPieces {
  return {
    sets: workingRuns(sets, tracking, unit),
    rule: describeProgression(rule, (grams) => formatWeight(grams, unit)),
    next:
      rule.kind === 'none' || own === null || !own.changed
        ? null
        : formatEffort(own.target, tracking, unit),
  }
}
