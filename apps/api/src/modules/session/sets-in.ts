import { eq, getTableColumns, sql } from 'drizzle-orm'
import { QueryBuilder } from 'drizzle-orm/pg-core'
import { setLogs } from '../../db/schema.ts'
import type { Caller } from '../../plugins/auth.ts'
import { planEntries } from '../workout/plan.ts'

/**
 * The sets in a session, each with its plan entry as the reader reaches it, as a relation to select
 * from: `entryId` is the entry a set answers only while that entry is in the session's plan and
 * within the reader's reach, and null otherwise. A set whose entry is gone or out of reach counts as
 * logged with none (GLOSSARY.md, "Series").
 *
 * Everything that asks which entry a session's set answers reads it here — the session as it is
 * shown, the next set's number, the rest kept after the latest, the entries a session's steps cover
 * — so they cannot disagree. They once could: the rest read the stored id, found no such entry in a
 * day the lifter had lost, and ended a rest the phone was still counting. The stored `entry_id` is
 * not in the relation, and `sets-in.test.ts` fails on it read beside it in `session/`.
 *
 * The reader is whoever asks: the lifter, for a write to their own session, or a coach reading an
 * athlete's. Whose session it is, is the caller's to have checked — this narrows by its id alone.
 *
 * An aliased subquery, `(select set_logs.*, plan_entries.id as entry_id from set_logs left join
 * plan_entries … where session_id = …) as sets_in`, which Postgres pulls up into the outer query, as
 * for `setsOf` beside it. A subquery's own ORDER BY is not kept, so each reader orders what it
 * reads.
 */

const qb = new QueryBuilder()

export function setsIn(
  reader: Caller,
  session: { readonly id: string; readonly workoutId: string | null },
) {
  const plan = planEntries(reader, session.workoutId)
  const { entryId: _stored, ...columns } = getTableColumns(setLogs)
  return qb
    .select({
      ...columns,
      // Aliased: the entry's `id` and the set's would otherwise be two columns of one name.
      entryId: sql<string | null>`${plan.id}`.as('entry_id'),
    })
    .from(setLogs)
    .leftJoin(plan, eq(plan.id, setLogs.entryId))
    .where(eq(setLogs.sessionId, session.id))
    .as('sets_in')
}
