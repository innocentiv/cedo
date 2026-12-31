import { exerciseName, mmToM, sessionName } from '@cedo/contract'
import type { LoggedSession, LoggedSet } from '../session/training-log.ts'
import { type Cell, type ReaderTerms, type Table, weightIn } from './table.ts'

/**
 * The training log as an export says it (ADR-0036): a row a set, and — in a workbook — a row a
 * session. Every row of a set says its session's date, workout and notes too, so a table filtered or
 * sorted any way still says where each came from.
 */

/** Nothing for a session that followed no plan; one since out of reach is said to be. */
const workoutOf = ({ session: { workoutId, workoutName } }: LoggedSession): string | null =>
  workoutId === null ? null : sessionName({ workoutId, workoutName, dayName: null })

/**
 * Each set with its number among its exercise's in the session, warm-ups included: 1, 2, 3. Not its
 * number in its series (GLOSSARY.md): a table names no plan entry, so an exercise planned twice in a
 * day would show two sets 1.
 */
function numbered(sets: readonly LoggedSet[]): { set: LoggedSet; number: number }[] {
  const done = new Map<string, number>()
  return sets.map((set) => {
    const number = (done.get(set.exerciseId) ?? 0) + 1
    done.set(set.exerciseId, number)
    return { set, number }
  })
}

export function setsTable(sessions: readonly LoggedSession[], { unit, clock }: ReaderTerms): Table {
  return {
    name: 'Sets',
    columns: [
      'Date',
      'Workout',
      'Day',
      'Exercise',
      'Set',
      'Kind',
      `Weight (${unit})`,
      'Reps',
      'Reps in reserve',
      'Duration (s)',
      'Distance (m)',
      'Session notes',
    ],
    rows: sessions.flatMap((logged): Cell[][] => {
      const { session } = logged
      const started = clock(session.startedAt)
      const workout = workoutOf(logged)
      return numbered(logged.sets).map(({ set, number }) => [
        started,
        workout,
        session.dayName,
        exerciseName(set.exercise === null ? null : { name: set.exercise }),
        number,
        set.isWarmup ? 'Warm-up' : 'Working',
        weightIn(set.weightG, unit),
        set.reps,
        set.reserve,
        set.durationS,
        set.distanceMm === null ? null : mmToM(set.distanceMm),
        session.notes,
      ])
    }),
  }
}

export function sessionsTable(
  sessions: readonly LoggedSession[],
  { unit, clock }: ReaderTerms,
): Table {
  return {
    name: 'Sessions',
    columns: [
      'Started',
      'Finished',
      'Workout',
      'Day',
      'Working sets',
      `Weight lifted (${unit})`,
      'Notes',
    ],
    rows: sessions.map((logged) => [
      clock(logged.session.startedAt),
      logged.session.endedAt === null ? null : clock(logged.session.endedAt),
      workoutOf(logged),
      logged.session.dayName,
      logged.workingSets,
      weightIn(logged.liftedG, unit),
      logged.session.notes,
    ]),
  }
}
