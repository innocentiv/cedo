import { z } from 'zod'
import { Exercise } from './exercise.ts'
import { Progression, SetTarget } from './progression.ts'
import { MuscleSets } from './muscle.ts'
import { OwnableQuery, ownableFields } from './ownable.ts'
import { Id, NonEmptyString, OrderIndex, patchOf } from './primitives.ts'
import { WORKOUT_WORDS } from './plan-words.ts'
import { targetFieldsOf } from './plan-set.ts'
import { type PlanSave, SupersetGroup, type WorkoutPlanInput } from './plan-input.ts'

/**
 * A workout is a sequence of days; a day is a sequence of entries; an entry is one exercise with
 * its prescribed sets. Entries sharing a `supersetGroup` letter are performed alternating; a null
 * group means performed alone. See docs/adr for why this is a tag rather than a nesting level.
 *
 * The plan as it is read; as it is written, `plan-input.ts`.
 */

export const WorkoutSet = z.object({
  id: Id,
  index: OrderIndex,
  isWarmup: z.boolean(),
  target: SetTarget,
})
export type WorkoutSet = z.output<typeof WorkoutSet>

export const WorkoutEntry = z.object({
  id: Id,
  index: OrderIndex,
  exerciseId: Id,
  /**
   * Resolved so a day renders without an extra request per entry.
   *
   * **Null when the caller cannot see the exercise.** A workout can be shared with a group while
   * one of its exercises is not — usually because the exercise was transferred away afterwards.
   * The prescription stays legible (the sets are still there) but nothing about the hidden exercise
   * is disclosed. A screen renders this as an unavailable row.
   * See docs/03-domain-model.md.
   */
  exercise: Exercise.nullable(),
  supersetGroup: SupersetGroup,
  restSeconds: z.int().nonnegative().nullable(),
  cue: z.string().nullable(),
  progression: Progression,
  sets: z.array(WorkoutSet),
})
export type WorkoutEntry = z.output<typeof WorkoutEntry>

export const WorkoutDay = z.object({
  id: Id,
  index: OrderIndex,
  name: z.string(),
  entries: z.array(WorkoutEntry),
})
export type WorkoutDay = z.output<typeof WorkoutDay>

const workoutFields = {
  name: NonEmptyString.max(120),
  notes: z.string().max(4000).nullable().default(null).describe(WORKOUT_WORDS.notes),
}

export const WorkoutCreate = z.strictObject(workoutFields)
export type WorkoutCreate = z.output<typeof WorkoutCreate>

/** Not `.partial()`: that would turn an omitted `notes` into `null`. See `patchOf`. */
export const WorkoutUpdate = z.strictObject(patchOf(workoutFields))
export type WorkoutUpdate = z.output<typeof WorkoutUpdate>

/** What a plan says of itself, listed or whole: its name, notes, days counted, version and owner. */
const WorkoutHead = z.object({
  id: Id,
  name: z.string(),
  notes: z.string().nullable(),
  dayCount: z.int().nonnegative(),
  /**
   * The plan's version, raised by every plan save. A save sends the one it was made from, and is
   * refused when the plan has moved on since (ADR-0022).
   */
  version: z.int().positive(),
  ...ownableFields,
})

/** List rows: no nested plan, because a list of full plans is a large and useless payload. */
export const WorkoutSummary = WorkoutHead.extend({
  /**
   * What the plan works, as planned: its working sets per muscle over every day, most first
   * (`muscleSets`). An exercise the reader cannot see adds none. What the plans list draws its
   * areas from; a whole plan has its days, and each screen counts them as it draws them.
   */
  muscleSets: z.array(MuscleSets),
})
export type WorkoutSummary = z.output<typeof WorkoutSummary>

export const Workout = WorkoutHead.extend({
  days: z.array(WorkoutDay),
})
export type Workout = z.output<typeof Workout>

/**
 * A saved plan, in exactly the shape `PUT /workouts/:id/plan` takes — ids included, so sending it
 * back keeps every day and entry, and the history attached to them. `keepIds: false` is for a copy
 * into a different workout, where nothing is being kept.
 *
 * The one place this mapping lives. The plan editor, the MCP `workout_get_editable` tool and
 * `duplicate` each had their own copy, none of which carried ids.
 */
export function planInputFrom(workout: Workout, { keepIds = true } = {}): WorkoutPlanInput {
  return {
    days: workout.days.map((day) => ({
      ...(keepIds && { id: day.id }),
      name: day.name,
      entries: day.entries.map((entry) => ({
        ...(keepIds && { id: entry.id }),
        exerciseId: entry.exerciseId,
        supersetGroup: entry.supersetGroup,
        restSeconds: entry.restSeconds,
        cue: entry.cue,
        progression: entry.progression,
        sets: entry.sets.map((set) => ({ ...targetFieldsOf(set.target), isWarmup: set.isWarmup })),
      })),
    })),
  }
}

/** A saved plan as it goes back to be saved again: `planInputFrom`, and the version it was read at. */
export const planSaveFrom = (workout: Workout): PlanSave => ({
  ...planInputFrom(workout),
  version: workout.version,
})

/** The ownable list query; a workout has no filters of its own. */
export const WorkoutQuery = OwnableQuery
export type WorkoutQuery = z.output<typeof WorkoutQuery>
