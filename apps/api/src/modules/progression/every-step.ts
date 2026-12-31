import { asc, eq } from 'drizzle-orm'
import { db } from '../../db/client.ts'
import { progressionSteps } from '../../db/schema.ts'
import { visibleWorkoutDays, visibleWorkoutEntries } from '../../db/visible.ts'
import type { Training } from '../coaching/training.ts'

/**
 * Every step of a training, in the order training happened, on the plans its reader can still reach
 * — each with the workout it is on. What a backup carries (ADR-0036).
 */
export async function everyStep(training: Training) {
  const entries = visibleWorkoutEntries(training.reader)
  const days = visibleWorkoutDays(training.reader)
  return await db
    .select({
      workoutId: days.workoutId,
      entryId: progressionSteps.entryId,
      sessionId: progressionSteps.sessionId,
      kind: progressionSteps.kind,
      takenAt: progressionSteps.takenAt,
      from: progressionSteps.from,
      target: progressionSteps.target,
      held: progressionSteps.held,
      streak: progressionSteps.streak,
      against: progressionSteps.against,
    })
    .from(progressionSteps)
    .innerJoin(entries, eq(entries.id, progressionSteps.entryId))
    .innerJoin(days, eq(days.id, entries.dayId))
    .where(eq(progressionSteps.userId, training.athleteId))
    .orderBy(asc(progressionSteps.takenAt), asc(progressionSteps.id))
}

export type EveryStep = Awaited<ReturnType<typeof everyStep>>
