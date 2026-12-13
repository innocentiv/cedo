import { z } from 'zod'
import { Area } from './area.ts'
import { formatEffort } from './effort.ts'
import { TrackingMode } from './exercise.ts'
import { WorkoutSessionSummary } from './log.ts'
import { SetTarget } from './progression.ts'
import { MuscleSets } from './muscle.ts'
import { Id, Timestamp } from './primitives.ts'
import type { WeightUnit } from './units.ts'
import { WeekSession } from './week.ts'

/**
 * `GET /today` (#25): what to do next, answered by the server rather than joined by a screen. See
 * docs/08-frontend.md, "Today", and GLOSSARY.md, "Current workout" and "Next day".
 */

/** Where the reader's week starts, in their own time (`startOfWeek`): the server cannot know it. */
export const TodayQuery = z.object({ weekStart: Timestamp })
export type TodayQuery = z.output<typeof TodayQuery>

/** The next day of the current workout: enough to say what it is and start it. */
export const NextDay = z.object({
  workoutId: Id,
  workoutName: z.string(),
  dayId: Id,
  dayName: z.string(),
  /**
   * The day's entries in plan order — those whose exercise the reader can still see — each with its
   * area, its working sets, and what a working set of it asks next: the reader's target, as the
   * plan editor and the logger read it (`EntryTarget.target`).
   */
  entries: z.array(
    z.object({
      entryId: Id,
      name: z.string(),
      tracking: TrackingMode,
      area: Area.nullable(),
      sets: z.int().nonnegative(),
      target: SetTarget,
    }),
  ),
  /** What the day works, as planned: its working sets per muscle, most first (`muscleSets`). */
  muscleSets: z.array(MuscleSets),
})
export type NextDay = z.output<typeof NextDay>

/**
 * `5 × 5 × 107.5 kg`, `3 × 1:20`: an entry of the next day, as Today lists it — its working sets,
 * then what each asks.
 */
export const plannedLine = (
  entry: Pick<NextDay['entries'][number], 'sets' | 'target' | 'tracking'>,
  unit: WeightUnit,
): string => `${String(entry.sets)} × ${formatEffort(entry.target, entry.tracking, unit)}`

export const Today = z.object({
  /** The session in progress — at most one. */
  inProgress: WorkoutSessionSummary.nullable(),
  /** Null with no current workout: nothing trained from a plan the reader can still see. */
  next: NextDay.nullable(),
  /**
   * Each session of this week, oldest first: when it started, and what it worked — the week's strip,
   * a day's mix of areas, and its count.
   */
  week: z.array(WeekSession),
})
export type Today = z.output<typeof Today>

/**
 * The next day (GLOSSARY.md): the one after the day trained last, in plan order, back to the first
 * after the last. `lastDayId` is the latest day trained that is still in the plan — a day removed
 * since is skipped, as if it had not been trained. None trained yet: the first.
 */
export function nextDayOf<D extends { readonly id: string }>(
  days: readonly D[],
  lastDayId: string | null,
): D | undefined {
  const last = days.findIndex((d) => d.id === lastDayId)
  return last === -1 ? days[0] : days[(last + 1) % days.length]
}
