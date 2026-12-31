import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { SQL } from 'bun'
import { type Workout, WorkoutPlanInput, calendarDayOf, kgToG, mToMm } from '@cedo/contract'
import type { ApiClient } from '../src/api/client.ts'
import {
  type Layout,
  type Page,
  TEST_DATABASE_URL,
  sharedApi,
  signUp,
  stopSharedApi,
  withApp,
} from './harness.ts'
import { unique } from './screens/auth.ts'
import { settings } from './screens/settings.ts'

/** The first set of the session's list shown — tapped, it opens below itself to be fixed (#63). */
const FIRST_SET = `[...document.querySelectorAll('[data-testid^="logged-set-"]')].filter((e) => e.offsetParent != null)[0]`

/**
 * `bun run gallery [--only <state>] [--layout mobile|desktop|narrow] [--out <dir>] [--before <dir>]` — every
 * screen, in the states a person actually meets, at a phone's width and a laptop's, to
 * `.artifacts/gallery/`, or to `.artifacts/<dir>` with `--out`. `--before` names an earlier gallery
 * in `.artifacts/`, and `index.html` puts each of its frames beside the new one: a restyle is read
 * state by state against what it replaced (docs/ux/2026-12-design-refresh-plan.md).
 *
 * `shot` renders one route for an account with nothing in it, cut at the fold. Judging how the app
 * LOOKS needs what it looks like in use: a plan of four days, weeks of history behind it, a session
 * half done, a coach's group — and the whole page, not its first screen. So each layout seeds one
 * such account, walks every screen and the states inside them (the picker open, a set mid-rest),
 * and photographs each down to its end, a frame per viewport. `index.html` lays mobile and desktop
 * side by side, state by state. See docs/08-frontend.md, "Seeing what you built".
 *
 * Tooling, not a test: it asserts nothing, and the one thing it does that a journey may not — dating
 * its fixture sessions into the past, in its own throwaway database — is what makes a history and a
 * trend look like weeks of training rather than one afternoon.
 */

const ARTIFACTS = join(import.meta.dir, '..', '..', '..', '.artifacts')
const LAYOUTS: Readonly<Record<string, Layout>> = {
  mobile: 'phone',
  desktop: 'desktop',
  narrow: 'narrow',
}
const MAX_FRAMES = 6
/** A whole backup of invented training: the contract's own fixture. */
const BACKUP = join(import.meta.dir, '../../../packages/contract/src/fixtures/backup-v1.json')

const args = Bun.argv.slice(2)
/** The value after a flag, or nothing when it is not given. */
const flag = (name: string): string | undefined =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined
const only = flag('--only')
const layoutArg = flag('--layout')
const outName = flag('--out') ?? 'gallery'
const before = flag('--before')
const OUT = join(ARTIFACTS, outName)
// The sidebar's narrowest width only when asked: every other run is phone beside laptop.
const layouts = Object.entries(LAYOUTS).filter(([name]) =>
  layoutArg === undefined ? name !== 'narrow' : name === layoutArg,
)

// ---------------------------------------------------------------------------------------------
// The world: one athlete's training, as it looks a few weeks into a block
// ---------------------------------------------------------------------------------------------

interface World {
  readonly username: string
  readonly password: string
  readonly planId: string
  readonly squatId: string
  readonly customId: string
  readonly clubId: string
  /** A group of Sam's own, with Dana in it: one they manage, members removable. */
  readonly homeId: string
  /** The coach's plan in their club, which Sam reads. */
  readonly coachPlanId: string
  /** Sam, as their coach reads them (#30). */
  readonly athleteId: string
  readonly coach: Credentials
  /** Someone just signed up: no plan yet. */
  readonly newcomer: Credentials
}

interface Credentials {
  readonly username: string
  readonly password: string
}

const findExercise = async (api: ApiClient, name: string): Promise<string> => {
  const found = (await api.exercises.list({ q: name, limit: 10 })).items.find(
    (e) => e.name === name,
  )
  if (found === undefined) throw new Error(`The seeded library has no ${name}`)
  return found.id
}

/** A weight lift: `sets` working sets of `reps` at `kg`, with a warm-up or two before heavy ones. */
const lift = (
  exerciseId: string,
  sets: number,
  reps: number,
  kg: number,
  extra: {
    warmups?: number
    cue?: string
    rest?: number
    linear?: number
    /** Reps in reserve ramping by set (ADR-0026) — the editor's rows by set. */
    reserves?: readonly number[]
  } = {},
) => ({
  exerciseId,
  restSeconds: extra.rest ?? 120,
  cue: extra.cue ?? null,
  progression:
    extra.linear === undefined
      ? {
          kind: 'double' as const,
          repRange: [reps, reps + 2] as [number, number],
          incrementG: 2500,
        }
      : { kind: 'linear' as const, incrementG: kgToG(extra.linear), afterSuccesses: 1 },
  sets: [
    ...Array.from({ length: extra.warmups ?? 0 }, (_, i) => ({
      targetReps: 5,
      targetWeightG: kgToG(Math.round((kg * (0.4 + 0.2 * i)) / 2.5) * 2.5),
      isWarmup: true,
    })),
    ...Array.from({ length: sets }, (_, i) => ({
      targetReps: reps,
      targetWeightG: kgToG(kg),
      targetReserve: extra.reserves?.[i] ?? null,
    })),
  ],
})

const PLAN_NOTES = `Four days a week: Lower A, Upper A, rest, Lower B, Upper B. **Block 2 of 3**, five weeks.

## Effort
- Main lifts stop with **2 reps in reserve**; accessories may go to 1.
- Never to failure on squat or bench.

## Progression
1. Squat and bench add 2.5 kg after two sessions running at every target.
2. Accessories climb reps to the top of the range, then add the smallest step.

## Supersets
Rest after the round, not between the pair.

| Week | Sets | Reserve |
| --- | --- | --- |
| 1–2 | 3 | 2 |
| 3–4 | 4 | 1 |
| 5 | 2 | 3 |

## Bad day
If the first working set of squat feels two reps harder than it should, drop 10% and finish the day. Do not chase it.

## Cardio
Two 30-minute easy rides on rest days; never the day before Lower A.`

async function seed(): Promise<World> {
  const username = unique('sam')
  const { api, user: sam } = await signUp(username, 'Sam Rivera')

  const ex = Object.fromEntries(
    await Promise.all(
      [
        'Barbell Back Squat',
        'Romanian Deadlift',
        'Leg Press',
        'Standing Calf Raise',
        'Plank',
        'Barbell Bench Press',
        'Barbell Row',
        'Overhead Press',
        'Pull-Up',
        'Face Pull',
        'Conventional Deadlift',
        'Front Squat',
        'Bulgarian Split Squat',
        'Hanging Leg Raise',
        'Rowing Machine',
        'Incline Dumbbell Press',
        'Lat Pulldown',
        'Dumbbell Lateral Raise',
        'Triceps Pushdown',
        'Barbell Curl',
      ].map(async (name) => [name, await findExercise(api, name)] as const),
    ),
  )
  const at = (name: string): string => {
    const id = ex[name]
    if (id === undefined) throw new Error(`No ${name}`)
    return id
  }

  const video = await api.media.link({ url: 'https://www.youtube.com/watch?v=MeIiIdhvXT4' })
  const custom = await api.exercises.create({
    name: 'Tempo Goblet Squat',
    tracking: 'weight_reps',
    equipment: ['dumbbells'],
    description: 'A goblet squat with a three-second descent and a pause at the bottom.',
    instructions:
      'Hold the dumbbell at your chest. Descend for three seconds, pause one, drive up. Keep your elbows inside your knees.',
    muscles: [
      { muscle: 'quadriceps', loadPct: 60 },
      { muscle: 'gluteus_maximus', loadPct: 30 },
      { muscle: 'adductors', loadPct: 10 },
    ],
    mediaIds: [video.id],
  })

  const created = await api.workouts.create({
    name: 'Upper / Lower — Block 2',
    // As an AI writes them over MCP (#51): long, sectioned, in Markdown.
    notes: PLAN_NOTES,
  })
  const plan: Workout = await api.workouts.replacePlan(
    created.id,
    WorkoutPlanInput.parse({
      days: [
        {
          name: 'Lower A',
          entries: [
            lift(at('Barbell Back Squat'), 5, 5, 100, {
              warmups: 2,
              linear: 2.5,
              rest: 180,
              cue: 'Brace before you unrack. Hips and shoulders rise together; knees track over the toes all the way down.',
            }),
            lift(at('Romanian Deadlift'), 3, 8, 80, { reserves: [2, 1, 0] }),
            lift(at('Leg Press'), 3, 12, 160, { rest: 90 }),
            lift(at('Standing Calf Raise'), 4, 12, 60, { rest: 60 }),
            {
              exerciseId: at('Plank'),
              restSeconds: 60,
              progression: { kind: 'linear_duration', incrementS: 10, afterSuccesses: 1 },
              sets: [{ targetDurationS: 60 }, { targetDurationS: 60 }, { targetDurationS: 60 }],
            },
          ],
        },
        {
          name: 'Upper A',
          entries: [
            // Manual: a top set and its back-offs, written as on paper (ADR-0026).
            {
              ...lift(at('Barbell Bench Press'), 3, 8, 75, { warmups: 2, rest: 180 }),
              progression: { kind: 'none' as const },
              sets: [
                { targetReps: 5, targetWeightG: kgToG(35), isWarmup: true },
                { targetReps: 5, targetWeightG: kgToG(55), isWarmup: true },
                { targetReps: 5, targetWeightG: kgToG(90), targetReserve: 1 },
                ...Array.from({ length: 3 }, () => ({
                  targetReps: 8,
                  targetWeightG: kgToG(75),
                  targetReserve: 2,
                })),
              ],
            },
            lift(at('Barbell Row'), 4, 8, 70),
            lift(at('Overhead Press'), 3, 8, 50),
            {
              exerciseId: at('Pull-Up'),
              restSeconds: 120,
              sets: [{ targetReps: 8 }, { targetReps: 8 }, { targetReps: 8 }],
            },
            { ...lift(at('Face Pull'), 3, 15, 20, { rest: 60 }), supersetGroup: 'A' },
            { ...lift(at('Dumbbell Lateral Raise'), 3, 15, 10, { rest: 60 }), supersetGroup: 'A' },
          ],
        },
        {
          name: 'Lower B',
          entries: [
            lift(at('Conventional Deadlift'), 3, 5, 140, { warmups: 3, linear: 5, rest: 240 }),
            lift(at('Front Squat'), 3, 6, 75),
            lift(at('Bulgarian Split Squat'), 3, 10, 20, { rest: 90 }),
            {
              exerciseId: at('Hanging Leg Raise'),
              restSeconds: 60,
              sets: [{ targetReps: 12 }, { targetReps: 12 }, { targetReps: 12 }],
            },
            {
              exerciseId: at('Rowing Machine'),
              restSeconds: null,
              progression: { kind: 'linear_distance', incrementMm: 250_000, afterSuccesses: 1 },
              sets: [{ targetDistanceMm: mToMm(2000), targetDurationS: 480 }],
            },
          ],
        },
        {
          name: 'Upper B',
          entries: [
            lift(at('Incline Dumbbell Press'), 4, 10, 30),
            lift(at('Lat Pulldown'), 4, 10, 65),
            lift(at('Triceps Pushdown'), 3, 12, 30, { rest: 60 }),
            lift(at('Barbell Curl'), 3, 10, 35, { rest: 60 }),
            lift(custom.id, 3, 10, 26),
          ],
        },
      ],
    }),
  )
  await api.workouts.favourite(plan.id, true)

  // Three weeks, four days a week, oldest first: each set as prescribed, a little heavier each week.
  const notes = [null, 'Squat moved fast today.', null, 'Left knee a bit cranky.', null, null]
  const db = new SQL(TEST_DATABASE_URL)
  const weeks = 3
  for (let n = 0; n < weeks * 4; n += 1) {
    const day = plan.days[n % 4]
    if (day === undefined) continue
    const week = Math.floor(n / 4)
    const session = await api.sessions.start({ workoutId: plan.id, dayId: day.id })
    for (const entry of day.entries) {
      for (const set of entry.sets) {
        const { target } = set
        await api.sessions.logSet(session.id, {
          exerciseId: entry.exerciseId,
          entryId: entry.id,
          weightG:
            target.weightG === null ? null : target.weightG + (set.isWarmup ? 0 : week * 2500),
          reps: target.reps,
          durationS: target.durationS === null ? null : target.durationS + week * 5,
          distanceMm: target.distanceMm,
          reserve: set.isWarmup || target.reps === null ? null : 3 - (week % 3),
          isWarmup: set.isWarmup,
        })
      }
    }
    await api.sessions.update(session.id, {
      endedAt: new Date().toISOString(),
      notes: notes[n % notes.length] ?? null,
    })
    // Dated back: day n of the block, at about six in the evening, an hour and ten long.
    const daysAgo = Math.round((weeks * 4 - n) * 1.75)
    await db`update workout_sessions
      set started_at = date_trunc('day', now()) - make_interval(days => ${daysAgo}) + interval '18 hours',
          ended_at = date_trunc('day', now()) - make_interval(days => ${daysAgo}) + interval '19 hours 10 minutes'
      where id = ${session.id}`
    await db`update set_logs l
      set logged_at = s.started_at + make_interval(mins => (row_number * 3)::int)
      from workout_sessions s,
        (select id, row_number() over (order by logged_at, set_index) from set_logs where session_id = ${session.id}) o
      where l.session_id = ${session.id} and s.id = l.session_id and o.id = l.id`
  }
  await db.close()

  // A coach's club Sam belongs to and shares training with, with a plan of the coach's in it.
  const coachName = unique('dana')
  const coach = await signUp(coachName, 'Dana Okafor')
  const newcomerName = unique('robin')
  await signUp(newcomerName, 'Robin Vale')
  const club = await coach.api.groups.create({ name: 'Northside Barbell Club' })
  await coach.api.groups.addMember(club.id, { username, role: 'reader' })
  const coachPlan = await coach.api.workouts.create({ name: 'Squat Cycle — Peaking', notes: null })
  await coach.api.workouts.replacePlan(
    coachPlan.id,
    WorkoutPlanInput.parse({
      days: [
        { name: 'Heavy', entries: [lift(at('Barbell Back Squat'), 3, 3, 120, { warmups: 3 })] },
      ],
    }),
  )
  await coach.api.workouts.transfer(coachPlan.id, { toGroupId: club.id })
  // A group of Sam's own, where their plans could go: the plan's menu offers it. Dana reads it.
  const home = await api.groups.create({ name: 'Home gym' })
  await api.groups.addMember(home.id, { username: coachName, role: 'reader' })
  await api.groups.setSharing(club.id, { sharesTraining: true })
  await api.tokens.create({ name: 'Claude', expiresInDays: null })
  // A gym of their own (#34): dumbbells that go 2 kg at a time, a rack, a bar, a cable column.
  await api.equipment.save({
    items: [
      { slug: 'dumbbells', weights: { stepG: 2000, minG: 2000, maxG: 30_000 } },
      { slug: 'barbell', weights: { stepG: 2500, minG: 20_000, maxG: null } },
      { slug: 'rack', weights: null },
      { slug: 'flat_bench', weights: null },
      { slug: 'high_pulley', weights: { stepG: 5000, minG: 5000, maxG: 90_000 } },
      { slug: 'low_pulley', weights: { stepG: 5000, minG: 5000, maxG: 90_000 } },
    ],
  })
  // What is known about Sam (#41): their own words, and their coach's.
  await api.notes.create(undefined, { text: 'Hate walking lunges — split squats are fine.' })
  await coach.api.notes.create(sam.id, {
    text: 'Left shoulder pinches on overhead pressing. Landmine press instead until it settles.',
  })
  // Sam's bodyweight (#42): every few days over the block, drifting down, one taken by Dana.
  for (const [ago, kg] of [
    [52, 84.6],
    [38, 84.1],
    [24, 83.5],
    [10, 83.2],
    [3, 82.8],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one a day, in order.
    await api.weighIns.create(undefined, {
      day: calendarDayOf(new Date(Date.now() - ago * 86_400_000)),
      weightG: kgToG(kg),
    })
  }
  await coach.api.weighIns.create(sam.id, { day: calendarDayOf(new Date()), weightG: kgToG(82.6) })
  await api.auth.updateMe({ birthYear: 1994 })

  return {
    username,
    password: `${username}-password`,
    planId: plan.id,
    squatId: at('Barbell Back Squat'),
    customId: custom.id,
    clubId: club.id,
    homeId: home.id,
    coachPlanId: coachPlan.id,
    athleteId: sam.id,
    coach: { username: coachName, password: `${coachName}-password` },
    newcomer: { username: newcomerName, password: `${newcomerName}-password` },
  }
}

/** Today's Lower A, two warm-ups and a working set in — the last one a minute ago, so rest runs. */
async function startToday(page: Page, world: World): Promise<string> {
  const api = await page.client()
  const plan = await api.workouts.get(world.planId)
  const day = plan.days[0]
  const squat = day?.entries[0]
  if (day === undefined || squat === undefined) throw new Error('The plan has no Lower A')
  const session = await api.sessions.start({ workoutId: plan.id, dayId: day.id })
  for (const set of squat.sets.slice(0, 3)) {
    await api.sessions.logSet(session.id, {
      exerciseId: squat.exerciseId,
      entryId: squat.id,
      weightG: (set.target.weightG ?? 0) + (set.isWarmup ? 0 : 7500),
      reps: set.target.reps,
      reserve: set.isWarmup ? null : 2,
      durationS: null,
      distanceMm: null,
      isWarmup: set.isWarmup,
    })
  }
  const db = new SQL(TEST_DATABASE_URL)
  await db`update workout_sessions set started_at = now() - interval '12 minutes' where id = ${session.id}`
  // Each set two and a half minutes after the one before, the last a minute ago: rest is running.
  await db`update set_logs l set logged_at = now() - make_interval(secs => 60 + (o.last - o.rn) * 150)
    from (select id, row_number() over (order by logged_at, set_index) as rn,
            count(*) over () as last from set_logs where session_id = ${session.id}) o
    where l.id = o.id`
  await db.close()
  return session.id
}

/** A day of the plan begun, nothing logged yet. */
async function startDay(page: Page, world: World, at: number): Promise<string> {
  const api = await page.client()
  const day = (await api.workouts.get(world.planId)).days[at]
  if (day === undefined) throw new Error(`The plan has no day ${String(at + 1)}`)
  return (await api.sessions.start({ workoutId: world.planId, dayId: day.id })).id
}

/** A session without a plan, a set of squats in. */
async function startAdHoc(page: Page, world: World): Promise<string> {
  const api = await page.client()
  const session = await api.sessions.start({ workoutId: null, dayId: null })
  await api.sessions.logSet(session.id, {
    exerciseId: world.squatId,
    entryId: null,
    weightG: kgToG(60),
    reps: 8,
    reserve: 3,
    durationS: null,
    distanceMm: null,
    isWarmup: false,
  })
  return session.id
}

/**
 * One more warm-up of today's squat, logged now: no rest follows a warm-up, so Undo sits beside Log
 * until the next set (#63).
 */
async function logWarmup(page: Page, world: World, sessionId: string): Promise<void> {
  const api = await page.client()
  const squat = (await api.workouts.get(world.planId)).days[0]?.entries[0]
  const warmup = squat?.sets.find((set) => set.isWarmup)
  if (squat === undefined || warmup === undefined) throw new Error('The squat has no warm-up')
  await api.sessions.logSet(sessionId, {
    exerciseId: squat.exerciseId,
    entryId: squat.id,
    weightG: warmup.target.weightG,
    reps: warmup.target.reps,
    reserve: null,
    durationS: null,
    distanceMm: null,
    isWarmup: true,
  })
}

// ---------------------------------------------------------------------------------------------
// Photographing
// ---------------------------------------------------------------------------------------------

const shots: { state: string; layout: string; frames: string[] }[] = []

/**
 * Every scroller on screen, as a script: each element that scrolls up and down, and is the one seen
 * at its own middle — not a screen a stack keeps mounted behind the one shown. On web a screen's
 * ScrollView, not the window; on a desktop screen of two columns, one each (#50).
 */
const SCROLLERS = `[...document.querySelectorAll('*')].filter((e) => { if (e.scrollHeight <= e.clientHeight + 4 || !getComputedStyle(e).overflowY.match(/auto|scroll/)) return false; const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) })`

/**
 * The state as it stands, top to bottom: a frame per viewport of its scrollers, all scrolled
 * together — two columns side by side read as they are laid out, each a viewport further down in
 * the next frame, a shorter one stopping at its end — as many as the tallest needs.
 */
async function photograph(page: Page, layout: string, state: string): Promise<void> {
  if (only !== undefined && !state.includes(only)) return
  // Settled: no spinner shown, and a beat for images and fonts.
  await page.until(
    async () =>
      await page.evaluate(
        `[...document.querySelectorAll('[data-testid$="-loading"]')].some((e) => e.offsetParent != null)`,
      ),
    (loading) => loading === false,
    10_000,
  )
  await Bun.sleep(400)
  // Each scroller's frames: one per viewport of it, less a strip kept from the frame before.
  const needed = await page.evaluate(
    `Math.max(1, ...${SCROLLERS}.map((s) => Math.ceil((s.scrollHeight - 40) / Math.max(s.clientHeight - 120, 1))))`,
  )
  const count = Math.min(MAX_FRAMES, typeof needed === 'number' ? needed : 1)
  // Marked now, and found by the mark after: a scroller scrolled no longer passes the middle test
  // the same way once a sheet or a sticky part is over its middle.
  await page.evaluate(`${SCROLLERS}.forEach((s) => s.setAttribute('data-gallery-scroller', ''))`)
  const marked = `[...document.querySelectorAll('[data-gallery-scroller]')]`
  const frames: string[] = []
  for (let i = 0; i < count; i += 1) {
    await page.evaluate(`${marked}.forEach((s) => { s.scrollTop = ${i} * (s.clientHeight - 120) })`)
    await Bun.sleep(150)
    const name = `${layout}/${state}${count > 1 ? `-${i + 1}` : ''}`
    await page.screenshot(`${outName}/${name}`)
    frames.push(`${name}.png`)
  }
  await page.evaluate(
    `${marked}.forEach((s) => { s.scrollTop = 0; s.removeAttribute('data-gallery-scroller') })`,
  )
  shots.push({ state, layout, frames })
  console.log(`  ${layout} ${state}: ${frames.length} frame${frames.length === 1 ? '' : 's'}`)
}

async function show(page: Page, path: string, screen: string): Promise<void> {
  await page.goto(path)
  await page.waitFor(screen, 15_000)
}

async function signIn(page: Page, world: Credentials): Promise<void> {
  await page.goto('/login')
  await page.waitFor('login-username')
  await page.fill('login-username', world.username)
  await page.fill('login-password', world.password)
  await page.click('[data-testid="login-submit"]')
  await page.waitFor('today-screen', 15_000)
}

async function walk(page: Page, layout: string, world: World): Promise<void> {
  const snap = async (state: string) => await photograph(page, layout, state)

  await signIn(page, world)
  await snap('01-today-between-sessions')

  const sessionId = await startToday(page, world)
  await show(page, '/today', 'today-screen')
  await snap('02-today-session-in-progress')

  await show(page, `/today/session/${sessionId}`, 'session-screen')
  await snap('03-session-live')
  await page.click('[data-testid="session-header-menu"]')
  await page.waitFor('session-menu')
  await snap('03b-session-menu')
  await page.click('[data-testid="session-menu-close"]')
  await page.click('[data-testid="log-entry-0-how-to"]')
  await page.waitFor('how-to')
  await snap('03c-session-how-to')
  await page.click('[data-testid="how-to-close"]')
  // A set fixed right below its row in the list (#63), apart from the rest running in Log's place.
  await page.evaluate(`${FIRST_SET}.click()`)
  await page.waitFor('fix-set')
  await snap('03d-session-fix-set')
  await page.evaluate(`${FIRST_SET}.click()`)

  await show(page, '/workouts', 'workouts-screen')
  await snap('04-workouts')
  await page.click('[data-testid="workout-scope"]')
  await page.waitFor('workout-scope-sheet')
  await snap('04b-workouts-scope')
  await page.click('[data-testid="workout-scope-all"]')
  await page.until(
    async () => await page.shown('workout-scope-sheet'),
    (open) => !open,
  )
  await show(page, `/workouts/${world.planId}`, 'workout-detail-screen')
  await snap('05-workout-outline')
  // An entry's settings: a sheet on a phone, the panel beside the outline on a desktop (#26).
  await page.click('[data-testid="plan-line-0-0"]')
  await page.waitFor('plan-entry-0-0')
  await snap('06-workout-entry')
  // A double ramping its reps in reserve by set, then Change open on it (ADR-0026).
  // Gone before the next tap: closing hands focus back to the row that opened it, which scrolls.
  const closeEntry = async () => {
    if (!(await page.shown('entry-sheet'))) return
    await page.click('[data-testid="entry-sheet-close"]')
    await page.until(
      async () => await page.shown('entry-sheet'),
      (open) => !open,
    )
  }
  const entry = async (line: string, state: string) => {
    await closeEntry()
    await page.click(`[data-testid="plan-line-${line}"]`)
    await page.waitFor(`plan-entry-${line}`)
    await snap(state)
  }
  await entry('0-1', '06b-workout-entry-double')
  await page.click('[data-testid="plan-entry-0-1-change"]')
  await page.waitFor('plan-entry-0-1-change-save')
  await snap('06c-workout-entry-change')
  await page.click('[data-testid="plan-entry-0-1-change-cancel"]')
  // Manual: a top set and its back-offs, a line each.
  await entry('1-0', '06d-workout-entry-manual')
  await closeEntry()
  await page.click('[data-testid="add-entry-0"]')
  await page.waitFor('exercise-picker')
  await snap('07-workout-edit-picker')
  // Searched, and one picked: its row counts its place, Add how many.
  await page.fill('picker-search', 'curl')
  // The library's rows are there before the search answers: wait for a curl among them.
  const curl = await page.until(
    async () =>
      String(
        await page.evaluate(
          `[...document.querySelectorAll('[data-testid^="picker-row-"][data-testid$="-name"]')].find((e) => e.innerText.includes('Curl'))?.dataset.testid.slice(0, -'-name'.length) ?? ''`,
        ),
      ),
    (row) => row !== '',
  )
  await page.click(`[data-testid="${curl}"]`)
  await snap('07b-add-to-day-search')
  await page.click('[data-testid="exercise-picker-back"]')
  await page.waitFor('plan-line-0-0')
  await page.click('[data-testid="workout-menu-open"]')
  await page.waitFor('workout-menu')
  await snap('07c-workout-menu')
  await page.click('[data-testid="workout-menu-close"]')
  // The coach's plan, which Sam reads: their own next session is still theirs to change.
  await show(page, `/workouts/${world.coachPlanId}`, 'workout-detail-screen')
  await page.waitFor('plan-line-0-0')
  await snap('07d-workout-shared')
  await entry('0-0', '07e-workout-entry-read')
  await closeEntry()
  // A plan just made: its name, and no day yet.
  const fresh = await (await page.client()).workouts.create({ name: 'Summer block', notes: null })
  await show(page, `/workouts/${fresh.id}`, 'workout-detail-screen')
  await snap('07f-workout-new')

  await show(page, '/exercises', 'exercises-screen')
  await snap('08-exercises')
  // Each filter's own sheet (#52): a few choices in a list, thirty-four muscles in a grid.
  for (const [filter, name] of [
    ['exercise-scope', '08c-filter-groups'],
    ['exercise-muscle', '08d-filter-muscles'],
    ['exercise-showing', '08e-filter-equipment'],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one sheet open at a time.
    await page.click(`[data-testid="${filter}"]`)
    // oxlint-disable-next-line no-await-in-loop -- one sheet open at a time.
    await page.waitFor(`${filter}-sheet`)
    // oxlint-disable-next-line no-await-in-loop -- one sheet open at a time.
    await snap(name)
    // oxlint-disable-next-line no-await-in-loop -- one sheet open at a time.
    await page.click(`[data-testid="${filter}-sheet-close"]`)
    // oxlint-disable-next-line no-await-in-loop -- gone before the next is opened, or clicked past.
    await page.until(
      async () => await page.shown(`${filter}-sheet`),
      (shown) => !shown,
    )
  }
  // On a desktop, an exercise opens beside the list (#29).
  if (await page.shown('exercise-pane')) {
    // By name, "Tempo Goblet Squat" is on the library's second page (#52).
    await page.click('[data-testid="exercises-more"]')
    await page.waitFor(`exercise-row-${world.customId}`)
    await page.click(`[data-testid="exercise-row-${world.customId}"]`)
    await page.waitFor('exercise-detail-pane')
    await snap('08b-exercises-pane')
  }
  // Its own address opens the library with it open: in a sheet over the list on a phone, and the
  // pane beside the list on a desktop.
  const detail = (await page.shown('shell-tablet'))
    ? 'exercise-detail-pane'
    : 'exercise-detail-sheet'
  await show(page, `/exercises/${world.squatId}`, detail)
  await snap('09-exercise-detail-with-history')
  await show(page, `/exercises/${world.customId}`, detail)
  await snap('10-exercise-detail-own-with-video')
  await show(page, `/exercises/${world.customId}/edit`, 'exercise-edit-screen')
  await snap('11-exercise-edit')
  await show(page, '/exercises/new', 'exercise-new-screen')
  await snap('12-exercise-new')

  await show(page, '/progress', 'progress-consistency')
  await snap('12b-progress')
  await show(page, '/settings', 'settings-screen')
  await snap('13-settings')
  await show(page, '/settings/equipment', 'equipment-save')
  await snap('13b-settings-equipment')
  await show(page, '/settings/groups', 'groups-screen')
  await snap('14-groups')
  await show(page, `/settings/groups/${world.clubId}`, 'group-detail-screen')
  await snap('15-group-detail')
  await show(page, `/settings/groups/${world.homeId}`, 'add-member')
  await snap('15b-group-yours')
  await show(page, '/settings/tokens', 'tokens-screen')
  await snap('16-tokens')
  await show(page, '/settings/connect', 'connect-screen')
  await snap('17-connect')
  await show(page, '/settings/data', 'data-screen')
  await snap('17c-your-data')
  // On an iPhone's home screen, a file made waits for the tap that saves it.
  await show(page, '/today', 'today-screen')
  await settings(page).openData({ onAHomeScreen: true })
  await settings(page).tapExport('training-log')
  await settings(page).exportSays('training-log', 'Save the file')
  await snap('17d-your-data-ready')
  // Someone else's backup, seen for what it would add and put away.
  await show(page, '/settings/import', 'import-screen')
  await snap('17e-import')
  await settings(page).chooseBackup(await Bun.file(BACKUP).text())
  await snap('17f-import-preview')

  // A warm-up just logged has no rest after it: Undo beside Log, until the next set (#63).
  await logWarmup(page, world, sessionId)
  await show(page, `/today/session/${sessionId}`, 'session-screen')
  await page.waitFor('rest-control-undo')
  await snap('17b-session-undo-beside-log')

  // Last, as it ends the session every screen above showed in progress.
  await show(page, `/today/session/${sessionId}`, 'session-screen')
  await page.click('[data-testid="session-header-menu"]')
  await page.click('[data-testid="finish-session"]')
  await page.click('[data-testid="finish-session-confirm"]')
  await page.waitFor('session-finished')
  await snap('18-session-finished')
  // A past mistake fixed (#31): a set tapped on the summary opens below itself (#63).
  await page.evaluate(`${FIRST_SET}.click()`)
  await page.waitFor('fix-set')
  await snap('18b-session-fix-set')
  await page.evaluate(`${FIRST_SET}.click()`)

  // Upper A: a superset in the day, and the pull-up's logger, assistance asked (#42).
  const upper = await startDay(page, world, 1)
  await show(page, `/today/session/${upper}`, 'session-screen')
  await page.click('[data-testid="up-next-3"]')
  await page.waitFor('log-entry-3')
  await snap('18c-session-superset-and-bodyweight')
  await (await page.client()).sessions.remove(upper)
  // A session without a plan: what was picked, logged as it goes.
  const adHoc = await startAdHoc(page, world)
  await show(page, `/today/session/${adHoc}`, 'session-screen')
  await page.waitFor(`adhoc-${world.squatId}`)
  await snap('18d-session-without-a-plan')
  await (await page.client()).sessions.remove(adHoc)

  // Sam back at it, and their coach reading along (#30).
  await startToday(page, world)
  await (await page.client()).auth.logout()
  await signIn(page, world.coach)
  await show(page, '/athletes', 'athletes-screen')
  await snap('19-athletes')
  // Its own address opens a screen on a phone, and the pane beside the athletes on a desktop.
  const athlete = (await page.shown('shell-tablet')) ? 'athlete-pane' : 'athlete-screen'
  await show(page, `/athletes/${world.athleteId}`, athlete)
  await page.waitFor('athlete-training-now', 15_000)
  await snap('20-athlete')
  // The session they are in, as their coach reads it while they train: the sets so far.
  await page.click('[data-testid="athlete-training-now"]')
  await page.waitFor('athlete-session-screen', 15_000)
  await snap('20b-athlete-training-now')
  await show(page, `/athletes/${world.athleteId}/sessions/${sessionId}`, 'athlete-session-screen')
  await snap('21-athlete-session')
  await show(
    page,
    `/athletes/${world.athleteId}/exercises/${world.squatId}`,
    'athlete-exercise-screen',
  )
  await page.waitFor('exercise-trend', 15_000)
  await snap('22-athlete-exercise')

  // Someone just signed up: no plan yet, and the way to make one.
  await (await page.client()).auth.logout()
  await signIn(page, world.newcomer)
  await show(page, '/workouts', 'workouts-screen')
  await snap('04c-workouts-empty')
}

/** The frames of `--before` that exist, by their name: the same state drawn before. */
async function framesBefore(): Promise<ReadonlySet<string>> {
  if (before === undefined) return new Set()
  const names = shots.flatMap((s) => s.frames)
  const found = await Promise.all(
    names.map(async (f) => ((await Bun.file(join(ARTIFACTS, before, f)).exists()) ? f : null)),
  )
  return new Set(found.filter((f) => f !== null))
}

function index(old: ReadonlySet<string>): string {
  const states = [...new Set(shots.map((s) => s.state))].toSorted()
  const images = (frames: readonly string[], from = '') =>
    frames.map((f) => `<img src="${from}${f}" loading="lazy">`).join('')
  const column = (state: string, layout: string) => {
    const frames = shots.find((s) => s.state === state && s.layout === layout)?.frames ?? []
    const was = frames.filter((f) => old.has(f))
    const now = `<div class="col ${layout}">${images(frames)}</div>`
    return before === undefined
      ? now
      : `<div class="col ${layout} before">${images(was, `../${before}/`)}</div>${now}`
  }
  return `<!doctype html><meta charset="utf-8"><title>cedo gallery</title>
<style>body{background:#111;color:#ddd;font:14px system-ui;margin:24px}h2{margin:40px 0 8px}
.row{display:flex;gap:24px;align-items:flex-start}.col{display:flex;flex-direction:column;gap:8px}
.mobile img{width:280px}.desktop img{width:820px}img{border:1px solid #333}
.before{opacity:.85}.before img{border-color:#664}.row{flex-wrap:wrap}</style>
<h1>cedo — every screen, mobile and desktop${before === undefined ? '' : `, beside ${before}`}</h1>
${states
  .map(
    (state) =>
      `<h2>${state}</h2><div class="row">${column(state, 'mobile')}${column(state, 'desktop')}</div>`,
  )
  .join('\n')}`
}

// ---------------------------------------------------------------------------------------------

if (only === undefined) await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })
await sharedApi()
let failed = false
for (const [name, layout] of layouts) {
  console.log(`${name} (${layout})`)
  try {
    await withApp(
      // Not named for a frame: the harness saves the page it ends on under this name, which was
      // /kit's, over the login screen's own photograph.
      `${outName}/${name}/front-door`,
      async (page) => {
        await page.goto('/login')
        await page.waitFor('login-screen')
        await photograph(page, name, '00-login')
        await page.goto('/register')
        await page.waitFor('register-screen')
        await photograph(page, name, '00b-register')
        // The kit's parts, read against docs/design/mocks/design-kit.html.
        await page.goto('/kit')
        await page.waitFor('kit-screen')
        await photograph(page, name, '00-kit')
      },
      { layout },
    )
    const world = await seed()
    await withApp(`${outName}/${name}/last`, async (page) => await walk(page, name, world), {
      layout,
    })
  } catch (error) {
    failed = true
    console.error(error instanceof Error ? error.message : String(error))
  }
}
await Bun.write(join(OUT, 'index.html'), index(await framesBefore()))
console.log(`\n${shots.length} states → ${join('.artifacts', outName, 'index.html')}`)
await stopSharedApi()
process.exit(failed ? 1 : 0)
