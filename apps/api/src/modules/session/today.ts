import { and, asc, gte } from 'drizzle-orm'
import type { Today, TodayQuery } from '@cedo/contract'
import { db } from '../../db/client.ts'
import { workoutSessions } from '../../db/schema.ts'
import type { Caller } from '../../plugins/auth.ts'
import { list } from './list.ts'
import { nextDay } from './next-day.ts'
import { totalsFor } from './totals.ts'
import { type Training, own, sessionsOf } from '../coaching/training.ts'

/**
 * `GET /today` (#25): the session in progress, the next day of the current workout, and this week —
 * what the first screen shows, decided here rather than joined there. See GLOSSARY.md, "Current
 * workout" and "Next day".
 */
export async function today(caller: Caller, query: TodayQuery): Promise<Today> {
  const training = own(caller)
  const [inProgress, next, week] = await Promise.all([
    list(training, { inProgress: true, limit: 1 }),
    nextDay(caller),
    thisWeek(training, new Date(query.weekStart)),
  ])
  return { inProgress: inProgress.items[0] ?? null, next, week }
}

/** Each session since the week began, oldest first, with what it worked (`totalsFor`). */
async function thisWeek(training: Training, since: Date): Promise<Today['week']> {
  const sessions = await db
    .select({ id: workoutSessions.id, startedAt: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(and(sessionsOf(training), gte(workoutSessions.startedAt, since)))
    .orderBy(asc(workoutSessions.startedAt))
  const totals = await totalsFor(
    training.reader,
    sessions.map((s) => s.id),
  )
  return sessions.map((s) => ({
    startedAt: s.startedAt.toISOString(),
    muscleSets: totals.get(s.id)?.muscleSets ?? [],
  }))
}
