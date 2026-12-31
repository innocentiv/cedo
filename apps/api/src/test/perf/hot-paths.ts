import { withQueryCount } from '../../db/client.ts'
import type { PerfFixtures } from '../../db/seed-perf/index.ts'
import { resolveCaller } from '../../plugins/auth.ts'
import * as exerciseService from '../../modules/exercise/service.ts'
import * as workoutService from '../../modules/workout/service.ts'
import { logSet } from '../../modules/session/set-writes.ts'
import { own } from '../../modules/coaching/training.ts'
import { get as getSession } from '../../modules/session/plan.ts'
import { list as listSessions } from '../../modules/session/list.ts'
import { history } from '../../modules/session/history.ts'
import { today } from '../../modules/session/today.ts'
import { exportBackup, exportTrainingLog } from '../../modules/export/service.ts'
import { targetsForWorkout } from '../../modules/progression/service.ts'
import { targetsForSession } from '../../modules/progression/targets.ts'
import { trainingReview } from '../../modules/review/service.ts'
import { libraryAudit } from '../../modules/review/curation.ts'
import { list as listNotes } from '../../modules/note/service.ts'
import { bodyweightOf } from '../../modules/weigh-in/service.ts'
import { type QueryPlan, explainInOrder, slowestOf } from '../explain.ts'
import type { RecordedQuery } from '../../db/client.ts'

/**
 * The paths that decide whether this is usable on cheap hardware.
 *
 * Each is measured TWICE, at two volumes of the one dimension that would produce an N+1 — page
 * size, plan size, history depth, group count. The query count must be identical. That is an
 * invariant, not a threshold: a guessed number like "fewer than 8 queries" passes a broken
 * implementation on a small fixture and fails a correct one on a large plan.
 * See docs/adr/0018-n1-detection.md and docs/10-testing.md.
 */

type Size = 'small' | 'large'

export interface HotPath {
  readonly name: string
  /** What a regression here actually costs a user. Printed in the report. */
  readonly why: string
  /** What differs between the two runs. This is the axis the N+1 would grow along. */
  readonly dimension: string
  readonly maxQueries: number
  /**
   * A ceiling, not a target. Timings vary with the machine, so the structural assertions are the
   * real gate; this catches only a catastrophic regression such as a dropped index.
   */
  readonly budgetMs: number
  /** Tables that must never be scanned sequentially at this volume. */
  readonly noSeqScan: readonly string[]
  /**
   * Indexes that must actually appear in the plan. Existing is not the same as being used.
   *
   * Empty where more than one plan is legitimately correct — see the search path, where Postgres
   * rightly switches between the trigram index and an ordered walk depending on how selective the
   * term is. Pinning one of them would assert a planner choice, not a property of the schema.
   */
  readonly indexes: readonly string[]
  /**
   * Tables a paginated path must read in index order, never read-then-sort. Using the index is not
   * enough: an index whose order does not match the ORDER BY is still "used" to find the rows, and
   * then every matching row is sorted to return one page. See `expectNoSortOver`.
   */
  readonly ordered?: readonly string[]
  readonly run: (fixtures: PerfFixtures, size: Size) => Promise<unknown>
}

const pick = (fixtures: PerfFixtures, size: Size) =>
  size === 'small' ? fixtures.small : fixtures.large

/** Page sizes for the list paths. The caller is the same; only the number of rows differs. */
const PAGE = { small: 5, large: 50 } as const

export const HOT_PATHS: readonly HotPath[] = [
  {
    name: 'auth: resolve the caller',
    why: 'Runs on every authenticated request. Two queries here doubles the cost of the whole API.',
    dimension: 'group memberships (3 vs 52)',
    maxQueries: 1,
    budgetMs: 10,
    noSeqScan: ['sessions', 'group_members'],
    indexes: ['sessions_token_hash_idx', 'group_members_user_idx'],
    run: async (fixtures, size) => await resolveCaller(`Bearer ${pick(fixtures, size).token}`),
  },
  {
    name: 'GET /exercises (list)',
    why: 'The library screen. A per-row query here means 50 round trips to draw one page.',
    dimension: 'page size (5 vs 50)',
    // The page, its muscles, its media, and what the caller has to train with (#35).
    maxQueries: 4,
    budgetMs: 60,
    noSeqScan: ['exercises', 'exercise_media', 'media'],
    indexes: ['exercises_name_id_idx'],
    ordered: ['exercises'],
    run: async (fixtures, size) =>
      await exerciseService.list(own(fixtures.large.caller), { scope: 'all', limit: PAGE[size] }),
  },
  {
    name: 'GET /exercises?scope=favourites',
    why:
      'The pinned list: the favourites join narrows 10,000 visible exercises to the few the caller ' +
      'pinned. It must find them through the favourites, not by walking the library to look.',
    dimension: 'page size (5 vs 50)',
    // The page, its muscles, its media, and what the caller has to train with (#35).
    maxQueries: 4,
    budgetMs: 60,
    noSeqScan: ['exercises', 'exercise_favourites'],
    indexes: ['exercise_favourites_user_id_target_id_pk'],
    run: async (fixtures, size) =>
      await exerciseService.list(own(fixtures.large.caller), {
        scope: 'favourites',
        limit: PAGE[size],
      }),
  },
  {
    name: 'GET /exercises?q= (search)',
    why:
      'Substring search over 10,000 exercises. Postgres picks between the trigram index (a rare ' +
      'term) and an ordered walk it can stop early (a common one); both are correct, so only the ' +
      'absence of a sequential scan is asserted here. The trigram index has its own test.',
    dimension: 'page size (5 vs 50)',
    // The page, its muscles, its media, and what the caller has to train with (#35).
    maxQueries: 4,
    budgetMs: 120,
    noSeqScan: ['exercises'],
    indexes: [],
    run: async (fixtures, size) =>
      await exerciseService.list(own(fixtures.large.caller), {
        scope: 'all',
        q: 'Bench',
        limit: PAGE[size],
      }),
  },
  {
    name: 'GET /exercises?muscle= (filter)',
    why: 'Programming around an injury filters by muscle; it must not scan the join table.',
    dimension: 'page size (5 vs 50)',
    // The page, its muscles, its media, and what the caller has to train with (#35).
    maxQueries: 4,
    budgetMs: 120,
    noSeqScan: ['exercises', 'exercise_muscles'],
    indexes: ['exercises_name_id_idx', 'exercise_muscles_exercise_id_muscle_slug_pk'],
    run: async (fixtures, size) =>
      await exerciseService.list(own(fixtures.large.caller), {
        scope: 'all',
        muscle: 'pectoralis_major',
        limit: PAGE[size],
      }),
  },
  {
    name: 'GET /workouts (list)',
    why: "The plan screen. Day counts must come from one grouped query, not one per workout; what each plan works from one more, its working sets per exercise, and those exercises' muscles one more (ADR-0033).",
    dimension: 'page size (5 vs 50)',
    maxQueries: 4,
    budgetMs: 60,
    noSeqScan: ['workouts', 'workout_days', 'workout_entries', 'workout_sets', 'exercise_muscles'],
    indexes: [
      'workouts_name_id_idx',
      'workout_days_order_idx',
      'workout_entries_order_idx',
      'workout_sets_order_idx',
    ],
    ordered: ['workouts'],
    run: async (fixtures, size) =>
      await workoutService.list(fixtures.large.caller, { scope: 'all', limit: PAGE[size] }),
  },
  {
    name: 'GET /workouts/:id (full plan)',
    why: 'The classic N+1: one query per day, per entry, per set. A 14-day plan would be hundreds.',
    dimension: 'plan size (1 day / 3 entries vs 14 days / 560 entries)',
    // Plus what the caller has to train with, for whether each exercise is doable (#35).
    maxQueries: 10,
    budgetMs: 120,
    noSeqScan: ['workout_days', 'workout_entries', 'workout_sets', 'exercises'],
    /**
     * Every level is read through a visible relation, a subquery Postgres must pull up for these
     * indexes to serve it. An optimisation fence in a relation — `OFFSET 0`, a LIMIT, a DISTINCT —
     * turns each level into a filtered scan of the whole table. See
     * docs/adr/0019-visible-relations.md.
     */
    indexes: ['workout_days_order_idx', 'workout_entries_order_idx', 'workout_sets_order_idx'],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await workoutService.get(own(profile.caller), profile.workoutId)
    },
  },
  {
    name: "a plan's targets",
    why: "Every entry's target, as the caller's steps left it (ADR-0026). A per-entry step query grows with the plan.",
    dimension: 'plan size (3 vs 560 entries)',
    // The workout; its entries; their sets; the caller's latest steps; what they can load (#36).
    maxQueries: 5,
    budgetMs: 200,
    noSeqScan: ['progression_steps', 'workout_sets', 'workout_entries'],
    indexes: [
      'workout_entries_order_idx',
      'workout_sets_order_idx',
      'progression_steps_target_idx',
    ],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await targetsForWorkout(profile.caller, profile.workoutId)
    },
  },
  {
    name: 'GET /sessions (list)',
    why: "History. Set counts, weight lifted and sets per exercise must be one grouped query for the page, and those exercises' muscles one more, for what each session worked (ADR-0033); its personal bests three more — the sets from its oldest session to its newest, their exercises, and what came before them — never one per session (#25).",
    dimension: 'page size (5 vs 50)',
    maxQueries: 6,
    budgetMs: 60,
    noSeqScan: ['workout_sessions', 'set_logs', 'exercises', 'exercise_muscles'],
    indexes: ['workout_sessions_user_time_idx', 'set_logs_session_idx'],
    ordered: ['workout_sessions'],
    run: async (fixtures, size) =>
      await listSessions(own(fixtures.large.caller), { limit: PAGE[size] }),
  },
  {
    name: 'GET /sessions?inProgress=true',
    why: "Today's first question: is a session in progress? One, found by the index that keeps it one — not by scanning a person's history for it — then read as a history row is, its personal bests with it (#25).",
    dimension: 'sessions the person has finished (5 vs 200)',
    maxQueries: 6,
    budgetMs: 60,
    noSeqScan: ['workout_sessions', 'set_logs'],
    indexes: ['workout_sessions_in_progress_idx'],
    run: async (fixtures, size) =>
      await listSessions(own(pick(fixtures, size).caller), {
        limit: 1,
        inProgress: true,
      }),
  },
  {
    name: 'GET /sessions (next page)',
    why: 'Scrolling history. The cursor must seek into the index, not re-sort everything before it.',
    dimension: 'page size (5 vs 50)',
    // Page one to obtain a real cursor, then the page under test: six queries each.
    maxQueries: 12,
    budgetMs: 60,
    noSeqScan: ['workout_sessions', 'set_logs'],
    indexes: ['workout_sessions_user_time_idx', 'set_logs_session_idx'],
    ordered: ['workout_sessions'],
    run: async (fixtures, size) => {
      const caller = fixtures.large.caller
      const first = await listSessions(own(caller), { limit: PAGE[size] })
      return await listSessions(own(caller), {
        limit: PAGE[size],
        cursor: first.nextCursor ?? undefined,
      })
    },
  },
  {
    name: 'GET /export/training-log',
    why: 'A whole training history as a file (ADR-0036): the one read with no page, so it must find one person’s sets among everyone’s, in the same few reads however many there are.',
    dimension: 'sessions the person has finished (5 vs 200)',
    // The sessions; their sets; what each did; and those exercises' muscles, read with it.
    maxQueries: 4,
    budgetMs: 250,
    noSeqScan: ['workout_sessions', 'set_logs'],
    indexes: ['workout_sessions_user_time_idx', 'set_logs_session_idx'],
    run: async (fixtures, size) =>
      await exportTrainingLog(own(pick(fixtures, size).caller), {
        format: 'xlsx',
        timeZone: 'UTC',
      }),
  },
  {
    name: 'GET /export/backup',
    why: 'A whole account as one file (ADR-0036): its sessions, sets and steps found among everyone’s, and its plans and exercises read together — never one read per workout or per session.',
    dimension: 'sessions the person has finished (5 vs 200)',
    // The weigh-ins, notes, equipment and year of birth; the sessions, sets and steps; the workouts,
    // their days, entries and sets; the exercises, their muscles, their media and what is doable.
    maxQueries: 15,
    budgetMs: 400,
    // Not the steps: every one seeded is this person's, so reading them all is a scan rightly.
    noSeqScan: ['workout_sessions', 'set_logs'],
    indexes: ['workout_sessions_user_time_idx', 'set_logs_session_idx'],
    run: async (fixtures, size) =>
      await exportBackup(own(pick(fixtures, size).caller), { contents: 'everything' }),
  },
  {
    name: 'GET /exercises/recent',
    why: "What the picker leads with (#27): one grouped read of the person's own sets, however long their history, then the exercises it names — never one read per exercise or per session.",
    dimension: 'sessions the person has finished (5 vs 200)',
    // The ids by latest log; those of them visible; their muscles; their media; what the caller has.
    maxQueries: 5,
    budgetMs: 80,
    noSeqScan: ['workout_sessions', 'set_logs', 'exercises'],
    indexes: ['workout_sessions_user_time_idx', 'set_logs_session_idx'],
    run: async (fixtures, size) =>
      await exerciseService.recent(pick(fixtures, size).caller, { limit: 5 }),
  },
  {
    name: 'GET /today',
    why: "The first screen (#25): the session in progress, the next day of the current workout and its exercises, and this week — a fixed number of reads however long the history, the next day's plan or the week.",
    dimension: 'sessions the person has finished (5 vs 200)',
    // The session in progress as history reads it (six); the current workout, its days, the day
    // trained last that is still in it (three); the next day's targets as the plan editor reads
    // them — its entries, their sets, the reader's steps, what they can load — and its exercises'
    // muscles (five); the week, and what its sessions worked, as history reads it (three).
    maxQueries: 17,
    budgetMs: 80,
    noSeqScan: [
      'workout_sessions',
      'set_logs',
      'workout_days',
      'workout_entries',
      'exercises',
      'exercise_muscles',
      'progression_steps',
    ],
    // No `ordered`: the session in progress is found by its own index, at most one row, and that
    // row "sorted" — as on `GET /sessions?inProgress=true`, which is why that path has none either.
    indexes: ['workout_sessions_user_time_idx', 'workout_sessions_in_progress_idx'],
    run: async (fixtures, size) =>
      await today(pick(fixtures, size).caller, {
        weekStart: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      }),
  },
  {
    name: 'GET /sessions/:id',
    why: 'Read back during a live workout, with the day it follows. Must not issue one query per logged set, nor per entry of the day.',
    dimension: 'logged sets (9 vs 60), and the entries of the day followed',
    // The session and its logs; then the day, its entries, their sets, and the five exercise reads;
    // and its exercises as the reader sees them, with their muscles for each one's area (ADR-0033);
    // and one grouped read of their earlier bests, to mark a personal best (#24); and the workout's
    // notes, by its key, to be read mid-session (#51); and what it worked per muscle (ADR-0033) —
    // its working sets per exercise, and those exercises' muscles.
    maxQueries: 15,
    budgetMs: 60,
    // Its logs LEFT JOIN the plan's entries, which reach the days, and its day reads their sets.
    noSeqScan: [
      'set_logs',
      'exercises',
      'exercise_muscles',
      'workout_entries',
      'workout_days',
      'workout_sets',
    ],
    indexes: ['set_logs_session_idx'],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await getSession(own(profile.caller), profile.sessionId)
    },
  },
  {
    name: 'GET /sessions/:id/targets',
    why:
      "Read as a live session opens: each entry's target, carried over the sessions before it, and " +
      "last time's sets. Must not issue a query per entry of the day, nor scan the logs table.",
    dimension: 'the entries of the day, and the history behind them',
    // The session; the day's entries, their sets, their logs; last time's sets; what the athlete
    // can load (#36).
    maxQueries: 6,
    budgetMs: 80,
    noSeqScan: ['set_logs', 'workout_sessions', 'workout_entries', 'workout_sets'],
    // Both log reads enter through the person's sessions, then each session's logs.
    indexes: [
      'workout_entries_order_idx',
      'workout_sets_order_idx',
      'workout_sessions_user_time_idx',
      'set_logs_session_idx',
    ],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await targetsForSession(profile.caller, profile.openSessionId)
    },
  },
  {
    name: 'GET /exercises/:id/history',
    why: 'Reads the largest table in the system, and is what a progress chart will consume.',
    dimension: 'logs for the exercise (tens vs tens of thousands)',
    // Its tracking; its latest sessions' sets; and what came before the oldest of them, to mark a
    // personal best as each session's own read does (#25).
    maxQueries: 3,
    budgetMs: 80,
    noSeqScan: ['set_logs', 'workout_sessions'],
    // The exercise's sets by `set_logs_exercise_time_idx` pick the sessions; each one's sets by id.
    indexes: [
      'set_logs_exercise_time_idx',
      'workout_sessions_user_time_idx',
      'set_logs_session_idx',
    ],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await history(own(profile.caller), profile.exerciseId, { limit: 20 })
    },
  },
  {
    name: 'POST /sessions/:id/logs (write)',
    why:
      'The one write a user repeats dozens of times an hour, mid-workout, on a phone. It is also ' +
      'the only guarded path that mutates, so its plans are read without ANALYZE.',
    dimension: 'sets already logged in the session (9 vs 60)',
    // Four, plus reading the set's series under the lock to number it — its logs LEFT JOINed onto
    // the plan entries the caller can still reach, in the same query — then the set answered as its
    // session reads it, personal best and all (#24): the session, its logs, its earlier bests, its
    // exercises' areas. And the rest it starts, kept by the server (#38): the session, its sets, the
    // day's entries and their sets' kinds — read narrowly (`session/rest.ts`) — then written.
    maxQueries: 14,
    budgetMs: 40,
    noSeqScan: [
      'workout_sessions',
      'set_logs',
      'workout_entries',
      'workout_days',
      'exercises',
      'exercise_muscles',
    ],
    indexes: [],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await logSet(profile.caller, profile.openSessionId, {
        exerciseId: profile.exerciseId,
        entryId: null,
        weightG: 60_000,
        reps: 8,
        reserve: null,
        durationS: null,
        distanceMm: null,
        isWarmup: false,
      })
    },
  },
  {
    name: 'training review',
    why: 'The MCP review tool. It aggregates a whole training block and is the slowest read here.',
    dimension: 'sessions in the window (5 vs 200)',
    // Six over the training — the last its exercises' muscles, for each one's area (ADR-0033) —
    // and three about them (#42): the period's weigh-ins, the latest before it, and the year they
    // were born.
    maxQueries: 9,
    budgetMs: 400,
    noSeqScan: ['set_logs', 'workout_sessions', 'weigh_ins'],
    indexes: ['workout_sessions_user_time_idx', 'set_logs_session_idx'],
    run: async (fixtures, size) => {
      const profile = pick(fixtures, size)
      return await trainingReview(own(profile.caller), 8)
    },
  },
  {
    name: 'GET /notes',
    why: 'What is known about someone, read before every plan (#41). Who wrote each is one join, never a query per note; theirs are found by index among everyone’s, and sorted — at most 100, so not paged.',
    dimension: 'notes about them (5 vs 100)',
    maxQueries: 1,
    budgetMs: 30,
    noSeqScan: ['athlete_notes'],
    indexes: ['athlete_notes_athlete_idx'],
    run: async (fixtures, size) => await listNotes(own(pick(fixtures, size).caller)),
  },
  {
    name: 'GET /weigh-ins',
    why: 'Bodyweight over a period, on Progress and an athlete’s page and in every review (#42). Who took each is one join; the period’s, and the latest before it, are each found by the (athlete, day) index among everyone’s. At most a year’s, so not paged — and sorted: `bun run perf` saw the planner rightly prefer a sort of 365 to an ordered walk.',
    dimension: 'weigh-ins in a 52-week period (10 vs 365)',
    maxQueries: 2,
    budgetMs: 30,
    noSeqScan: ['weigh_ins'],
    indexes: ['weigh_ins_athlete_day_idx'],
    run: async (fixtures, size) => await bodyweightOf(own(pick(fixtures, size).caller), 52),
  },
  {
    name: 'library audit',
    why:
      'A curator auditing a 10,000-exercise library of distinct names (seed-perf/curated.ts). Each ' +
      'candidate looks up its near-duplicates through the trigram index. With a per-candidate ' +
      'LIMIT the planner bet on walking the library in name order instead — 23s here — and at ' +
      "pg_trgm's default threshold the index handed back every loose match: 1s against 0.28s.",
    dimension: 'none — one library, so both runs must issue the same statements',
    maxQueries: 6,
    budgetMs: 700,
    noSeqScan: ['exercises'],
    indexes: ['exercises_name_trgm_idx'],
    run: async (fixtures) => await libraryAudit(fixtures.curator, fixtures.curator.personalGroupId),
  },
]

export interface Measurement {
  readonly path: HotPath
  readonly smallCount: number
  readonly largeCount: number
  readonly statements: readonly RecordedQuery[]
  readonly plans: readonly QueryPlan[]
  readonly slowestMs: number
}

/**
 * Runs both sizes and explains the LARGE run's statements — the small one exists only to make the
 * query count comparable, and its plans are the ones nobody is at risk from.
 */
export async function measure(path: HotPath, fixtures: PerfFixtures): Promise<Measurement> {
  /**
   * Warmed first so the measurement is not dominated by the first connection and plan cache miss.
   *
   * This means a write path runs three times per measurement. That is deliberate and harmless — the
   * rows it adds are the same shape as the seed's — but it is why no write path may assert on row
   * counts, and why `explain` never runs a write under ANALYZE.
   */
  await path.run(fixtures, 'small')

  const small = await withQueryCount(async () => await path.run(fixtures, 'small'))
  const large = await withQueryCount(async () => await path.run(fixtures, 'large'))

  // Explained once, and the budget read off the same plans: a second pass would re-run every
  // statement under ANALYZE, doubling both the work and the writes on a write path.
  const plans = await explainInOrder(large.statements)

  return {
    path,
    smallCount: small.count,
    largeCount: large.count,
    statements: large.statements,
    plans,
    slowestMs: slowestOf(plans),
  }
}
