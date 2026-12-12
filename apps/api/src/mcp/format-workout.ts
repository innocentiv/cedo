import type {
  AthleteEquipment,
  EntryTarget,
  Load,
  Progression,
  TrackingMode,
  WeightUnit,
  Workout,
  WorkoutSet,
  WorkoutSummary,
} from '@cedo/contract'
import {
  LOAD_LIMIT_WORDS,
  loadOf,
  loadable,
  MISSING_EQUIPMENT,
  counted,
  describeProgression,
  exerciseName,
  formatEffort,
  formatWeight,
  effortPieces,
  joinMeta,
  heldWords,
  restPlace,
  restWords,
} from '@cedo/contract'
import { type GroupNameOf, ownership } from './format-group.ts'

/**
 * A plan and its progression as the model reads them (docs/07-mcp.md, "A plan teaches its own
 * model"): every rule in full, each set's reps in reserve, and the caller's own target beside the
 * prescription it started from (ADR-0026). Every effort goes through the contract's formatters, so
 * the AI reads a set exactly as the app shows it.
 */

/** A workout's flags, its line's and its outline's alike: `[mine]`, `[library, read-only]` (#47). */
const flagsOf = (workout: Omit<Workout, 'days'>, groupNameOf: GroupNameOf): string =>
  `[${ownership(workout, groupNameOf).join(', ')}]`

const workoutLine = (workout: WorkoutSummary, groupNameOf: GroupNameOf): string =>
  `${workout.name} | ${counted(workout.dayCount, 'day')}` +
  ` | ${flagsOf(workout, groupNameOf)} | ${workout.id}`

/** The workouts a caller can see, a line each ending with its id. */
export const workoutLines = (
  workouts: readonly WorkoutSummary[],
  groupNameOf: GroupNameOf,
): string =>
  workouts.length === 0
    ? 'No workouts yet.'
    : workouts.map((w) => workoutLine(w, groupNameOf)).join('\n')

/** A rule as the editor says it: `Double 8–12, +2.5 kg`, `Linear, +0:15`, `Manual`. */
const ruleWords = (rule: Progression, unit: WeightUnit): string =>
  describeProgression(rule, (grams) => formatWeight(grams, unit))

const setLine = (
  set: WorkoutSet,
  tracking: TrackingMode | null,
  unit: WeightUnit,
  load: Load | null,
): string =>
  `${set.isWarmup ? 'warm-up' : 'work'}: ${joinMeta(effortPieces(set.target, tracking, unit))}${loadsNote(set.target.weightG, load, unit)}`

/** ` (loads 22 kg)` beside a weight the athlete's equipment cannot load as written (#36). */
function loadsNote(weightG: number | null, load: Load | null, unit: WeightUnit): string {
  if (weightG === null) return ''
  const can = loadable(load, weightG)
  if (can.weightG === weightG) return ''
  const end = can.limit === null ? '' : `, ${LOAD_LIMIT_WORDS[can.limit]}`
  return ` (loads ${formatWeight(can.weightG, unit)}${end})`
}

/** A workout made empty: its id, and the tool that gives it a plan. */
export const workoutCreated = (workout: Pick<Workout, 'id' | 'name'>): string =>
  `Created workout ${workout.id} — "${workout.name}". Now call workout_save_plan.`

/** A workout copied: the copy's id, and how much of a plan came with it. */
export const workoutCopied = (copy: Pick<Workout, 'id' | 'name' | 'days'>): string =>
  `Copied to workout ${copy.id} — "${copy.name}", ${counted(copy.days.length, 'day')}.`

/** A name or notes changed: the two lines that changed, not the whole plan, which did not. */
export function workoutUpdated(workout: Workout): string {
  const notes = workout.notes === null ? 'no notes' : `notes: ${workout.notes}`
  return `Updated workout ${workout.id} — "${workout.name}"\n${notes}`
}

/** The whole plan as an outline. A 6-day plan is ~60 short lines rather than ~40 KB of JSON. */
export function workoutDetail(
  workout: Workout,
  unit: WeightUnit,
  /** What the athlete it is read for has: a weight they cannot load as written says so (#36). */
  equipment: AthleteEquipment,
  groupNameOf: GroupNameOf,
  /** The caller's own targets — none when it is read for an athlete (docs/07-mcp.md). */
  targets: readonly EntryTarget[],
): string {
  const header = `${workout.name}  (${workout.id})  ${flagsOf(workout, groupNameOf)}`
  const notes = workout.notes === null ? [] : [`notes: ${workout.notes}`]
  const targetOf = new Map(targets.map((t) => [t.entryId, t]))

  const days = workout.days.map((day) => {
    const entries = day.entries.map((entry, at) => {
      const superset = entry.supersetGroup === null ? '' : ` (superset ${entry.supersetGroup})`
      // Where the logger counts it, not the bare field: A1's rest never runs within a round (#48).
      const rest = `, ${restWords(entry.restSeconds, restPlace(day.entries, at))}`
      const rule = `, progression: ${ruleWords(entry.progression, unit)}`
      // Null when the caller cannot see the exercise — see the note on WorkoutEntry.exercise.
      const name = exerciseName(entry.exercise)
      // Kept in the plan, still loggable — but the AI is told before it plans around it (#35).
      const kit = entry.exercise?.doable === false ? ` [${MISSING_EQUIPMENT}]` : ''
      const load = entry.exercise === null ? null : loadOf(entry.exercise, equipment, unit)
      const tracking = entry.exercise?.tracking ?? null
      // Said only where it differs: the plan's numbers are the target of anyone who has not moved.
      const target = targetOf.get(entry.id)
      const next =
        target?.changed === true
          ? [
              `      next: ${formatEffort(target.target, target.tracking, unit)} — your target; reps in reserve as each set asks`,
            ]
          : []
      return [
        `  - ${name}${kit}${superset}${rest}${rule}   [entry ${entry.id}]`,
        ...(entry.cue === null ? [] : [`      cue: ${entry.cue}`]),
        ...entry.sets.map((set) => `      ${setLine(set, tracking, unit, load)}`),
        ...next,
      ].join('\n')
    })
    // Its name, as the app shows a day: the outline's order is already its position, and a day
    // named the way people name them — "Day 1 · Push" — was said twice under a number of ours.
    return [day.name, ...entries].join('\n')
  })

  return [header, ...notes, '', ...days].join('\n')
}

/**
 * Each entry's next target for the caller, beside what the plan says, and why its latest step held,
 * per set (`heldWords`) — the logger's words; where the athlete's equipment stopped it (#66), so
 * a target at their heaviest is not read as a stall. A manual entry is the plan's numbers. Reps in
 * reserve are not said: they are the plan's, set by set, which no rule moves — one number here read
 * a ramp of 2, 1, 0 as 2 for every set.
 */
export function nextTargetLines(targets: readonly EntryTarget[], unit: WeightUnit): string {
  if (targets.length === 0) return 'This workout has no entries yet.'
  return targets.map((t) => nextTargetLine(t, unit)).join('\n')
}

export function nextTargetLine(t: EntryTarget, unit: WeightUnit): string {
  const plan = formatEffort(t.prescribed, t.tracking, unit)
  const head = `${t.exerciseName} (${ruleWords(t.rule, unit)})`
  if (t.rule.kind === 'none') {
    return `${head}: ${plan}, the plan’s numbers — change the plan to change them`
  }
  const limit = t.limit === null ? '' : ` (${LOAD_LIMIT_WORDS[t.limit]})`
  const next = `${formatEffort(t.target, t.tracking, unit)}${limit}`
  const target = t.changed
    ? `next ${next}; the plan says ${plan}`
    : `next ${next}, as the plan says`
  const why = t.held === null ? '' : ` — ${heldWords(t.held, t.tracking, unit)}`
  return `${head}: ${target}${why}  (${basisOf(t)})`
}

/** What stands behind a target (#66): the sessions since it last started, and if set by hand. */
function basisOf({ sessions, byHand }: EntryTarget): string {
  const since = counted(sessions, 'session')
  if (byHand) return sessions === 0 ? 'set by hand' : `set by hand, then ${since}`
  return sessions === 0 ? 'no session yet' : `from ${since}`
}
