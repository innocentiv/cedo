import { z } from 'zod'
import { LoggedDistanceMm, LoggedDurationS, LoggedReps, LoggedWeightG } from './measurement.ts'
import { SessionRest } from './rest.ts'
import { Reserve } from './rpe.ts'
import { Area, areaOf } from './area.ts'
import { MuscleSets } from './muscle.ts'
import { Exercise } from './exercise.ts'
import { Id, PaginationQuery, Timestamp, patchOf } from './primitives.ts'
import { WorkoutDay, WorkoutEntry } from './workout.ts'
import { PROSE_WORDS } from './prose.ts'

/**
 * What actually happened, as opposed to what was prescribed.
 *
 * `workoutId`, `dayId` and `entryId` are all nullable so ad-hoc logging — walking into the gym and
 * lifting without a plan — uses the same tables and feeds the same history. `exerciseId` is always
 * set, which is what makes per-exercise history (and, later, progress graphs) a single indexed read.
 *
 * Sessions belong to a user directly, not to a group: logs are personal and never shared.
 */

/**
 * The exercise a set was logged against — its name and how it is measured — as far as the caller
 * can STILL see it. Null once they cannot: the log is theirs for good, the exercise's name is not
 * (see docs/03-domain-model.md). Carried on the log so a screen never has to rebuild it from a plan
 * it may no longer load, or from exercises picked before a reload.
 */
export const LoggedExercise = Exercise.pick({ name: true, tracking: true }).extend({
  /**
   * Its body area (ADR-0033), read off its muscles as the reader sees them: what its tile shows.
   * Null only if its muscles could not be read with it.
   */
  area: Area.nullable(),
})

/** The highest number a set takes in its series: a thousand sets, which no session approaches. */
export const MAX_SET_INDEX = 999
export type LoggedExercise = z.output<typeof LoggedExercise>

export const SetLog = z.object({
  id: Id,
  /**
   * The prescribed set this fulfils, when the session came from a workout day — as the reader sees
   * it: null once that entry is gone from the plan or out of their reach, like a set logged without
   * one. That is the series the set now counts in. See GLOSSARY.md, "Series".
   */
  entryId: Id.nullable(),
  exerciseId: Id,
  exercise: LoggedExercise.nullable(),
  setIndex: z.int().nonnegative().max(MAX_SET_INDEX),
  weightG: LoggedWeightG.nullable(),
  reps: LoggedReps.nullable(),
  reserve: Reserve.nullable(),
  durationS: LoggedDurationS.nullable(),
  distanceMm: LoggedDistanceMm.nullable(),
  isWarmup: z.boolean(),
  loggedAt: Timestamp,
  /**
   * Better than every earlier working set of its exercise, when it was logged (GLOSSARY.md,
   * "Personal best") — judged by the server, against history the device does not hold.
   */
  personalBest: z.boolean(),
  /**
   * The key the set was sent under (`IDEMPOTENCY_KEY_HEADER`), so a device can tell a set it is
   * still sending from the same set already stored. Null for one sent without a key — through MCP,
   * or before keys — or by a server older than the app, which says none (ADR-0032).
   */
  idempotencyKey: Id.nullable().default(null),
})
export type SetLog = z.output<typeof SetLog>

/** An exercise a session is working through: enough to show its logger. */
export const SessionExercise = LoggedExercise.extend({ id: Id })
export type SessionExercise = z.output<typeof SessionExercise>

/** An exercise picked from the library, as a session works through it: its area read off its muscles. */
export const sessionExercise = (
  exercise: Pick<Exercise, 'id' | 'name' | 'tracking' | 'muscles'>,
): SessionExercise => ({
  id: exercise.id,
  name: exercise.name,
  tracking: exercise.tracking,
  area: areaOf(exercise.muscles),
})

/**
 * The exercises a session is working through when no plan day is shown — a session without a
 * plan, or one whose plan is out of reach: those it has logged, in the order first logged, then any
 * picked since. The logs are the record, so a reload continues where it left off instead of starting
 * from an empty screen. A set logged this way names no plan entry; with the plan out of reach there
 * is no progression to count it toward. An exercise the caller can no longer see has no name to
 * show, and no logger: nothing new can be logged against it.
 */
export function exercisesInSession(
  logs: readonly SetLog[],
  picked: readonly SessionExercise[],
): SessionExercise[] {
  const byId = new Map<string, SessionExercise>()
  for (const log of logs) {
    // A set logged against a plan entry belongs to that entry, not to what was added (#24).
    if (log.entryId === null && log.exercise !== null && !byId.has(log.exerciseId)) {
      byId.set(log.exerciseId, { id: log.exerciseId, ...log.exercise })
    }
  }
  for (const exercise of picked) if (!byId.has(exercise.id)) byId.set(exercise.id, exercise)
  return [...byId.values()]
}

export const WorkoutSession = z.object({
  id: Id,
  workoutId: Id.nullable(),
  dayId: Id.nullable(),
  startedAt: Timestamp,
  endedAt: Timestamp.nullable(),
  notes: z.string().nullable(),
  logs: z.array(SetLog),
  /** The rest running after its latest set, as the server keeps it (#38); null when none runs. */
  rest: SessionRest.nullable(),
})
export type WorkoutSession = z.output<typeof WorkoutSession>

/** An entry of the day a session follows, and the working sets done in its series so far. */
export const SessionEntry = WorkoutEntry.extend({ done: z.int().nonnegative() })
export type SessionEntry = z.output<typeof SessionEntry>

/** The day a session follows: the plan's day, each entry with its done count. */
export const SessionDay = WorkoutDay.extend({ entries: z.array(SessionEntry) })
export type SessionDay = z.output<typeof SessionDay>

/**
 * The plan a session follows, as its reader can reach it — decided by the server, from the same
 * visible relations it numbers sets by:
 *
 * - `null`: it follows no day — started without one, or its day has since been removed;
 * - `reachable: false`: it follows a day the reader can no longer see — they left the group it
 *   lives in. Its sets count as logged without a plan, and the session goes on as one;
 * - `reachable: true`: the day, each entry with its exercise (null when unavailable) and done count;
 *   and the workout's notes — how it is run, a bad day's rule — to be read while it is (#51).
 *
 * Decided here, not by a screen joining its own reads: a screen that failed to FETCH the plan took
 * that for a plan out of reach, and logged the next set into the wrong series.
 */
export const SessionPlan = z
  .discriminatedUnion('reachable', [
    z.object({ reachable: z.literal(false) }),
    z.object({ reachable: z.literal(true), day: SessionDay, workoutNotes: z.string().nullable() }),
  ])
  .nullable()
export type SessionPlan = z.output<typeof SessionPlan>

/**
 * What a session worked: its working sets per muscle, most first (`muscleSets`) — of the exercises
 * its reader can still see, as one out of reach has no muscles to count. Its body map and area mix
 * are read from it.
 */
const SessionMuscleSets = z.array(MuscleSets)

/** A session as read on its own: with the plan it follows. Writes answer the plain session. */
export const SessionDetail = WorkoutSession.extend({
  plan: SessionPlan,
  muscleSets: SessionMuscleSets,
})
export type SessionDetail = z.output<typeof SessionDetail>

/** List rows omit the logs, which are only needed when a single session is opened. */
export const WorkoutSessionSummary = WorkoutSession.omit({ logs: true, rest: true }).extend({
  workoutName: z.string().nullable(),
  dayName: z.string().nullable(),
  setCount: z.int().nonnegative(),
  /**
   * Weight × reps over its working sets, in grams. Work with no load — a plank, a run, an
   * unweighted pull-up — adds nothing, so 0 is a session that lifted nothing, not one that did no
   * work: `setCount` says that. See GLOSSARY.md, "Weight lifted".
   */
  liftedG: z.int().nonnegative(),
  /** The personal bests it set (GLOSSARY.md), judged as its own read judges them (#25). */
  personalBests: z.int().nonnegative(),
  muscleSets: SessionMuscleSets,
})
export type WorkoutSessionSummary = z.output<typeof WorkoutSessionSummary>

/** Both null starts an ad-hoc session. */
export const SessionStart = z.strictObject({
  workoutId: Id.nullable().default(null),
  dayId: Id.nullable().default(null),
})
export type SessionStart = z.output<typeof SessionStart>

/** A session's notes, as written: a journal of how it went. */
const SessionNotes = z.string().max(4000).describe(`How it went, what to change. ${PROSE_WORDS}`)

/**
 * Finishing is final: `endedAt` is set once, on a session in progress, and never cleared — there is
 * no reopening a session, and it takes no more sets. What it holds can still be fixed: a set
 * corrected or removed (`SetLogUpdate`), or the whole session deleted (#31). Notes stay editable: a
 * journal, not a change to what was logged. See GLOSSARY.md, "Session".
 */
export const SessionUpdate = z.strictObject({
  endedAt: Timestamp.optional(),
  notes: SessionNotes.nullable().optional(),
})
export type SessionUpdate = z.output<typeof SessionUpdate>

/**
 * The notes to keep from what was typed (#24, #25): trimmed, and none for nothing but space — or
 * `undefined`, when that is what is already kept and there is nothing to send.
 */
export function notesToKeep(typed: string, kept: string | null): string | null | undefined {
  const said = typed.trim() === '' ? null : typed.trim()
  return said === kept ? undefined : said
}

/** What was done in a set: its measures, how hard it was, and whether it was a warm-up. */
const SetDone = {
  weightG: LoggedWeightG.nullable().default(null),
  reps: LoggedReps.nullable().default(null),
  reserve: Reserve.nullable().default(null),
  durationS: LoggedDurationS.nullable().default(null),
  distanceMm: LoggedDistanceMm.nullable().default(null),
  isWarmup: z.boolean().default(false),
}

/**
 * One set as done. No `setIndex`: the server numbers every set within its series (`nextSetIndex`),
 * so the app and an AI cannot number them two different ways. Strict, so a caller still sending
 * one is told, not ignored.
 */
export const LogSetInput = z.strictObject({
  exerciseId: Id,
  entryId: Id.nullable().default(null),
  ...SetDone,
})
export type LogSetInput = z.output<typeof LogSetInput>

/**
 * `PATCH /sessions/:id/logs/:logId` — a set corrected (#31): how hard it was, said once it is done
 * (#24), or a past mistake fixed, of a session in progress or finished. Only what was done — never
 * its exercise or its place in a series: a set of another exercise is another set, removed and
 * logged again. Every field it names is replaced; one it leaves out is kept.
 */
export const SetLogUpdate = z.strictObject(patchOf(SetDone))
export type SetLogUpdate = z.output<typeof SetLogUpdate>

/**
 * A set sent on a weak signal may reach the server and lose its answer, and the phone cannot tell
 * which. So it sends the set again under the same key, made once for that set, and the server
 * answers a key it has already stored in the session with the stored set — a retry is never a
 * second set. A header, as the convention is, rather than a field: it says how the request is
 * sent, not what was lifted. Optional, so a client that does not retry need not send one.
 */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key'
export const LogSetHeaders = z.object({ [IDEMPOTENCY_KEY_HEADER]: Id.optional() })
export type LogSetHeaders = z.output<typeof LogSetHeaders>

/**
 * A whole, finished session in one write — how an AI records training it was told about. All or
 * nothing: one invalid set and nothing is logged, so a retry cannot duplicate the valid ones.
 */
export const SessionLogInput = z.strictObject({
  workoutId: Id.nullable().default(null),
  dayId: Id.nullable().default(null),
  notes: SessionNotes.nullable().default(null),
  sets: z.array(LogSetInput).min(1).max(200),
})
export type SessionLogInput = z.output<typeof SessionLogInput>

/**
 * A session's sets by exercise (#25), each exercise once, in the order first done — how a finished
 * session reads back: a superset's two exercises alternate as they were done, and are still two.
 */
export function byExercise<L extends { readonly exerciseId: string }>(logs: readonly L[]): L[][] {
  const groups = new Map<string, L[]>()
  for (const log of logs) groups.set(log.exerciseId, [...(groups.get(log.exerciseId) ?? []), log])
  return [...groups.values()]
}

export const SessionQuery = PaginationQuery.extend({
  workoutId: Id.optional(),
  since: Timestamp.optional(),
  /**
   * Only the session in progress (`true`) — there is at most one — or only finished ones (`false`).
   * `stringbool`, not `coerce.boolean`: a query string's "false" is a non-empty string, which
   * coercion reads as true.
   */
  inProgress: z.stringbool().optional(),
})
export type SessionQuery = z.output<typeof SessionQuery>

/** What a logged set measured. A logged set's measures, no more. */
export const LoggedEffort = SetLog.pick({
  reps: true,
  weightG: true,
  durationS: true,
  distanceMm: true,
})
export type LoggedEffort = z.output<typeof LoggedEffort>
