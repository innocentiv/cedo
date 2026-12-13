import { z } from 'zod'
import { EntryCue } from './cue.ts'
import { DEFAULT_REST_S } from './rest.ts'
import { Progression } from './progression.ts'
import { ruleIssues } from './rule-issues.ts'
import { Id, NonEmptyString } from './primitives.ts'
import { PLAN_WORDS } from './plan-words.ts'
import { WorkoutSetInput } from './plan-set.ts'

/**
 * A plan as it is written: the shapes `PUT /workouts/:id/plan` takes, and the plan editor and the
 * MCP tools build. The plan as it is read is `workout.ts`.
 *
 * INPUT SHAPES CARRY NO INDICES. Order is array position, and the server assigns indices on write.
 * That removes a whole class of bug — duplicate indices, gaps, reorder endpoints — and makes
 * reordering a plain array move in the editor.
 */

export const SupersetGroup = z
  .string()
  .regex(/^[A-Z]$/u, 'Must be a single uppercase letter')
  .nullable()

/**
 * How big a plan may get. Named so the plan editor stops at the same place the schema refuses: it
 * used to clamp warm-ups and working sets at 20 EACH, and an entry of 5 + 20 was accepted on screen
 * and refused on save. See `plan-editing.ts`.
 */
export const MAX_SETS_PER_ENTRY = 20
export const MAX_ENTRIES_PER_DAY = 40
export const MAX_DAYS_PER_PLAN = 14

export const WorkoutEntryInput = z
  .strictObject({
    /**
     * The entry being kept, when the plan is a round trip of an existing one. Optional, and never
     * trusted: an id that is not an entry of THIS workout, or whose exercise changed, becomes a new
     * entry. See `id` on `WorkoutDayInput` for why it matters.
     */
    id: Id.optional().describe(PLAN_WORDS.entryId),
    exerciseId: Id.describe(PLAN_WORDS.exerciseId),
    supersetGroup: SupersetGroup.default(null).describe(PLAN_WORDS.supersetGroup),
    /** Two minutes when not said; null or 0 is none — see `rest.ts`. */
    restSeconds: z
      .int()
      .nonnegative()
      .max(3600)
      .nullable()
      .default(DEFAULT_REST_S)
      .describe(PLAN_WORDS.restSeconds),
    /** One line for the athlete about this entry — see `cue.ts`. */
    cue: EntryCue.default(null).describe(PLAN_WORDS.cue),
    progression: Progression.default({ kind: 'none' }).describe(PLAN_WORDS.progression),
    sets: z
      .array(WorkoutSetInput)
      .min(1)
      .max(MAX_SETS_PER_ENTRY, `An exercise holds at most ${MAX_SETS_PER_ENTRY} sets`)
      .describe(PLAN_WORDS.sets),
  })
  .refine((e) => e.sets.some((s) => !s.isWarmup), {
    path: ['sets'],
    message: 'An entry must prescribe at least one working set',
  })
  .superRefine((e, ctx) => {
    for (const message of ruleIssues(e.progression, e.sets)) {
      ctx.addIssue({ code: 'custom', path: ['progression'], message })
    }
  })
export type WorkoutEntryInput = z.output<typeof WorkoutEntryInput>

export const WorkoutDayInput = z.strictObject({
  /**
   * The day being kept. Logged history hangs off day and entry ids — a session names its day, and
   * progression reads the logs of an entry — so a save that sends them back keeps that history
   * attached through renames, retargets and reorders. Omitted means a new day. Optional, and never
   * trusted: an id that is not a day of THIS workout is treated as omitted.
   */
  id: Id.optional().describe(PLAN_WORDS.dayId),
  name: NonEmptyString.max(80).describe(PLAN_WORDS.dayName),
  entries: z
    .array(WorkoutEntryInput)
    .max(MAX_ENTRIES_PER_DAY, `A day holds at most ${MAX_ENTRIES_PER_DAY} exercises`)
    .describe(PLAN_WORDS.entries),
})
export type WorkoutDayInput = z.output<typeof WorkoutDayInput>

/** `PUT /workouts/:id/plan` replaces the entire plan in one transaction. See docs/06-api.md. */
export const WorkoutPlanInput = z
  .strictObject({
    days: z
      .array(WorkoutDayInput)
      .min(1, 'A plan needs at least one day')
      .max(MAX_DAYS_PER_PLAN, `A plan holds at most ${MAX_DAYS_PER_PLAN} days`)
      .describe(PLAN_WORDS.days),
  })
  .superRefine((plan, ctx) => {
    const days = plan.days.flatMap((d) => (d.id === undefined ? [] : [d.id]))
    const entries = plan.days.flatMap((d) =>
      d.entries.flatMap((e) => (e.id === undefined ? [] : [e.id])),
    )
    for (const [path, ids] of [
      ['days', days],
      ['entries', entries],
    ] as const) {
      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: 'custom',
          path: [path],
          message: `Each of the ${path} may appear once`,
        })
      }
    }
  })
export type WorkoutPlanInput = z.output<typeof WorkoutPlanInput>

/**
 * `PUT /workouts/:id/plan`: a whole plan, and the version of the workout it was made from — the
 * workout page sends it with every change, and a save made from an older one is a 409 (ADR-0022).
 * Without one the save is unconditional: for a caller writing a plan it composed whole, with no
 * earlier copy to have gone stale.
 */
export const PlanSave = WorkoutPlanInput.safeExtend({
  version: z.int().positive().optional().describe(PLAN_WORDS.version),
})
export type PlanSave = z.output<typeof PlanSave>
