import { afterAll, beforeAll, expect, test } from 'bun:test'
import { z } from 'zod'
import {
  Backup,
  ExerciseCreate,
  LogSetInput,
  McpClientConfig,
  type TrackingMode,
  WorkoutPlanInput,
  ageLine,
  ageThisYear,
  formatCalendarDay,
  kgToG,
  msToS,
  planInputFrom,
} from '@cedo/contract'
import {
  E2E_STARTUP_TIMEOUT_MS,
  E2E_TIMEOUT_MS,
  type Page,
  makeCurator,
  sharedApi,
  signUp,
  stopSharedApi,
  withApp,
} from './harness.ts'
import { screens, unique } from './screens/index.ts'

/**
 * The core loop, end to end: build an exercise, put it in a plan, run the plan, log a set.
 *
 * As with the route sweep, `withApp` fails on ANY console error and always writes a screenshot, so
 * these assert only the few things a passing render cannot imply. See docs/10-testing.md.
 *
 * A journey drives the app only through its screens (`e2e/screens/`): it says what a person does
 * and asserts what they see, and never names a test id. `journeys.test.ts` holds it to that.
 */

beforeAll(async () => {
  await sharedApi()
}, E2E_STARTUP_TIMEOUT_MS)

afterAll(async () => {
  await stopSharedApi()
})

/** Within 3 seconds: far inside the 30-second `staleTime`, so a refetch the app never made cannot
 * pass by waiting the cache out. */
const BEFORE_STALE_MS = 3000

test(
  'creating an exercise puts it in the library',
  async () => {
    await withApp('create-exercise', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('mk'))

      const form = await app.library.newExercise()
      await form.name('Cable Face Pull')
      // The contract requires loads summing to 100; the form shows the running total.
      await form.load('deltoid_posterior', '100')
      expect(await form.total()).toBe('100%')
      // What it needs (#33): nothing said is undescribed, "nothing" a claim of its own, and an
      // item chosen ends it.
      expect(await form.equipmentSummary()).toContain('Not described yet')
      await form.equipment('nothing')
      expect(await form.equipmentSummary()).toBe('Needs no equipment.')
      await form.equipment('high_pulley')
      expect(await form.equipmentSummary()).toBe('Needs all of what is chosen.')
      await form.save()

      await app.library.scope('mine')
      await page.until(app.library.shownText, (text) => text.includes('Cable Face Pull'))
      const detail = await app.library.find('Cable Face Pull')
      expect(await detail.equipment()).toBe('High pulley')

      // The last item dropped is undescribed again, not "needs nothing".
      const edit = await detail.edit()
      await edit.equipment('high_pulley')
      await edit.save()
      expect(await app.exercise.equipment()).toBe('Not described')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Finding exercises (#27): the picker leads with what was logged lately, marks what the day already
 * has, and adds several at once.
 */
test(
  'the picker leads with what was logged lately, marks the day, and adds several at once',
  async () => {
    await withApp('picker-many', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('pick'))
      await app.planEditor.create('Bench')
      await app.planEditor.saveAndStart()
      await app.session.entry(0).log()
      await app.session.finish()
      // The workouts tab kept its stack: back to the workout's page, as it was left.
      await app.nav.tab('workouts')
      await app.workouts.shown()
      await app.planEditor.addTo(0)
      expect((await app.picker.recent())[0]).toContain('Bench')
      expect(await app.picker.row('Bench Press')).toContain('In this day')
      await app.picker.pickAll(['Back Squat', 'Romanian'])
      await page.until(
        async () => await app.planEditor.entries(0),
        (n) => n === 3,
      )
      await app.planEditor.saved()
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Progress (#28): the training review an AI reads, on the athlete's own tab — an exercise logged
 * at the same top set session after session said to have stalled.
 */
test(
  'Progress says how often you train, and what has stalled',
  async () => {
    await withApp('progress', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('prog'))
      const mine = await page.client()
      const [row] = (await mine.exercises.list({ q: 'Barbell Row', limit: 1 })).items
      if (row === undefined) throw new Error('The library has no row')
      for (let i = 0; i < 3; i += 1) {
        // oxlint-disable-next-line no-await-in-loop -- one session at a time.
        const session = await mine.sessions.start({ workoutId: null, dayId: null })
        // oxlint-disable-next-line no-await-in-loop -- in order.
        await mine.sessions.logSet(
          session.id,
          LogSetInput.parse({ exerciseId: row.id, weightG: kgToG(80), reps: 5 }),
        )
        // oxlint-disable-next-line no-await-in-loop -- finished before the next can start.
        await mine.sessions.update(session.id, { endedAt: new Date().toISOString() })
      }

      await page.goto('/progress')
      await app.progress.shown()
      // Three sessions over the default eight weeks.
      expect(await app.progress.perWeek()).toBe('0.4')
      const attention = await app.progress.attention()
      expect(attention).toContain('Stalled')
      expect(attention).toContain('3 sessions at 5 × 80 kg')
      await app.progress.period('4')
      await page.until(
        async () => await app.progress.perWeek(),
        (said) => said === '0.8',
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The coach's view (#30), set up over HTTP: the page's user coaches an athlete who shares their
 * training with the squad — three finished sessions of rows at 80 kg, and one in progress.
 */
async function coachingSetUp(page: Page, coachName: string) {
  const athlete = await signUp(`${coachName}a`, 'Robin Vale')
  const mine = await page.client()
  const squad = await mine.groups.create({ name: 'Squad' })
  await mine.groups.addMember(squad.id, { username: athlete.user.username, role: 'reader' })
  await athlete.api.groups.setSharing(squad.id, { sharesTraining: true })
  const [row] = (await athlete.api.exercises.list({ q: 'Barbell Row', limit: 1 })).items
  if (row === undefined) throw new Error('The library has no row')
  const log = async (sessionId: string, exerciseId: string) =>
    await athlete.api.sessions.logSet(
      sessionId,
      LogSetInput.parse({ exerciseId, weightG: kgToG(80), reps: 5 }),
    )
  for (let i = 0; i < 3; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one session at a time.
    const session = await athlete.api.sessions.start({ workoutId: null, dayId: null })
    // oxlint-disable-next-line no-await-in-loop -- in order.
    await log(session.id, row.id)
    // oxlint-disable-next-line no-await-in-loop -- finished before the next can start.
    await athlete.api.sessions.update(session.id, { endedAt: new Date().toISOString() })
  }
  // In progress: a row, and a lift of their own the coach cannot see.
  const now = await athlete.api.sessions.start({ workoutId: null, dayId: null })
  await log(now.id, row.id)
  const own = await athlete.api.exercises.create(
    ExerciseCreate.parse({
      name: 'Robin Own Lift',
      muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
    }),
  )
  await log(now.id, own.id)
  return { athlete, squadId: squad.id, rowId: row.id, nowId: now.id }
}

/**
 * What you have to train with (#34): undescribed until said; ticked by group, a weighted item's
 * weights from where they usually start, a second pulley from the first's, a shortcut ticking
 * several — and read back as saved.
 */
test(
  'you say what you train with, and how your dumbbells go',
  async () => {
    await withApp('equipment', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('kit'))
      expect(await app.equipment.said()).toEqual(['Not described yet'])

      await app.equipment.open()
      await app.equipment.have('dumbbells')
      expect(await app.equipment.weights('dumbbells')).toEqual(['2.5', '2.5', ''])
      await app.equipment.type('dumbbells', 'minG', '2')
      await app.equipment.type('dumbbells', 'stepG', '2')
      await app.equipment.type('dumbbells', 'maxG', '30')

      await app.equipment.have('high_pulley')
      await app.equipment.type('high_pulley', 'stepG', '5')
      await app.equipment.have('low_pulley')
      expect(await app.equipment.weights('low_pulley')).toEqual(['2.5', '5', ''])
      await app.equipment.shortcut(1)
      // Half typed is not saved as not known, silently: the screen asks for the rest.
      await app.equipment.empty('high_pulley', 'stepG')
      expect(await app.equipment.saveRefused()).toBe(
        'High pulley: give a step and where it starts, or empty all three.',
      )
      await app.equipment.type('high_pulley', 'stepG', '5')
      await app.equipment.save()

      expect(await app.equipment.said()).toEqual(['5 items'])
      await app.equipment.open()
      expect(await app.equipment.ticked()).toEqual([
        'dumbbells',
        'flat_bench',
        'incline_bench',
        'high_pulley',
        'low_pulley',
      ])
      expect(await app.equipment.weights('dumbbells')).toEqual(['2', '2', '30'])
      const mine = await page.client()
      expect((await mine.equipment.get()).items[0]).toEqual({
        slug: 'dumbbells',
        weights: { stepG: 2000, minG: 2000, maxG: 30_000 },
      })
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Doable (#35): before you say what you train with, the library asks and offers everything; after,
 * only what you can do — everything a tap away, what you cannot do marked — and a plan keeps the
 * exercise you cannot do, marked, never removed.
 */
test(
  'the library offers what your equipment lets you do, and a plan marks what it does not',
  async () => {
    await withApp('doable', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('gym'))
      const mine = await page.client()
      const [squat] = (await mine.exercises.list({ q: 'Barbell Back Squat', limit: 1 })).items
      if (squat === undefined) throw new Error('The seeded library has no Back Squat')
      const plan = await mine.workouts.create({ name: 'Legs', notes: null })
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'A', entries: [{ exerciseId: squat.id, sets: [{ targetReps: 5 }] }] }],
        }),
      )

      expect(await app.library.prompted()).toBe(true)
      expect(await app.library.shownText()).toContain('Barbell Back Squat')

      await mine.equipment.save({ items: [{ slug: 'dumbbells', weights: null }] })
      expect(await app.library.prompted()).toBe(false)
      const doable = await app.library.shownText()
      expect(doable).toContain('Goblet Squat')
      expect(doable).not.toContain('Barbell Back Squat')
      expect(doable).not.toContain('Missing equipment')

      await app.library.showing('all')
      await page.until(app.library.shownText, (text) => text.includes('Barbell Back Squat'))
      expect(await app.library.shownText()).toContain('Missing equipment')

      await app.planEditor.open(plan.id)
      expect(await app.planEditor.entry(0, 0).text()).toContain('Missing equipment')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Weight steps (#36) — the problem #32 began with: dumbbells that go 2 kg at a time, and a plan of
 * 22.5 kg. The logger asks 22, says the plan's own weight it stands for, and − / + land on the
 * dumbbells there are, from a weight typed between two as well.
 */
test(
  'the logger asks what your dumbbells weigh, and − / + step as they do',
  async () => {
    await withApp('weight-steps', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('steps'))
      const mine = await page.client()
      await mine.equipment.save({
        items: [{ slug: 'dumbbells', weights: { stepG: 2000, minG: 2000, maxG: 30_000 } }],
      })
      const [goblet] = (await mine.exercises.list({ q: 'Goblet Squat', limit: 1 })).items
      if (goblet === undefined) throw new Error('The seeded library has no Goblet Squat')
      const plan = await mine.workouts.create({ name: 'Legs', notes: null })
      const set = { targetReps: 8, targetWeightG: 22_500 }
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'A', entries: [{ exerciseId: goblet.id, sets: [set, set, set] }] }],
        }),
      )

      await app.planEditor.open(plan.id)
      await app.workouts.startDay(0)
      const squat = app.session.entry(0)
      expect(await squat.target()).toBe('Prescribed 8 × 22 kg')
      expect(await squat.value('weight')).toBe('22')

      await squat.step('weight', 'more')
      expect(await squat.value('weight')).toBe('24')
      await squat.fill('weight', '21')
      await squat.step('weight', 'less')
      expect(await squat.value('weight')).toBe('20')
      await squat.fill('weight', '30')
      await squat.step('weight', 'more')
      expect(await squat.value('weight')).toBe('30')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A coach reads an athlete's training (#30): the tab offered only while someone shares with them,
 * the session they are in, their Progress, their history — and from a session, an exercise's. Read
 * again on coming back, never polled: a session finished meanwhile is no longer "Training now".
 */
test(
  "a coach reads an athlete's training, offered only while they share it",
  async () => {
    await withApp('coach-reads', async (page) => {
      const app = screens(page)
      const coachName = unique('coach')
      await app.auth.register(coachName)
      await app.nav.onToday()
      expect(await app.nav.offered()).not.toContain('athletes')
      const { athlete, squadId, rowId, nowId } = await coachingSetUp(page, coachName)

      await athlete.api.equipment.save({
        items: [{ slug: 'dumbbells', weights: { stepG: 2000, minG: 2000, maxG: 30_000 } }],
      })

      await page.goto('/today')
      await app.nav.onToday()
      // A coach's five tabs (#30).
      expect(await app.nav.offered()).toEqual([
        'today',
        'workouts',
        'exercises',
        'progress',
        'athletes',
      ])
      await app.nav.tab('athletes')
      await app.athletes.open(athlete.user.id)
      // What they train with, to plan for their gym (#34) — read, never changed here.
      expect(await app.athletes.equipment()).toEqual(['Dumbbells: from 2 kg to 30 kg, by 2 kg'])
      expect(await app.athletes.trainingNow()).toContain('Without a plan')
      // The review counts the session they are in, as their own Progress does.
      expect(await app.progress.attention()).toContain('4 sessions at 5 × 80 kg')
      expect(await page.until(app.today.rows, (rows) => rows.length === 3)).toHaveLength(3)

      // Their session in progress: the sets so far, read-only — their own lift unnamed, unlinked.
      await app.athletes.openTrainingNow()
      await app.session.logsShown()
      expect(await app.session.logsText()).toContain('Unavailable exercise')
      expect(await app.athletes.historyLinks()).toEqual([rowId])

      // They finish it while it is open: coming back reads them again.
      await athlete.api.sessions.update(nowId, {
        endedAt: new Date().toISOString(),
        notes: 'Felt heavy',
      })
      await app.athletes.back()
      await page.until(app.athletes.inTraining, (training) => !training)
      await page.until(app.today.rows, (rows) => rows.length === 4)

      await app.today.open(0)
      expect(await app.athletes.notes()).toBe('Felt heavy')
      await app.athletes.historyOf(rowId)
      expect(await app.exercise.historyText()).toContain('5 × 80 kg')

      // Taken back while the coach reads: back on their page, it is theirs no more, nor the tab.
      await athlete.api.groups.setSharing(squadId, { sharesTraining: false })
      await app.athletes.backFromExercise()
      await app.athletes.back()
      await app.athletes.gone()
      await page.until(
        async () => await app.nav.offered(),
        (offered) => !offered.includes('athletes'),
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Athlete notes (#41): what is known about someone, kept for planning their training. Written by
 * the athlete or their coach, read by both; only the author rewords one, and the athlete or the
 * author removes it. On your own Progress, and on an athlete's page.
 */
test(
  'an athlete and their coach keep notes for planning their training',
  async () => {
    await withApp('athlete-notes', async (page) => {
      const app = screens(page)
      const coachName = unique('coach')
      await app.auth.register(coachName)
      await app.nav.onToday()
      const { athlete } = await coachingSetUp(page, coachName)
      await athlete.api.notes.create(undefined, { text: 'I hate lunges' })

      // Theirs, on their page: read under their name, offered neither Edit nor Remove.
      await page.goto('/today')
      await app.nav.onToday()
      await app.nav.tab('athletes')
      await app.athletes.open(athlete.user.id)
      expect(
        await page.until(
          async () => await app.notes.read('athlete'),
          (n) => n.length === 1,
        ),
      ).toEqual([expect.stringMatching(/^Robin Vale \/ .+ \/ I hate lunges$/u)])
      expect(await app.notes.offers('athlete', 0)).toEqual({ edit: false, remove: false })

      // The coach's own, newest first: theirs to reword and remove.
      await app.notes.add('athlete', 'Left shoulder: no overhead pressing')
      const read = await page.until(
        async () => await app.notes.read('athlete'),
        (n) => n.length === 2,
      )
      expect(read[0]).toMatch(/^You \/ .+ \/ Left shoulder: no overhead pressing$/u)
      expect(await app.notes.offers('athlete', 0)).toEqual({ edit: true, remove: true })
      await app.notes.reword('athlete', 0, 'Left shoulder: no overhead pressing until December')
      expect(
        (
          await page.until(
            async () => await app.notes.read('athlete'),
            (n) => n[0]?.includes('edited') === true,
          )
        )[0],
      ).toContain('until December')

      // The athlete reads it under the coach's name, and may remove it but not reword it.
      const [theirs] = await athlete.api.notes.list()
      expect(theirs).toMatchObject({
        text: 'Left shoulder: no overhead pressing until December',
        canEdit: false,
        canDelete: true,
      })

      // Your own, on Progress: written, then removed when no longer true.
      await app.nav.tab('progress')
      await app.progress.shown()
      expect(
        await page.until(
          async () => await app.notes.none('progress'),
          (none) => none,
        ),
      ).toBe(true)
      await app.notes.add('progress', 'Away 10–17 November')
      expect(
        await page.until(
          async () => await app.notes.read('progress'),
          (n) => n.length === 1,
        ),
      ).toEqual([expect.stringMatching(/^You \/ .+ \/ Away 10–17 November$/u)])
      await app.notes.remove('progress', 0)
      expect(
        await page.until(
          async () => await app.notes.none('progress'),
          (none) => none,
        ),
      ).toBe(true)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Bodyweight (#42): an athlete's, read and taken by their coach on their page beside the review —
 * its change measured over the same weeks — and the coach's own on Progress; and the year someone
 * was born, said in Settings.
 */
test(
  'an athlete and their coach keep a bodyweight, and the year they were born',
  async () => {
    await withApp('bodyweight', async (page) => {
      const app = screens(page)
      const coachName = unique('weigh')
      await app.auth.register(coachName)
      await app.nav.onToday()
      const { athlete } = await coachingSetUp(page, coachName)
      // The device's days, as the app dates a weigh-in — not this process's, which runs in UTC.
      const today = await page.calendarDay()
      const yesterday = await page.calendarDay(1)
      await athlete.api.weighIns.create(undefined, { day: yesterday, weightG: 83_000 })
      await athlete.api.auth.updateMe({ birthYear: 1990 })

      // Theirs, on their page: under their name, and not the coach's to remove.
      await page.goto('/today')
      await app.nav.onToday()
      await app.nav.tab('athletes')
      await app.athletes.open(athlete.user.id)
      expect(
        await page.until(
          async () => await app.bodyweight.read('athlete'),
          (lines) => lines.includes('83 kg'),
        ),
      ).toEqual(['83 kg', formatCalendarDay(yesterday), formatCalendarDay(yesterday), '83 kg'])
      expect(await app.bodyweight.removable('athlete', 0)).toBe(false)
      // Their age, as the review says it — never the year they were born.
      const age = ageLine(ageThisYear(1990, new Date()))
      expect(
        await page.until(
          async () => await app.athletes.about(),
          (about) => about.at(-1) === age,
        ),
      ).toEqual([`@${athlete.user.username}`, 'through Squad', age])

      // Today's, taken by the coach: the latest, its change since yesterday, and the coach's own.
      await app.bodyweight.take('athlete', '82.4')
      expect(
        await page.until(
          async () => await app.bodyweight.read('athlete'),
          (lines) => lines[0] === '82.4 kg',
        ),
      ).toEqual([
        '82.4 kg',
        formatCalendarDay(today),
        `−0.6 kg since ${formatCalendarDay(yesterday)}`,
        formatCalendarDay(today),
        '82.4 kg',
        formatCalendarDay(yesterday),
        '83 kg',
      ])
      expect(await app.bodyweight.removable('athlete', 0)).toBe(true)
      await page.screenshot('bodyweight-athlete')
      const { weighIns: theirs } = await athlete.api.weighIns.list(undefined, { weeks: 8 })
      expect(theirs[0]).toMatchObject({ day: today, weightG: 82_400, canDelete: true })

      // Your own, on Progress: taken, then removed.
      await app.nav.tab('progress')
      await app.progress.shown()
      expect(
        await page.until(
          async () => await app.bodyweight.read('progress'),
          (lines) => lines.includes('No weigh-ins yet.'),
        ),
      ).toEqual(['No weigh-ins yet.'])
      await app.bodyweight.take('progress', '90')
      await page.until(
        async () => await app.bodyweight.read('progress'),
        (lines) => lines[0] === '90 kg',
      )
      await page.screenshot('bodyweight-progress')
      await app.bodyweight.remove('progress', 0)
      await page.until(
        async () => await app.bodyweight.read('progress'),
        (lines) => lines.includes('No weigh-ins yet.'),
      )

      // The coach's own year of birth, said in Settings and kept to their account.
      await app.bodyweight.sayBirthYear('1990')
    })
  },
  E2E_TIMEOUT_MS,
)

/** On a desktop the athlete opens beside the list, as an exercise does in the library (#29). */
test(
  'on a desktop an athlete opens beside the athletes',
  async () => {
    await withApp(
      'coach-desk',
      async (page) => {
        const app = screens(page)
        const coachName = unique('desk')
        await app.auth.register(coachName)
        const { athlete } = await coachingSetUp(page, coachName)
        await page.goto('/today')
        await app.nav.onToday()
        await app.nav.tab('athletes')
        await app.athletes.open(athlete.user.id)
        expect(await app.athletes.trainingNow()).toContain('Without a plan')
        expect(await app.athletes.listed(athlete.user.id)).toBe(true)
      },
      { layout: 'desktop' },
    )
  },
  E2E_TIMEOUT_MS,
)

/**
 * A desktop (#29): the sidebar names the product and who is signed in, and an exercise chosen from
 * the library opens beside it — the list stays.
 */
test(
  'on a desktop the sidebar says whose it is, and an exercise opens beside the list',
  async () => {
    await withApp(
      'desktop-panes',
      async (page) => {
        const app = screens(page)
        const username = unique('desk')
        await app.auth.register(username)
        expect(await app.desk.name()).toBe('cedo')
        expect(await app.desk.account()).toContain(`@${username}`)
        await app.library.choose('Barbell Back Squat')
        const pane = await app.desk.pane()
        expect(pane).toContain('Barbell Back Squat')
        expect(pane).toContain('Quads')
        expect(await app.library.listShown()).toBe(true)
        // Its address keeps it open: a reload, and the exercise's own link, land on the pane.
        await app.desk.reload()
        expect(await app.desk.pane()).toContain('Barbell Back Squat')
        await app.desk.openByItsAddress()
        expect(await app.desk.pane()).toContain('Barbell Back Squat')
        expect(await app.library.listShown()).toBe(true)
      },
      { layout: 'desktop' },
    )
  },
  E2E_TIMEOUT_MS,
)

/**
 * On a phone an exercise opens over the library in a sheet, put away with its × as an entry's
 * settings are over a plan — it was a screen of its own, with no way back in an installed app.
 */
test(
  'on a phone an exercise opens in a sheet over the library, and its × puts it away',
  async () => {
    await withApp('exercise-sheet', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('sheet'))
      const detail = await app.library.openFirst()
      await detail.close()
      expect(await detail.isOpen()).toBe(false)
      expect(await app.library.listShown()).toBe(true)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * On a desktop a pane stays beside what it was chosen from (#50): an entry on the last day of a
 * five-day plan opens its settings in view, not at the top of a page scrolled down past them, under
 * the plan's name — and the exercise last on the library's first page opens in view beside the
 * list, likewise.
 */
test(
  'on a desktop a pane opens in view beside an entry far down a plan, or an exercise far down the library',
  async () => {
    await withApp(
      'desktop-pane-in-view',
      async (page) => {
        const app = screens(page)
        await app.auth.register(unique('pane'))
        const mine = await page.client()
        const lifts = (await mine.exercises.list({ limit: 50 })).items
          .filter((exercise) => exercise.tracking === 'weight_reps')
          .slice(0, 6)
        const plan = await mine.workouts.create({ name: 'Five days', notes: null })
        await mine.workouts.replacePlan(
          plan.id,
          WorkoutPlanInput.parse({
            days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((name) => ({
              name,
              entries: lifts.map((lift) => ({
                exerciseId: lift.id,
                sets: [{ targetReps: 8, targetWeightG: 60_000 }],
              })),
            })),
          }),
        )

        await app.planEditor.open(plan.id)
        await app.planEditor.entry(4, lifts.length - 1).open()
        expect(await app.planEditor.paneInView()).toBe(true)
        // The plan's name and Back are its heading, pinned over both, as the library's title is.
        expect(await app.planEditor.nameInView()).toBe(true)

        const last = await app.library.chooseLast()
        expect(await app.desk.pane()).toContain(last)
        expect(await app.desk.paneInView()).toBe(true)
      },
      { layout: 'desktop' },
    )
  },
  E2E_TIMEOUT_MS,
)

/** A new exercise starts from its muscles (#27): chosen, their loads split evenly to total 100. */
test(
  "a new exercise's muscles start as an even split, valid as they stand",
  async () => {
    await withApp('even-split', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('even'))
      const form = await app.library.newExercise()
      await form.name('Split Squat')
      await form.choose('quadriceps')
      await form.choose('gluteus_maximus')
      expect([await form.loadOf('quadriceps'), await form.loadOf('gluteus_maximus')]).toEqual([
        '50',
        '50',
      ])
      await form.choose('adductors')
      expect(await form.loadOf('quadriceps')).toBe('34')
      expect(await form.total()).toBe('100%')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a muscle load that does not sum to 100 is refused, with the message from the contract',
  async () => {
    await withApp('exercise-validation', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('val'))

      const form = await app.library.newExercise()
      await form.name('Half A Movement')
      await form.load('biceps_brachii', '40')
      // The API, the MCP tools and this form all reject it with the same sentence.
      expect(await form.saveRefused()).toBeTruthy()
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a plan can be built, started, and a set logged against it',
  async () => {
    await withApp('log-a-set', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('log'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      await bench.fill('weight', '60')
      await bench.fill('reps', '8')
      await bench.log()

      // The prescribed value is REPLACED, not appended to: 8 reps, not 88. An exact line, because
      // a substring match cannot tell the two apart.
      expect(await app.session.loggedLines()).toContain('8 × 60 kg')

      await app.session.finish()
      await app.workouts.shown()
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a decimal weight typed key by key is logged exactly — with a point or a comma',
  async () => {
    await withApp('log-a-decimal', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('dec'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()
      const bench = app.session.entry(0)

      // `fill` would insert "62.5" in one event and never pass through the half-typed "62." that
      // used to collapse to 62 under the cursor, turning the next "5" into 625 kg.
      await bench.fill('weight', '6')
      await page.keys(['2', '.', '5'])
      await bench.log()

      // A comma is the decimal separator on an Italian, German or French keypad.
      await bench.fill('weight', '7')
      await page.keys(['0', ',', '5'])
      await bench.log()

      const lines = await app.session.loggedLines()
      expect(lines.some((l) => l.endsWith('× 62.5 kg'))).toBe(true)
      expect(lines.some((l) => l.endsWith('× 70.5 kg'))).toBe(true)
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  "a logged set shows in the exercise's history straight away, not 30 seconds later",
  async () => {
    await withApp('history-after-log', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('hist'))
      const exerciseId = await app.planEditor.create()
      await app.planEditor.save()

      // Seen once before logging, so the (empty) history is cached.
      await page.goto(`/exercises/${exerciseId}`)
      expect(await app.exercise.historyText()).toContain('Nothing logged yet')
      const { name } = await (await page.client()).exercises.get(exerciseId)
      // Put away: its sheet covers the dock, as any sheet does.
      await app.exercise.close()

      // Tabs, not `goto`: a navigation reloads the page and would empty the cache under test.
      await app.nav.tab('workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      await app.session.entry(0).fill('weight', '60')
      await app.session.entry(0).log()

      // Opened again within the 30-second `staleTime`: the history cached before the set existed
      // is shown unless the set's write invalidated it.
      await app.nav.tab('exercises')
      await app.library.find(name, exerciseId)
      const history = await page.until(
        async () => await app.exercise.historyText(),
        (text) => !text.includes('Nothing logged yet'),
        BEFORE_STALE_MS,
      )
      expect(history).not.toContain('Nothing logged yet')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Regression: a write invalidated only its own resource, so a plan — which carries each entry's
 * whole exercise — kept the old name for the 30-second `staleTime` after the exercise was renamed.
 * The same missing link left progression and an open session stale. See `READS` in the contract.
 */
test(
  'renaming an exercise shows in a plan already open, not 30 seconds later',
  async () => {
    await withApp('rename-in-plan', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('ren'))
      const before = unique('Cable Fly ')
      const after = unique('Pec Deck ')

      await app.library.create(before, 'pectoralis_major')
      // Saving goes back to where the form was opened from: Today, where registering lands.
      await app.nav.onToday()

      await app.planEditor.create(before)
      await app.planEditor.save()
      await app.workouts.openFirst()
      expect(await app.workouts.detailText()).toContain(before)

      // Tabs, not `goto`: a navigation reloads the page and would empty the cache under test.
      await app.nav.tab('exercises')
      const exercise = await app.library.find(before)
      const form = await exercise.edit()
      await form.name(after)
      await form.save()
      await exercise.shown()
      // Put away: its sheet covers the dock, as any sheet does.
      await exercise.close()

      // Back to the plan seen above, cached before the rename: the dock is on the top of each tab
      // only, so the plan was left by its Back, and is opened again from the list — from the cache.
      await app.nav.tab('workouts')
      await app.workouts.openFirst()
      const plan = await page.until(
        async () => await app.workouts.detailText(),
        (text) => text.includes(after),
        BEFORE_STALE_MS,
      )
      expect(plan).toContain(after)
      expect(plan).not.toContain(before)
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'losing access to a group plan does not hide your own session, or the way to finish it',
  async () => {
    const athlete = unique('ath')
    // No console error allowed: the screen reads the plan's reach from the session, and never
    // fetches the lost plan itself — a fetch that once failed into the wrong series.
    await withApp('session-after-losing-plan', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)

      // A coach shares a plan through a group with the athlete in it.
      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const [squat] = (await coach.api.exercises.list({ q: 'Back Squat', limit: 1 })).items
      if (squat === undefined) throw new Error('The seeded library has no Back Squat')
      const plan = await coach.api.workouts.create({ name: 'Coached', notes: null })
      await coach.api.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'Legs', entries: [{ exerciseId: squat.id, sets: [{ targetReps: 5 }] }] }],
        }),
      )
      await coach.api.workouts.transfer(plan.id, { toGroupId: squad.id })
      const { user: me } = await (await page.client()).auth.me()

      // The athlete trains from it.
      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      await app.session.entry(0).fill('weight', '100')
      await app.session.entry(0).log()

      // …and is then removed from the group — finished when this returns, so nothing to wait out.
      await coach.api.groups.removeMember(squad.id, me.id)

      await app.session.reopen()
      await app.session.logsShown()
      expect(await app.session.canFinish()).toBe(true)
      expect(await app.session.text()).toContain('unavailable')
      // The squat logged against the lost plan still counts: the session goes on as one without a
      // plan, not with "0 done" above "set 1" and a second "set 1" to come.
      const squats = app.session.adhoc(squat.id)
      expect(await squats.done()).toBe('1 done')
      await squats.fill('weight', '100')
      await squats.fill('reps', '5')
      await squats.log()
      await page.until(
        async () => await app.session.loggedRows(),
        (rows) => rows.some((row) => row.startsWith('Barbell Back Squat | Set 2 | ')),
      )
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'removing a set in the middle and logging again does not reuse its number',
  async () => {
    await withApp('undo-then-log', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('undo'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      const rows = async () => (await app.session.loggedIds()).length
      /** Logs a set, and waits until there are exactly `expected` rows. */
      const log = async (expected: number) => {
        await bench.fill('weight', '60')
        await bench.log()
        await page.until(rows, (n) => n === expected)
      }
      await log(1)
      await log(2)
      await log(3)

      // Remove set 2 — the second row, fixed in the list (#63) — then log once more.
      const second = (await app.session.loggedIds())[1]
      if (second === undefined) throw new Error('expected three logged rows')
      await app.fix.open(second)
      await app.fix.remove()
      await page.until(rows, (n) => n === 2)
      await log(3)

      // The server numbers a series without reusing a number: a count would have given the new
      // set 3 again, beside the existing set 3.
      const mine = await page.client()
      const stored = (await mine.sessions.get(await app.session.id())).logs
      expect(stored.map((l) => l.setIndex)).toEqual([0, 2, 3])
      // The screen counts the working sets as the athlete reads them (#24): 1, 2, 3, no gap.
      const sets = (await app.session.loggedRows()).flatMap(
        (row) => / \| (Set \d+) \| /u.exec(row)?.[1] ?? [],
      )
      expect(sets).toEqual(['Set 1', 'Set 2', 'Set 3'])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'the plan editor knows an exercise that is not in the first page of the library',
  async () => {
    await withApp('editor-beyond-first-page', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('lib'))

      // 45 seeded + 60 of these puts "Zz Hold" well past the first 100 by name, where the editor
      // used to look exercises up. Created as the page's own user.
      const mine = await page.client()
      const anExercise = (name: string, tracking: TrackingMode, muscle: string) =>
        ExerciseCreate.parse({ name, tracking, muscles: [{ muscle, loadPct: 100 }] })
      for (let i = 0; i < 60; i += 1) {
        // oxlint-disable-next-line no-await-in-loop -- one at a time: the API is shared by the run.
        await mine.exercises.create(
          anExercise(`Filler ${String(i).padStart(2, '0')}`, 'weight_reps', 'quadriceps'),
        )
      }
      await mine.exercises.create(anExercise('Zz Hold', 'duration', 'rectus_abdominis'))

      await app.planEditor.create('Zz Hold', 'Core')
      const entry = app.planEditor.entry(0, 0)
      expect(await entry.text()).toContain('Zz Hold')
      // A duration exercise, a new entry on Manual: its first line asks seconds, not weight and reps.
      expect(await entry.line(1).has('duration')).toBe(true)
      expect(await entry.line(1).has('weight')).toBe(false)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A number pad has no `:`, so a duration is typed as on a timer: the last two digits are seconds.
 * Key by key, never `fill` — the field rewrites its own text as it grows ("13" becomes "1:30"), and
 * only one keystroke at a time passes through that.
 */
test(
  'a duration is typed on a number pad, timer-style, and reads back as a clock',
  async () => {
    await withApp('clock-duration', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('clock'))
      await app.planEditor.create('Plank')
      // A new entry is Manual: each working set its own line.
      const plank = app.planEditor.entry(0, 0).line(1)

      // A new entry prescribes 30 seconds: shown as a clock, and typed over as one.
      expect(await plank.value('duration')).toBe('0:30')
      await plank.focus('duration')
      await page.keys(['1', '3', '0'])
      expect(await plank.value('duration')).toBe('1:30')
      // A real backspace takes the last digit back, regrouping what is left: 13 seconds.
      await page.keys(['Backspace'])
      expect(await plank.value('duration')).toBe('13')
      await page.keys(['0'])
      expect(await plank.value('duration')).toBe('1:30')

      await app.planEditor.saveAndStart()
      const logger = app.session.entry(0)
      expect(await logger.target()).toBe('Prescribed 1:30')

      await logger.focus('duration')
      await page.keys(['4', '5'])
      await logger.log()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('0:45'),
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * An athlete shares their training with a coach's group, and keeps it private again (#11). The
 * switch is theirs, the group says who reads it, and a personal group offers no switch at all.
 */
test(
  "an athlete shares their training with a group's editors, and takes it back",
  async () => {
    const athlete = unique('share')
    await withApp('share-training', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)
      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })

      await app.groups.open()
      await app.groups.openGroup('Squad')
      expect(await app.groups.readers()).toEqual([])
      await app.groups.shareTraining('shared')
      await page.until(app.groups.readers, (readers) => readers.includes(coach.user.username))

      const mine = await page.client()
      const shared = (await mine.groups.list()).find((g) => g.id === squad.id)
      expect(shared?.sharesTraining).toBe(true)

      await app.groups.shareTraining('private')
      await page.until(app.groups.readers, (readers) => readers.length === 0)
      expect((await mine.groups.list()).find((g) => g.id === squad.id)?.sharesTraining).toBe(false)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A row goes further at the same pace (#14). Distance is metric for everyone, so a person who reads
 * pounds is offered 500 m, not a pound-shaped step — and the rule is saved as the editor said it.
 */
test(
  'a row is planned to go further at the same pace, in metres even for someone who reads pounds',
  async () => {
    await withApp('distance-progression', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('row'))
      await app.settings.chooseUnit('lb')

      await app.planEditor.create('Rowing Machine', 'Row Day')
      const planned = app.planEditor.entry(0, 0)
      await planned.progression('linear_distance')
      expect(await planned.progressionSummary()).toBe(
        'Go 500 m further at the same pace when every working set covers its distance in its time.',
      )
      await app.planEditor.saveAndStart()

      const mine = await page.client()
      const [latest] = (await mine.sessions.list({ limit: 1 })).items
      const started = latest === undefined ? null : await mine.sessions.get(latest.id)
      if (started?.workoutId == null) throw new Error('The session did not start from the plan')
      const plan = await mine.workouts.get(started.workoutId)
      expect(plan.days[0]?.entries[0]?.progression).toEqual({
        kind: 'linear_distance',
        incrementMm: 500_000,
        afterSuccesses: 1,
      })
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A person who reads pounds types and reads pounds everywhere, while every weight is still stored in
 * grams — key by key, through a half-typed "132." as a thumb would. Chosen in Settings, then the app
 * is RELOADED (`planEditor.create` navigates): the choice lives on the account, so it comes back
 * from the server. Switched back WITHOUT a reload at the end: every weight on screen follows at once.
 */
test(
  'someone who reads pounds plans and logs in pounds, and it is stored in grams',
  async () => {
    await withApp('weight-in-pounds', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('lb'))
      await app.settings.chooseUnit('lb')

      await app.planEditor.create()
      const planned = app.planEditor.entry(0, 0)
      // A new rule adds 5 lb for someone who reads pounds — not the 5.51 that 2.5 kg would be.
      await planned.progression('linear')
      expect(await planned.progressionSummary()).toBe(
        'Add 5 lb when every working set makes its reps, leaving the reps in reserve it asks.',
      )
      // Under a rule, the plan's weight is every working set's.
      await planned.focus('weight')
      await page.keys(['1', '3', '2', '.', '5'])
      expect(await planned.value('weight')).toBe('132.5')

      await app.planEditor.saveAndStart()
      const bench = app.session.entry(0)
      expect(await bench.target()).toBe('Prescribed 8 × 132.5 lb')
      await bench.log()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × 132.5 lb'),
      )
      const mine = await page.client()
      const [latest] = (await mine.sessions.list({ limit: 1 })).items
      if (latest === undefined) throw new Error('The session was not listed')
      expect((await mine.sessions.get(latest.id)).logs.map((l) => l.weightG)).toEqual([60_101])

      // Back to kilograms with no reload: the open session, returned to, follows at once.
      await app.settings.chooseUnit('kg')
      await app.nav.tab('today')
      await app.session.returnTo()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × 60.1 kg'),
      )
      expect(await bench.target()).toBe('Prescribed 8 × 60.1 kg')
      expect(await bench.value('weight')).toBe('60.1')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'emptying a field and typing a new number does not keep a digit of the old one',
  async () => {
    await withApp('retype-a-field', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('retype'))
      await app.planEditor.create()

      // Sets cannot be fewer than one, and the editor used to snap an emptied field back to "1" —
      // so backspace then "4" made 14 sets.
      // A first tap selects the whole field; Backspace empties it, the second is a no-op.
      await app.planEditor.entry(0, 0).focus('sets')
      await page.keys(['Backspace', 'Backspace', '4'])
      await app.planEditor.save()
      await app.workouts.openFirst()

      // "4 sets, …", and not "14 sets, …" — hence the digit boundary.
      expect(await app.workouts.detailText()).toMatch(/(?:^|\D)4 sets, /u)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A workout is edited in place (#26, ADR-0022): each change is saved as it is made — there is no
 * Save — and an entry moved to another day keeps its history, its id going with it.
 */
test(
  'a plan is saved as each change is made, and an entry moved to another day keeps its id',
  async () => {
    await withApp('plan-in-place', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('place'))
      await app.planEditor.create()
      const entry = app.planEditor.entry(0, 0)
      await entry.focus('sets')
      await page.keys(['Backspace', '4'])
      await app.planEditor.saved()

      const mine = await page.client()
      const [listed] = (await mine.workouts.list({})).items
      if (listed === undefined) throw new Error('The plan was not listed')
      const first = await mine.workouts.get(listed.id)
      expect(first.days[0]?.entries[0]?.sets.filter((s) => !s.isWarmup)).toHaveLength(4)
      const entryId = first.days[0]?.entries[0]?.id

      await app.planEditor.addDay()
      await app.planEditor.saved()
      await entry.moveToDay(1)
      await app.planEditor.saved()
      const moved = await mine.workouts.get(listed.id)
      expect(moved.days.map((d) => d.entries.length)).toEqual([0, 1])
      expect(moved.days[1]?.entries[0]?.id).toBe(entryId)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A day is saved as it is added, and can be started once it is. Its Start used to appear only then,
 * halving Add exercise beside it: a tap on its way there landed between the two, or on Start.
 */
test(
  'Add exercise stays where it is as the day just added is saved',
  async () => {
    await withApp('day-saved-in-place', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('day'))
      const plan = await (await page.client()).workouts.create({ name: 'Push', notes: null })
      await app.planEditor.open(plan.id)

      let unsaved = ''
      await page.holdingNextAnswer(/\/workouts\/[^/]+\/plan$/u, async () => {
        await app.planEditor.addDay()
        unsaved = await app.planEditor.addExerciseAt(0)
        expect(await app.workouts.canStart(0)).toBe(false)
      })
      await page.until(
        async () => await app.workouts.canStart(0),
        (ready) => ready,
      )
      expect(await app.planEditor.addExerciseAt(0)).toBe(unsaved)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Two copies of one plan, open at once (ADR-0022): a change made from the older is refused, and the
 * page reads the plan again and says so — it does not quietly overwrite what was saved elsewhere.
 */
test(
  'a change to a plan saved elsewhere since is refused, and the plan read again',
  async () => {
    await withApp('plan-conflict', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('both'))
      await app.planEditor.create()
      await app.planEditor.saved()
      const mine = await page.client()
      const [listed] = (await mine.workouts.list({})).items
      if (listed === undefined) throw new Error('The plan was not listed')

      // Elsewhere — another device — the day is renamed and saved.
      const there = await mine.workouts.get(listed.id)
      const plan = planInputFrom(there)
      const [day] = plan.days
      if (day === undefined) throw new Error('The plan has no day')
      await mine.workouts.replacePlan(listed.id, {
        days: [{ ...day, name: 'Theirs' }],
        version: there.version,
      })

      // Here, from the copy opened before it: refused, and the plan as saved there shown instead.
      await app.planEditor.entry(0, 0).focus('sets')
      await page.keys(['Backspace', '2'])
      const said = await page.until(
        async () => await app.planEditor.said(),
        (shown) => shown !== null,
      )
      expect(said).toContain('Changed elsewhere')
      const after = await mine.workouts.get(listed.id)
      expect(after.days[0]?.name).toBe('Theirs')
      expect(after.days[0]?.entries[0]?.sets.filter((s) => !s.isWarmup)).toHaveLength(3)
      expect(await app.planEditor.dayName(0)).toBe('Theirs')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'the plan editor stops where the schema would, and never offers a plan it refuses',
  async () => {
    await withApp('plan-limits', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('lim'))
      await app.planEditor.create()
      const entry = app.planEditor.entry(0, 0)

      // 5 warm-ups, then 20 working sets: an entry may hold 20 sets IN TOTAL, so the working
      // sets get the 15 that are left. The editor used to accept 25 and the save refused them.
      // A numeric field selects its text on focus, so wherever the click lands, Backspace empties
      // it.
      await entry.focus('warmups')
      await page.keys(['Backspace', '5'])
      await entry.focus('sets')
      await page.keys(['Backspace', '2', '0'])
      await app.planEditor.focusDayName(0)
      expect(await entry.value('sets')).toBe('15')
      expect(await app.planEditor.canSave()).toBe(true)
      // Reading the field opened its settings again (#26): back to the day's name.
      await app.planEditor.focusDayName(0)

      // A day may not be nameless, and the page never offers a plan that says otherwise (#26): a
      // name emptied and left is put back. The field is a plain text input — the tap left the
      // caret wherever it landed, so go to the end and delete "Day 1" key by key.
      await page.press('End')
      await page.keys(['Backspace', 'Backspace', 'Backspace', 'Backspace', 'Backspace'])
      await app.planEditor.leaveField()
      expect(await app.planEditor.dayName(0)).toBe('Day 1')
      expect(await app.planEditor.issues()).toBeNull()

      // Renamed: kept as the field is left, not on every key.
      await app.planEditor.focusDayName(0)
      await page.press('End')
      await page.keys(['Backspace', 'Backspace', 'Backspace', 'Backspace', 'Backspace'])
      await page.keys(['L', 'e', 'g', 's'])
      await app.planEditor.leaveField()
      await app.planEditor.saved()
      const mine = await page.client()
      const [listed] = (await mine.workouts.list({})).items
      expect((await mine.workouts.get(listed?.id ?? '')).days[0]?.name).toBe('Legs')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'an access token is shown once, and appears in the list',
  async () => {
    await withApp('access-token', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('tok'))

      expect(await app.settings.createToken('claude')).toBeTruthy()
      expect(await app.settings.tokenListText()).toContain('claude')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'connecting an AI: the address and a token, ready to paste, and they reach the MCP server',
  async () => {
    await withApp('connect-ai', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('ai'))

      const shown = await app.settings.connectAi()
      // This page's origin, through the proxy — as Caddy serves it, never a build-time host.
      expect(shown.address).toBe(`${shown.origin}/api/mcp`)
      const server = McpClientConfig.parse(JSON.parse(shown.json ?? '')).mcpServers['cedo']
      if (server === undefined) throw new Error('No cedo server in the JSON shown')
      const { url, headers } = server
      expect(url).toBe(`${shown.origin}/api/mcp`)
      const token = /^Bearer (\S+)$/u.exec(headers['Authorization'] ?? '')?.[1]
      expect(token).toBeDefined()
      // Spelled out, not rebuilt with the contract's `aiClientConfigs`: what someone pastes is
      // checked against what it should say, not against the code that wrote it.
      expect(shown.claudeCode).toBe(
        `claude mcp add --transport http --scope user cedo ${url} --header "Authorization: Bearer ${token}"`,
      )

      // Pasted into a client: what it sends, from outside the page, reaches the tools.
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          ...headers,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      })
      expect(response.status).toBe(200)
      expect(await response.text()).toContain('training_review')
      await app.settings.openTokens()
      expect(await app.settings.tokenListText()).toContain('Your AI')
    })
  },
  E2E_TIMEOUT_MS,
)

/** A finished session of one set, on an exercise whose name a CSV has to quote. */
async function trainedOnce(page: Page): Promise<void> {
  const mine = await page.client()
  const lift = await mine.exercises.create(
    ExerciseCreate.parse({
      name: 'Squat, paused',
      muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
    }),
  )
  const { id } = await mine.sessions.start({ workoutId: null, dayId: null })
  await mine.sessions.logSet(
    id,
    LogSetInput.parse({ exerciseId: lift.id, weightG: kgToG(62.5), reps: 5 }),
  )
  await mine.sessions.update(id, { endedAt: new Date().toISOString() })
}

test(
  'your data leaves as a file: the training log and your own, for Excel or as CSV',
  async () => {
    await withApp('your-data', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('data'))
      await trainedOnce(page)
      const mine = await page.client()
      await mine.weighIns.create(undefined, { day: await page.calendarDay(), weightG: 82_400 })

      await app.settings.openData()
      // Excel first: nothing to choose for a spreadsheet that opens right.
      await app.settings.tapExport('training-log')
      const [workbook] = await app.settings.savedFiles(1)
      const today = await page.calendarDay()
      expect(workbook).toMatchObject({
        by: 'download',
        name: `cedo-training-log-${today}.xlsx`,
        start: '504b0304',
      })

      await app.settings.chooseExportFormat('training-log', 'csv')
      await app.settings.tapExport('training-log')
      const log = (await app.settings.savedFiles(2))[1]
      expect(log?.name).toBe(`cedo-training-log-${today}.csv`)
      const [header, set] = (log?.text ?? '').split('\r\n')
      expect(header).toContain('Weight (kg)')
      // The day as this device's clock has it, which only the app could have told the server.
      expect(set).toStartWith(today)
      expect(set).toContain('"Squat, paused",1,Working,62.5,5')

      await app.settings.chooseExportFormat('athlete-file', 'csv')
      await app.settings.tapExport('athlete-file')
      const about = (await app.settings.savedFiles(3))[2]
      expect(about?.text).toContain(`Weigh-in,${today},82.4,,You`)
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a backup leaves as one file: everything, or the workouts alone with nothing about you',
  async () => {
    await withApp('your-backup', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('data'))
      await trainedOnce(page)
      const mine = await page.client()
      await mine.weighIns.create(undefined, { day: await page.calendarDay(), weightG: 82_400 })

      await app.settings.openData()
      await app.settings.tapExport('backup')
      const [everything] = await app.settings.savedFiles(1)
      const today = await page.calendarDay()
      expect(everything).toMatchObject({ by: 'download', name: `cedo-backup-${today}.json` })
      const all = Backup.parse(JSON.parse(everything?.text ?? ''))
      expect(all.exercises.map((e) => e.name)).toEqual(['Squat, paused'])
      expect(all.person?.sessions[0]?.sets).toMatchObject([{ weightG: kgToG(62.5), reps: 5 }])
      expect(all.person?.weighIns).toMatchObject([{ day: today, weightG: 82_400 }])

      await app.settings.chooseBackupContents('workouts')
      await page.screenshot('your-data-workouts-only')
      await app.settings.tapExport('backup')
      const workouts = (await app.settings.savedFiles(2))[1]
      expect(workouts?.name).toBe(`cedo-workouts-${today}.json`)
      expect(Backup.parse(JSON.parse(workouts?.text ?? '')).person).toBeNull()
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a backup is brought into another account, once its person has seen what it adds',
  async () => {
    await withApp('your-import', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('from'))
      await trainedOnce(page)
      const theirs = await page.client()
      await theirs.workouts.create({ name: 'Autumn block', notes: null })
      await theirs.weighIns.create(undefined, { day: await page.calendarDay(), weightG: 82_400 })
      await theirs.auth.updateMe({ weightUnit: 'lb' })
      await app.settings.openData()
      await app.settings.tapExport('backup')
      const [file] = await app.settings.savedFiles(1)
      const backup = file?.text ?? ''
      await app.settings.signOut()

      await app.auth.register(unique('to'))
      await app.settings.openData()
      await app.settings.openImport()
      expect(await app.settings.chooseBackup('Date,Workout')).toBe(
        'That file is not a cedo backup.',
      )
      expect(await app.settings.chooseBackup(backup)).toBeNull()
      const all = ['1 session', '1 workout', '1 exercise', '1 weigh-in', 'Your weight unit']
      expect(await app.settings.importSays()).toMatchObject({ adds: all, keeps: [] })
      await page.screenshot('your-import-preview')
      await app.settings.importOnly('workouts', ['1 workout', '1 exercise'])
      await app.settings.importOnly('everything', all)

      await app.settings.cancelImport()
      const mine = await page.client()
      expect((await mine.workouts.list()).items).toEqual([])

      await app.settings.chooseBackup(backup)
      await app.settings.confirmImport()
      expect((await app.settings.importSays()).adds).toEqual(all)
      await page.screenshot('your-import-done')
      expect((await mine.workouts.list()).items.map((w) => w.name)).toEqual(['Autumn block'])
      expect((await mine.sessions.list()).items).toHaveLength(1)

      // And once more changes nothing: it is all here.
      await app.settings.chooseBackup(backup)
      expect(await app.settings.importSays()).toMatchObject({
        nothing: true,
        adds: [],
        keeps: ['1 session', '1 workout', '1 exercise', '1 weigh-in'],
      })
      await page.screenshot('your-import-nothing')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * An iPhone's home-screen app has no downloads, and shares a file only straight from a tap — which
 * the one that asked the server for it no longer is. So the file is made first, then saved.
 */
test(
  'on an iPhone’s home screen the file is made, then saved with a tap of its own',
  async () => {
    await withApp('your-data-home-screen', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('data'))
      await trainedOnce(page)
      await app.settings.openData({ onAHomeScreen: true })
      await app.settings.tapExport('training-log')
      await app.settings.exportSays('training-log', 'Save the file')
      await page.screenshot('your-data-ready')

      // Put away with nothing chosen: still there to save, and nothing went wrong.
      await app.settings.putAwayNextShare()
      await app.settings.tapExport('training-log')
      await page.until(app.settings.shareWasPutAway, (away) => away)
      await app.settings.exportSays('training-log', 'Save the file')
      await app.settings.tapExport('training-log')
      expect((await app.settings.savedFiles(1))[0]).toMatchObject({
        by: 'share',
        start: '504b0304',
      })
      await app.settings.exportSays('training-log', 'Export')

      // A file made in one format is never saved as the other.
      await app.settings.tapExport('training-log')
      await app.settings.exportSays('training-log', 'Save the file')
      await app.settings.chooseExportFormat('training-log', 'csv')
      await app.settings.exportSays('training-log', 'Export')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a credential revoked mid-session returns you to the login screen',
  async () => {
    await withApp('revoked-token', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('rev'))

      /**
       * Revoke the session SERVER-side while the app keeps holding the token, which is what happens
       * when you sign out on another device or a token expires. Then navigate WITHOUT a reload, so
       * the next request carries a credential the server has forgotten.
       *
       * A page reload would prove nothing: the restore-on-startup path already handles a bad stored
       * token, and it is not the path this guards.
       */
      // Once Today has all it reads: a read of its own still on the way would sign the page out first.
      await page.settled()
      await (await page.client()).auth.logout()
      await app.nav.tab('workouts')

      await app.auth.onLoginScreen()
      expect(await app.nav.crashed()).toBe(false)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A plan shared with you as a reader cannot be edited, so the way to adapt it is a copy in your own
 * group — opened straight in the editor, as an exercise's copy is.
 */
/**
 * A copy may use only exercises its new owner can read. Once the coach takes the squad's exercise
 * back into their own group, the shared plan uses one the athlete cannot see, so the copy is
 * refused. The server says why without naming the exercise, which the athlete may not read. The
 * message shows beside the button, on the plan, and nothing is created.
 */
test(
  'duplicating a shared workout that uses an exercise I cannot see says why',
  async () => {
    const athlete = unique('dupr')
    await withApp('duplicate-workout-refused', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)

      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const drill = await coach.api.exercises.create({
        name: 'Squad Sled Drill',
        muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
      })
      await coach.api.exercises.transfer(drill.id, { toGroupId: squad.id })
      const plan = await coach.api.workouts.create({ name: 'Coached', notes: null })
      await coach.api.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'Sled', entries: [{ exerciseId: drill.id, sets: [{ targetReps: 5 }] }] }],
        }),
      )
      await coach.api.workouts.transfer(plan.id, { toGroupId: squad.id })
      const { user: coachUser, groups } = await coach.api.auth.me()
      const coachOwn = groups.find((g) => g.kind === 'personal')
      if (coachOwn === undefined) throw new Error(`${coachUser.username} has no personal group`)
      await coach.api.exercises.transfer(drill.id, { toGroupId: coachOwn.id })

      await page.goto(`/workouts/${plan.id}`)
      // Why, and never the name: it is an exercise the athlete may not read.
      const refused = await app.workouts.duplicateRefused()
      expect(refused).toContain('not visible to you, so the plan cannot be copied')
      expect(refused).not.toContain('Squad Sled Drill')
      await app.workouts.shown()
      const mine = await (await page.client()).workouts.list({ scope: 'mine' })
      expect(mine.items).toEqual([])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a shared workout can be duplicated into my group, landing in the copy’s editor',
  async () => {
    const athlete = unique('dupw')
    await withApp('duplicate-workout', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)

      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const [squat] = (await coach.api.exercises.list({ q: 'Back Squat', limit: 1 })).items
      if (squat === undefined) throw new Error('The seeded library has no Back Squat')
      const plan = await coach.api.workouts.create({ name: 'Coached', notes: null })
      await coach.api.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'Legs', entries: [{ exerciseId: squat.id, sets: [{ targetReps: 5 }] }] }],
        }),
      )
      await coach.api.workouts.transfer(plan.id, { toGroupId: squad.id })

      await page.goto(`/workouts/${plan.id}`)
      const copyId = await app.workouts.duplicate()

      const mine = await page.client()
      const personal = (await mine.auth.me()).groups.find((g) => g.kind === 'personal')
      if (personal === undefined) throw new Error('The athlete has no personal group')
      const copy = await mine.workouts.get(copyId)
      expect(copyId).not.toBe(plan.id)
      expect(copy.ownerGroupId).toBe(personal.id)
      expect(copy.canEdit).toBe(true)
      expect(copy.days.map((d) => [d.name, d.entries.map((e) => e.exercise?.id)])).toEqual([
        ['Legs', [squat.id]],
      ])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a shared exercise can be duplicated, landing in the copy’s editor',
  async () => {
    await withApp('duplicate-exercise', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('dup'))

      // The seeded library belongs to the shared `cedo` group, where a new user is a READER — so
      // this is the path the ACL is designed around: copy it, then edit the copy. Duplicating lands
      // straight in the editor for the copy, which is the whole point.
      const shared = await app.library.openFirst()
      await shared.duplicate()
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The library is longer than one page (#52): the Exercises tab and the picker both stopped at the
 * first, and "Wrist Curl" — last by name — could be found only by searching for it.
 */
test(
  'the whole library is reached a page at a time, in the tab and in the picker',
  async () => {
    await withApp('library-pages', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('pgs'))
      const last = 'Wrist Curl'

      // Nothing described yet, so everything is doable: the whole library is listed.
      await app.nav.tab('exercises')
      const first = await page.until(app.library.names, (names) => names.length > 0)
      expect(first).not.toContain(last)
      await app.library.more()
      await page.until(app.library.names, (names) => names.includes(last))
      expect(await app.library.moreShown()).toBe(false)

      await app.planEditor.create('Bench')
      await app.planEditor.addTo(0)
      expect(await page.until(app.picker.names, (names) => names.length > 0)).not.toContain(last)
      await app.picker.more()
      await page.until(app.picker.names, (names) => names.includes(last))
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * One filter language (#52): each filter a trigger saying its value, choosing in a sheet of its own
 * — one of your groups by name, a muscle from its region — and Clear filters, under the bar, putting
 * them all back.
 */
test(
  'the library narrows to one of your groups, or a muscle, and Clear filters puts it back',
  async () => {
    await withApp('library-filters', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('flt'))
      const mine = await page.client()
      const squad = await mine.groups.create({ name: 'Squad' })
      const [calf] = (await mine.exercises.list({ q: 'Barbell Standing Calf Raise' })).items
      if (calf === undefined) throw new Error('No calf raise in the library')
      await mine.exercises.duplicate(calf.id, { toGroupId: squad.id })

      await app.nav.tab('exercises')
      expect(await app.library.filterValue('scope')).toBe('All')
      expect(await app.library.filterValue('muscle')).toBe('Muscles')

      await app.library.narrowToGroup(squad.id)
      expect(await app.library.filterValue('scope')).toBe('Squad')
      // Clear filters is under the bar, not a control beside it taking its width.
      expect(await app.library.filtersFullWidth()).toBe(true)
      expect(await page.until(app.library.names, (names) => names.length === 1)).toEqual([
        'Barbell Standing Calf Raise',
      ])

      await app.library.clearFilters()
      expect(await app.library.filterValue('scope')).toBe('All')
      await app.library.narrowToMuscle('gluteus_medius')
      expect(await app.library.filterValue('muscle')).not.toBe('Muscles')
      const narrowed = await page.until(app.library.names, (names) => !names.includes(calf.name))
      expect(narrowed.length).toBeGreaterThan(0)

      await app.library.clearFilters()
      expect(await app.library.filterValue('muscle')).toBe('Muscles')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Regression: the filters were pills on one line that scrolled sideways, so on a phone the third —
 * My Equipment — was cut at the screen's edge. They are one bar of equal segments, each in view.
 */
test(
  "on a phone every filter of the library is in view, none cut at the screen's edge",
  async () => {
    await withApp('library-filters-in-view', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('bar'))
      // Said what they train with, so the third filter — what an exercise needs — is offered.
      await (await page.client()).equipment.save({ items: [{ slug: 'dumbbells', weights: null }] })
      await app.library.search('')
      expect(await app.library.filtersInView()).toBe(true)
    })
  },
  E2E_TIMEOUT_MS,
)

/** Workouts a page at a time too (#52): a fifty-first plan was in no list at all. */
test(
  'every workout is reached a page at a time',
  async () => {
    await withApp('workout-pages', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('wpg'))
      const mine = await page.client()
      // Named so they list in this order, the last on the second page.
      for (const n of Array.from({ length: 51 }, (_, i) => i)) {
        // oxlint-disable-next-line no-await-in-loop -- fixtures, one after another.
        await mine.workouts.create({ name: `Plan ${String(n).padStart(2, '0')}`, notes: null })
      }

      await app.nav.tab('workouts')
      expect(await app.workouts.showing()).not.toContain('Plan 50')
      await app.workouts.more()
      await page.until(app.workouts.showing, (names) => names.includes('Plan 50'))
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A copy and the library exercise it was copied from share a name, muscles and video: the group
 * that owns each is what tells their rows apart (#47).
 */
test(
  'a copy of a library exercise and the original say who owns each',
  async () => {
    await withApp('owner-captions', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('own'))
      const squat = 'Barbell Back Squat'
      const owningGroups = async () => await app.library.owners(squat)

      await app.library.search(squat)
      expect(await page.until(owningGroups, (now) => now.length === 1)).toEqual(['Library'])

      await (await app.library.find(squat)).duplicate()

      await app.library.search(squat)
      const both = await page.until(owningGroups, (now) => now.length === 2)
      expect(both.toSorted((a, b) => (a ?? '').localeCompare(b ?? ''))).toEqual(['Library', 'Mine'])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a video link can be attached to an exercise',
  async () => {
    await withApp('attach-media', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('med'))

      const form = await app.library.newExercise()
      await form.name('Face Pull With Video')
      await form.load('deltoid_posterior', '100')
      await form.attachVideo('https://www.youtube.com/watch?v=rep-etition')
      await form.save()

      await app.library.scope('mine')
      await page.until(app.library.shownText, (text) => text.includes('Face Pull With Video'))
    })
  },
  E2E_TIMEOUT_MS,
)

/** A real, if tiny, image: a 1×1 PNG. */
const ONE_PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/**
 * An image of the movement, uploaded from the device (#13). The limits are said before picking, and
 * a file the API refuses says why, beside the upload — one too large to send is refused by the app
 * in the API's words, since the server cuts such a body off before it can answer. An image lands in
 * the form and is saved with the exercise.
 */
test(
  'an image can be uploaded to an exercise, and a file that is not one, or too large, is refused, saying why',
  async () => {
    await withApp('upload-image', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('img'))

      const form = await app.library.newExercise()
      await form.name('Face Pull With Photo')
      await form.load('deltoid_posterior', '100')
      expect(await form.uploadLimits()).toBe('JPEG, PNG, WebP or GIF, up to 12 MB')

      const refused = await form.upload({
        name: 'notes.png',
        type: 'image/png',
        base64: btoa('not an image at all'),
      })
      expect(refused).toEqual({ refused: 'That file could not be decoded as an image' })

      const huge = await form.upload({
        name: 'huge.png',
        type: 'image/png',
        // Past the server's body limit too, which would answer with a bare 413 — a phone panorama.
        size: 20 * 1024 * 1024,
      })
      expect(huge).toEqual({
        refused: 'Too large to upload: JPEG, PNG, WebP or GIF, up to 12 MB',
      })

      const landed = await form.upload({
        name: 'face-pull.png',
        type: 'image/png',
        base64: ONE_PIXEL_PNG,
      })
      expect('row' in landed).toBe(true)
      await form.save()

      const mine = await page.client()
      const [saved] = (await mine.exercises.list({ q: 'Face Pull With Photo', limit: 1 })).items
      expect(saved?.media.map((m) => [m.kind, m.title])).toEqual([['image', 'face-pull.png']])
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'an empty list still leaves its filters one row tall',
  async () => {
    await withApp('empty-list-chips', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('chip'))

      // "Mine" is empty for a new account: the seeded library belongs to the shared group.
      await app.library.scope('mine')
      await app.library.emptyShown()

      /**
       * Regression: `Chips` was a horizontal ScrollView, which carries no intrinsic height. With an
       * empty list under it there was space going spare, so three chips took the whole screen. The
       * filters are one bar now, no scroll at all, and held to their height all the same.
       */
      const height = await app.library.filtersHeight()
      expect(typeof height).toBe('number')
      expect(height as number).toBeLessThan(80)
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'a session without a plan comes back after a reload, logger and all',
  async () => {
    await withApp('adhoc-after-reload', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('adhoc'))
      await app.session.startAdhoc()

      const exerciseId = await app.session.addExercise('Bench')
      const bench = app.session.adhoc(exerciseId)
      await bench.fill('weight', '60')
      await bench.fill('reps', '8')
      await bench.log()

      // The exercises picked were local state, so a reload used to show an empty session with
      // no way to log the next set until the exercise was picked again. The log names it now.
      await app.session.reopen()
      await bench.shown()
      const rows = (await app.session.loggedRows()).filter((row) => / \| Set \d+ \| /u.test(row))
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatch(/^[^|]*Bench[^|]* \| Set 1 \| /u)
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'finishing a session reached directly still leaves somewhere to go',
  async () => {
    await withApp('finish-without-history', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('back'))

      // Start a session, then navigate to it by URL — a reload, a shared link, or simply coming
      // back to the tab. The router's history is empty, so `router.back()` warned
      // "The action 'GO_BACK' was not handled by any navigator" and did nothing, stranding the user
      // on a finished session.
      await app.session.startAdhoc()
      await app.session.reopen()
      // Nothing in it yet, it opens on the picker; put away, the session is there to finish.
      await app.session.skipPicking()
      await app.session.finish()

      await app.nav.onToday()
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * What to do next (#25): the day after the one trained last, one tap from opening the app — and the
 * history beside it, by week, a session's personal bests said on its row.
 */
test(
  'Today offers the next day of the current workout, and starts it in one tap',
  async () => {
    await withApp('today-next', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('next'))
      const mine = await page.client()
      const [squat] = (await mine.exercises.list({ q: 'Back Squat', limit: 1 })).items
      if (squat === undefined) throw new Error('The library has no squat')
      const day = (name: string) => ({
        name,
        entries: [{ exerciseId: squat.id, sets: [{ targetReps: 5, targetWeightG: 100_000 }] }],
      })
      const plan = await mine.workouts.create({ name: 'Two days', notes: null })
      const saved = await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({ days: [day('Heavy'), day('Light')] }),
      )
      // Trained twice, Heavy both times: a heavier squat the second time is a personal best.
      for (const kg of [100, 105]) {
        // oxlint-disable-next-line no-await-in-loop -- one session at a time.
        const session = await mine.sessions.start({
          workoutId: plan.id,
          dayId: saved.days[0]?.id ?? null,
        })
        // oxlint-disable-next-line no-await-in-loop -- in order.
        await mine.sessions.logSet(session.id, {
          exerciseId: squat.id,
          entryId: null,
          weightG: kgToG(kg),
          reps: 5,
          reserve: null,
          durationS: null,
          distanceMm: null,
          isWarmup: false,
        })
        // oxlint-disable-next-line no-await-in-loop -- finished before the next can start.
        await mine.sessions.update(session.id, { endedAt: new Date().toISOString() })
      }

      // Trained from the test process, which this app's cache cannot know of: opened afresh.
      await page.goto('/today')
      expect(await app.today.nextDay()).toBe('Light')
      expect(await app.today.weekCount()).toBe('2 sessions this week')
      const rows = await app.today.rows()
      expect(rows).toHaveLength(2)
      expect(rows[0]).toMatch(/^Heavy \| .* \| 1 set \| A personal best$/u)
      expect(rows[1]).not.toContain('personal best')

      await app.today.startNext()
      const [open] = (await mine.sessions.list({ inProgress: true, limit: 1 })).items
      expect(open?.dayName).toBe('Light')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The session's two ways out, told apart (#24 review): its menu's note is kept as the menu closes —
 * there is no Save to forget — and the header's back leaves it in progress, one tap from coming back.
 */
test(
  'a note is kept as the menu closes, and back leaves the session going',
  async () => {
    await withApp('notes-on-close', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('notes'))
      await app.session.startAdhoc()
      await app.session.adhoc(await app.session.addExercise('Bench')).log()
      const id = await app.session.id()
      const mine = await page.client()

      await app.session.note('Felt strong')
      await page.until(
        async () => (await mine.sessions.get(id)).notes,
        (notes) => notes === 'Felt strong',
      )

      await app.session.back()
      await app.nav.onToday()
      expect((await mine.sessions.get(id)).endedAt).toBeNull()
      await app.session.returnTo()
      expect(await app.session.id()).toBe(id)

      // Finished, its note is written on its summary, opened from history (#25).
      await app.session.finish()
      await app.nav.tab('today')
      await app.today.open(0)
      // Read first, as everyone else reads it; written on request (#51).
      expect(await app.session.noteRead()).toBe('Felt strong')
      await app.session.noteOnSummary('Felt strong, go up next time')
      await page.until(
        async () => (await mine.sessions.get(id)).notes,
        (notes) => notes === 'Felt strong, go up next time',
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A past mistake fixed (#31): 100 kg typed for 80 on an old session, and a set logged twice. Fixed
 * on its summary, opened from Today's history — and what is judged from it follows: the next
 * session's squat, no best beside a mistyped 100, now is one. A session logged by mistake is then
 * deleted, and gone from the history it was opened from.
 */
test(
  'a past mistake is fixed on its summary: a set corrected, one removed, a session deleted',
  async () => {
    await withApp('fix-past-mistake', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('fix'))
      const mine = await page.client()
      const [squat] = (await mine.exercises.list({ q: 'Back Squat', limit: 1 })).items
      if (squat === undefined) throw new Error('The library has no squat')
      const sessionOf = async (...kgs: number[]): Promise<string> => {
        const session = await mine.sessions.start({ workoutId: null, dayId: null })
        for (const kg of kgs) {
          // oxlint-disable-next-line no-await-in-loop -- in order.
          await mine.sessions.logSet(session.id, {
            exerciseId: squat.id,
            entryId: null,
            weightG: kgToG(kg),
            reps: 5,
            reserve: null,
            durationS: null,
            distanceMm: null,
            isWarmup: false,
          })
        }
        await mine.sessions.update(session.id, { endedAt: new Date().toISOString() })
        return session.id
      }
      const mistyped = await sessionOf(100, 80)
      await sessionOf(85)

      // Logged from the test process, which this app's cache cannot know of: opened afresh.
      await page.goto('/today')
      expect(await app.today.history()).toHaveLength(2)
      expect((await app.today.rows())[0]).not.toContain('personal best')

      await app.today.open(1)
      const [typo, twice] = await app.session.loggedIds()
      if (typo === undefined || twice === undefined) throw new Error('The summary shows no sets')
      await app.fix.open(typo)
      expect(await app.fix.under()).toBe(typo)
      expect(await app.fix.value('weight')).toBe('100')
      await app.fix.fill('weight', '80')
      await app.fix.save()
      await app.fix.open(twice)
      await app.fix.remove()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.join(' | ') === 'Set 1 | 5 × 80 kg',
      )
      expect((await mine.sessions.get(mistyped)).logs.map((l) => l.weightG)).toEqual([kgToG(80)])

      // Judged on read: with 100 gone, the 85 after it is the best it always was.
      await app.nav.tab('today')
      const rows = await page.until(
        async () => await app.today.rows(),
        (shown) => shown[0]?.endsWith('| A personal best') === true,
      )
      expect(rows[1]).toContain('1 set')

      await app.today.open(0)
      await app.fix.deleteSession()
      await app.nav.onToday()
      await page.until(
        async () => await app.today.history(),
        (shown) => shown.length === 1,
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * An unavailable exercise: the plan is still yours, one of its exercises no longer is. Its logger
 * offered weight-and-reps fields — to a plank — and a Log button the server refused; its editor
 * offered the same fields, and a Save the server refused. See GLOSSARY.md, "Unavailable exercise".
 */
test(
  'an exercise lost from your own plan reads as measured, and cannot be logged or saved',
  async () => {
    const athlete = unique('una')
    await withApp('unavailable-exercise', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)

      // A coach's group shares a timed plank with the athlete, who builds a plan around it.
      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const plank = await coach.api.exercises.create(
        ExerciseCreate.parse({
          name: 'Coached Plank',
          tracking: 'duration',
          muscles: [{ muscle: 'rectus_abdominis', loadPct: 100 }],
        }),
      )
      await coach.api.exercises.transfer(plank.id, { toGroupId: squad.id })
      const mine = await page.client()
      const [bench] = (await mine.exercises.list({ q: 'Bench', limit: 1 })).items
      if (bench === undefined) throw new Error('The seeded library has no bench press')
      const plan = await mine.workouts.create({ name: 'Mine', notes: null })
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [
            {
              name: 'Day 1',
              entries: [
                { exerciseId: plank.id, sets: [{ targetDurationS: 60 }] },
                { exerciseId: bench.id, sets: [{ targetReps: 8, targetWeightG: 60_000 }] },
              ],
            },
          ],
        }),
      )

      // …and leaves the group. The plan is still theirs; the plank is not.
      const { user: me } = await mine.auth.me()
      await coach.api.groups.removeMember(squad.id, me.id)

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      const lost = app.session.entry(0)
      await lost.shown()
      expect(await lost.unavailable()).toBe(true)
      expect(await lost.canLog()).toBe(false)
      // As measured: a minute, which is what was prescribed whatever the exercise was.
      expect(await lost.target()).toBe('Prescribed 1:00')

      await app.planEditor.open(plan.id)
      const entry = app.planEditor.entry(0, 0)
      expect(await entry.unavailable()).toBe(true)
      expect(await entry.target()).toBe('1 set, 1:00')
      const issues = await page.until(
        async () => await app.planEditor.issues(),
        (shown) => shown !== null,
      )
      expect(issues).toBe('Day 1, exercise 1: Unavailable exercise — remove it to save')
      expect(await app.planEditor.canSave()).toBe(false)

      await entry.remove()
      await page.until(
        async () => await app.planEditor.issues(),
        (shown) => shown === null,
      )
      expect(await app.planEditor.canSave()).toBe(true)
      await app.planEditor.save()
      const saved = await mine.workouts.get(plan.id)
      expect(saved.days[0]?.entries.map((e) => e.exerciseId)).toEqual([bench.id])
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * One session in progress at a time. A plan used to offer Start beside a session already in
 * progress, and the API opened a second one; Today then resumed whichever it found first.
 */
test(
  'a session in progress is resumed from its plan, not started twice',
  async () => {
    await withApp('resume-from-plan', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('res'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()
      await app.session.entry(0).fill('weight', '60')
      await app.session.entry(0).log()

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.inProgressShown()
      expect(await app.workouts.offersStart(0)).toBe(false)

      // Back into the very session: its set is there.
      await app.workouts.resume()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × 60 kg'),
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A band-assisted pull-up (#19). Assistance is negative added weight, typed as its size with a
 * toggle, since a phone's number pad has no minus key. A plan prescribing it opens the logger
 * assisted, and the set reads as help, never as "+-20 kg". Turned to Added, the same field is load.
 */
test(
  'an assisted set is logged as assistance, and added load as load',
  async () => {
    await withApp('assisted-pull-up', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('band'))
      const mine = await page.client()
      const [pullUp] = (await mine.exercises.list({ q: 'Pull-Up', limit: 1 })).items
      if (pullUp?.tracking !== 'bodyweight_reps') throw new Error('No bodyweight Pull-Up seeded')
      const plan = await mine.workouts.create({ name: 'Band work', notes: null })
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [
            {
              name: 'Pull',
              entries: [
                { exerciseId: pullUp.id, sets: [{ targetReps: 8, targetWeightG: -20_000 }] },
              ],
            },
          ],
        }),
      )

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      await app.session.entry(0).log()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × bodyweight −20 kg (assisted)'),
      )

      // Cleared key by key and retyped, as a thumb does: the empty field in between has no sign of
      // its own, and the band it was must hold — 15 is −15, not +15.
      await app.session.entry(0).focus('weight')
      await page.keys(['Backspace', 'Backspace', '1', '5'])
      await app.session.entry(0).log()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × bodyweight −15 kg (assisted)'),
      )

      await app.session.entry(0).assistance('added')
      await app.session.entry(0).fill('weight', '5')
      await app.session.entry(0).log()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × bodyweight +5 kg'),
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A bodyweight movement asked for no weight starts at none added: 0 kg, not an empty field that − and
 * + have to wake up first. Logged so, it is bodyweight, as it always read.
 */
test(
  'a bodyweight set asked for no weight starts at 0 kg',
  async () => {
    await withApp('bodyweight-zero', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('dip'))
      const mine = await page.client()
      const [pullUp] = (await mine.exercises.list({ q: 'Pull-Up', limit: 1 })).items
      if (pullUp?.tracking !== 'bodyweight_reps') throw new Error('No bodyweight Pull-Up seeded')
      const plan = await mine.workouts.create({ name: 'Bodyweight', notes: null })
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'Pull', entries: [{ exerciseId: pullUp.id, sets: [{ targetReps: 8 }] }] }],
        }),
      )

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      const pull = app.session.entry(0)
      expect(await pull.value('weight')).toBe('0')
      await pull.log()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × bodyweight'),
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * No signal mid-session (#9). Sets logged offline show at once as waiting, and the server has none
 * of them; back online, they are sent in order. A set whose answer is lost on the way back — stored,
 * and the phone never told — is sent again under its key, and is still one set.
 */
test(
  'sets logged without a signal are sent when it is back, each exactly once',
  async () => {
    await withApp('offline-sets', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('off'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()
      const sessionId = await app.session.id()
      const mine = await page.client()
      const stored = async () => (await mine.sessions.get(sessionId)).logs.length

      await app.session.entry(0).fill('weight', '60')
      await app.session.entry(0).log()

      await page.goOffline()
      await app.session.entry(0).logWhileOffline()
      await app.session.entry(0).logWhileOffline()
      expect(await app.session.waiting()).toBe(2)
      expect(await stored()).toBe(1)

      await page.goOnline()
      await app.session.sent()
      expect(await stored()).toBe(3)
      expect(await app.session.loggedIds()).toHaveLength(3)

      page.loseNextAnswer(/^\/api\/sessions\/[^/]+\/logs$/u)
      await app.session.entry(0).log()
      expect(await stored()).toBe(4)
      expect(await app.session.loggedIds()).toHaveLength(4)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A set stored, and its send not yet done (#9): a send is done once every read it changes is read
 * again, and the session's own can come back long before Today's. Until then the set is the
 * server's and still the queue's — shown once, as logged, not also as waiting to be sent.
 */
test(
  'a set stored while Today is still read again is shown once',
  async () => {
    await withApp('stored-once', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('once'))
      const mine = await page.client()
      const [bench] = (await mine.exercises.list({ q: 'Bench', limit: 1 })).items
      if (bench === undefined) throw new Error('The seeded library has no bench')
      const day = (name: string) => ({
        name,
        entries: [{ exerciseId: bench.id, sets: [{ targetReps: 8, targetWeightG: 60_000 }] }],
      })
      const plan = await mine.workouts.create({ name: 'Two days', notes: null })
      const saved = await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({ days: [day('Push'), day('Pull')] }),
      )
      const first = await mine.sessions.start({
        workoutId: plan.id,
        dayId: saved.days[0]?.id ?? null,
      })
      await mine.sessions.update(first.id, { endedAt: new Date().toISOString() })

      // Started from Today, so Today is on screen beneath and read again after every set.
      await page.goto('/today')
      expect(await app.today.nextDay()).toBe('Pull')
      await app.today.startNext()
      await app.session.entry(0).fill('weight', '60')
      await page.holdingNextAnswer(/^\/api\/today$/u, async () => {
        await app.session.entry(0).log()
        expect(await app.session.waiting()).toBe(0)
      })
      await app.session.sent()
      expect(await app.session.loggedIds()).toHaveLength(1)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A day of two entries — the bench, two sets; the squat, one — set up over HTTP, and a session
 * started on it, the bench in focus: where choosing the squat is a choice the day would not make.
 */
async function startTwoEntryDay(page: Page): Promise<void> {
  const app = screens(page)
  const mine = await page.client()
  const found = async (q: string): Promise<string> => {
    const [exercise] = (await mine.exercises.list({ q, limit: 1 })).items
    if (exercise === undefined) throw new Error(`The seeded library has no ${q}`)
    return exercise.id
  }
  const set = (reps: number, kg: number) => ({ targetReps: reps, targetWeightG: kg * 1000 })
  const plan = await mine.workouts.create({ name: 'Two', notes: null })
  await mine.workouts.replacePlan(
    plan.id,
    WorkoutPlanInput.parse({
      days: [
        {
          name: 'Day 1',
          entries: [
            { exerciseId: await found('Bench'), sets: [set(8, 60), set(8, 60)] },
            { exerciseId: await found('Squat'), sets: [set(5, 100)] },
          ],
        },
      ],
    }),
  )
  await page.goto('/workouts')
  await app.workouts.openFirst()
  await app.workouts.startDay(0)
  await page.until(app.session.inFocus, (focus) => focus === 'entry 0')
}

/**
 * The focus follows what the athlete does (GLOSSARY.md, "Focus"). The screen sends each thing done to
 * the contract's `choicesAfter`, whose rules its unit tests hold; this proves each is sent — a tap,
 * the picker opened, exercises picked, a set undone, a set logged. It starts where only a browser
 * shows it (743206a): a set logged without a signal is known by its key until the server has it,
 * then by the server's id, and a choice made meanwhile outlasts the change.
 */
test(
  'the focus follows a tap, the picker, a pick, an undo and a set logged — across a lost signal',
  async () => {
    await withApp('focus-follows', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('ffw'))
      await startTwoEntryDay(page)
      const loggedRows = async () => (await app.session.loggedIds()).length

      // Logged without a signal; the bench has a set left, but the athlete taps the squat.
      await page.goOffline()
      await app.session.entry(0).logWhileOffline()
      await app.session.entry(1).shown()
      expect(await app.session.inFocus()).toBe('entry 1')
      await page.goOnline()
      await app.session.sent()
      await page.until(loggedRows, (rows) => rows === 1)
      expect(await app.session.inFocus()).toBe('entry 1')

      // Going to pick forgets it, picked or not: the day's order has the bench.
      await app.session.openPicker()
      await app.session.skipPicking()
      expect(await app.session.inFocus()).toBe('entry 0')

      // Two picked together (#27): the first takes the focus, though the last was picked last.
      const [pushUp, plank] = await app.session.addExercises(['Push-Up', 'Plank'])
      if (pushUp === undefined || plank === undefined) throw new Error('Two were picked')
      expect(await app.session.inFocus()).toBe(`adhoc ${pushUp}`)

      // The bench's rest still runs, in Push-Up's Log's place: Undo there takes its set back (#63).
      await app.session.undoJustLogged()
      await page.until(loggedRows, (rows) => rows === 0)
      expect(await app.session.inFocus()).toBe('entry 0')

      // A set logged ends a choice: the squat tapped and logged, the day's order has the bench.
      await app.session.entry(1).log()
      expect(await app.session.inFocus()).toBe('entry 0')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The rest after a set logged without a signal counts down as any other (#9): the set is dated
 * once, when it is logged. It used to be dated afresh each time the screen was drawn, so a tap — on
 * another entry, on the menu — sent its rest back to the start.
 */
test(
  'the rest after a set logged without a signal keeps counting down through a tap',
  async () => {
    await withApp('offline-rest', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('ofr'))
      await startTwoEntryDay(page)
      const left = app.session.entry(0).restLeft

      await page.goOffline()
      await app.session.entry(0).logWhileOffline()
      // Two minutes, the default rest: wait for it to have counted down a little.
      await page.until(left, (seconds) => seconds !== null && seconds <= 117)
      await app.session.entry(1).shown()
      expect(await left()).toBeLessThanOrEqual(117)
      await page.goOnline()
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A write refused because what it names is gone or out of reach says the screen's picture is
 * stale. The athlete is removed from the group mid-session, on the coach's device: the screen still
 * shows the plan, the next set against it is refused — and the session used to keep showing the plan
 * for the cache's whole window, inviting the same refused set again.
 */
test(
  'a set refused against a plan lost mid-session shows the plan as unavailable at once',
  async () => {
    const athlete = unique('lost')
    await withApp('refused-set-refreshes', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)

      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const [squat] = (await coach.api.exercises.list({ q: 'Back Squat', limit: 1 })).items
      if (squat === undefined) throw new Error('The seeded library has no Back Squat')
      const plan = await coach.api.workouts.create({ name: 'Coached', notes: null })
      await coach.api.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [{ name: 'Legs', entries: [{ exerciseId: squat.id, sets: [{ targetReps: 5 }] }] }],
        }),
      )
      await coach.api.workouts.transfer(plan.id, { toGroupId: squad.id })
      const { user: me } = await (await page.client()).auth.me()

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      await app.session.entry(0).fill('weight', '100')

      // Removed on the coach's device: nothing on this screen has changed.
      await coach.api.groups.removeMember(squad.id, me.id)
      await app.session.entry(0).attemptLog()
      expect(await app.session.error()).toContain('No such entry')

      await page.until(
        async () => await app.session.planUnavailable(),
        (shown) => shown,
        BEFORE_STALE_MS,
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/** A plan you made can be deleted; what you trained from it is yours for good. */
test(
  'a deleted workout leaves the sessions trained from it in history',
  async () => {
    await withApp('delete-workout', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('del'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()
      await app.session.entry(0).fill('weight', '60')
      await app.session.entry(0).log()
      await app.session.finish()

      // Today's history is read, and stays cached in its tab, before the plan is deleted.
      await page.goto('/workouts')
      await app.nav.tab('today')
      expect(await app.today.history()).toEqual(['Day 1'])
      await app.nav.tab('workouts')
      await app.workouts.openFirst()
      await app.workouts.delete()

      // Its day is gone with it, so the session reads as one without a plan — but it is there,
      // in the history already on screen, refreshed long before it would have gone stale.
      await app.nav.tab('today')
      await page.until(
        app.today.history,
        (titles) => titles.join() === 'Without a plan',
        BEFORE_STALE_MS,
      )
      expect(await app.workouts.listed('all')).toEqual([])
    })
  },
  E2E_TIMEOUT_MS,
)

/** Deleted on another device while this one still showed it: said beside Delete, not thrown. */
test(
  'deleting a workout already deleted elsewhere says so',
  async () => {
    await withApp('delete-workout-gone', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('gone'))
      await app.planEditor.create()
      await app.planEditor.save()
      await page.goto('/workouts')
      await app.workouts.openFirst()

      const mine = await page.client()
      const [plan] = (await mine.workouts.list({})).items
      if (plan === undefined) throw new Error('The plan was not listed')
      await mine.workouts.remove(plan.id)

      expect(await app.workouts.deleteRefused()).toContain('No such workout')
    })
  },
  E2E_TIMEOUT_MS,
)

test(
  'an exercise a plan uses is not deleted, and says why; one nothing uses is',
  async () => {
    await withApp('delete-exercise', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('dex'))
      const used = unique('Used ')
      const spare = unique('Spare ')
      await app.library.create(used, 'quadriceps')
      await app.library.create(spare, 'quadriceps')
      const usedId = await app.planEditor.create(used)
      await app.planEditor.save()

      await page.goto(`/exercises/${usedId}`)
      await app.exercise.shown()
      expect(await app.exercise.deleteRefused()).toContain('used by a plan')

      await page.goto('/exercises')
      const exercise = await app.library.find(spare)
      await exercise.delete()
      // Their own: the whole library is more than the list's first page, and these sort past it.
      // Waited for, since the unfiltered list is on screen until the chip's filter lands.
      await app.library.scope('mine')
      const listed = await page.until(app.library.shownText, (text) => text.includes(used))
      expect(listed).not.toContain(spare)
    })
  },
  E2E_TIMEOUT_MS,
)

/** The Pinned filter could only ever be empty: nothing pinned a workout. */
test(
  'a pinned workout is listed under Pinned',
  async () => {
    await withApp('pin-workout', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('pin'))
      await app.planEditor.create()
      await app.planEditor.save()
      expect(await app.workouts.listed('favourites')).toEqual([])

      await page.goto('/workouts')
      await app.workouts.openFirst()
      // Where it is, under its name; pinning it, from its menu — rarely done.
      expect(await app.workouts.placement.owner()).toBe('In your personal group')
      await app.workouts.placement.pin()
      expect(await app.workouts.listed('favourites')).toEqual(['Push Day'])
    })
  },
  E2E_TIMEOUT_MS,
)

/** A revoked token cannot be brought back, so Revoke asks twice — and then it is gone. */
test(
  'a revoked token is listed no more',
  async () => {
    await withApp('revoke-token', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('rev'))
      await app.settings.createToken('laptop')
      await app.settings.createToken('phone')
      await app.settings.revokeToken('laptop')
      const listed = await app.settings.tokenListText()
      expect(listed).toContain('phone')
      expect(listed).not.toContain('laptop')
    })
  },
  E2E_TIMEOUT_MS,
)

/** A shared group, run from the app: made, given a member by username, and rid of them again. */
test(
  'a group takes a member by username, refuses one that does not exist, and lets them go',
  async () => {
    const owner = unique('own')
    await withApp('group-members', async (page) => {
      const app = screens(page)
      await app.auth.register(owner)
      const friend = unique('fr')
      const coEditor = unique('co')
      await signUp(friend)
      await signUp(coEditor)

      await app.groups.open()
      await app.groups.create('Squad')
      await app.groups.openGroup('Squad')
      // Its only editor: it cannot leave until there is another.
      expect(await app.groups.canLeave()).toBe(false)

      await app.groups.addMember(friend, 'reader')
      expect((await app.groups.members()).toSorted()).toEqual(
        [`${friend}: Reader`, `${owner}: Editor`].toSorted(),
      )
      expect(await app.groups.addMemberRefused(`${friend}zz`)).toContain('No such user')

      await app.groups.remove(friend)
      expect(await app.groups.members()).toEqual([`${owner}: Editor`])

      // A second editor, and the first may leave.
      await app.groups.addMember(coEditor, 'editor')
      await page.until(app.groups.canLeave, (offered) => offered)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Leaving takes what the group showed you with it — from lists already on screen, refreshed long
 * before they would have gone stale, because every read that membership decides embeds the group.
 */
test(
  'leaving a group takes its plans out of the list you already had open',
  async () => {
    const athlete = unique('lv')
    await withApp('leave-group', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)

      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const plan = await coach.api.workouts.create({ name: 'Coached', notes: null })
      await coach.api.workouts.transfer(plan.id, { toGroupId: squad.id })

      expect(await app.workouts.listed('all')).toEqual(['Coached'])
      await app.groups.open()
      await app.groups.openGroup('Squad')
      await app.groups.leave()
      expect(await app.groups.names()).not.toContain('Squad')

      await app.nav.tab('workouts')
      await page.until(app.workouts.showing, (names) => names.length === 0, BEFORE_STALE_MS)
    })
  },
  E2E_TIMEOUT_MS,
)

/** Transferred into a group you edit — never one you only read — and it says where it now is. */
test(
  'an exercise is transferred into a group you edit, and says it is there',
  async () => {
    const owner = unique('tr')
    await withApp('transfer-exercise', async (page) => {
      const app = screens(page)
      await app.auth.register(owner)
      const mine = await page.client()
      await mine.groups.create({ name: 'Squad' })
      const coach = await signUp(`${owner}c`)
      const coached = await coach.api.groups.create({ name: 'Coached' })
      await coach.api.groups.addMember(coached.id, { username: owner, role: 'reader' })

      const name = unique('Lift ')
      await app.library.create(name, 'quadriceps')
      await page.goto('/exercises')
      await app.library.find(name)
      expect(await app.exercise.placement.owner()).toBe('In your personal group')
      expect(await app.exercise.placement.targets()).toEqual(['Squad'])

      await app.exercise.placement.transferTo('Squad')
      await app.exercise.placement.transferTo('your personal group')

      // A reader is told where the coach's exercise is, and offered nothing to do about it.
      const theirs = await coach.api.exercises.create(
        ExerciseCreate.parse({
          name: unique('Coached '),
          tracking: 'weight_reps',
          muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
        }),
      )
      await coach.api.exercises.transfer(theirs.id, { toGroupId: coached.id })
      await page.goto(`/exercises/${theirs.id}`)
      expect(await app.exercise.placement.owner()).toBe('In Coached')
      expect(await app.exercise.placement.canTransfer()).toBe(false)
    })
  },
  E2E_TIMEOUT_MS,
)

/** The server's refusal, as it is: a plan goes only where every exercise it uses can be read. */
test(
  'a plan using an exercise the group cannot see is not transferred, and says which',
  async () => {
    await withApp('transfer-workout-refused', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('trw'))
      const lift = unique('Private ')
      await app.library.create(lift, 'quadriceps')
      await app.planEditor.create(lift)
      await app.planEditor.save()
      await (await page.client()).groups.create({ name: 'Squad' })

      await page.goto('/workouts')
      await app.workouts.openFirst()
      expect(await app.workouts.placement.transferRefused('Squad')).toContain(
        `That group cannot see "${lift}"`,
      )
      expect(await app.workouts.placement.owner()).toBe('In your personal group')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Progression, automatic: a session that clears its prescription moves the next one's target, the
 * logger starts from it and says so, beside what was done last time — and the plan itself is left
 * as written.
 */
test(
  'a cleared session pre-fills the next one with the advanced target, and shows last time',
  async () => {
    await withApp('prefill-next-target', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('pf'))
      const mine = await page.client()
      const [bench] = (await mine.exercises.list({ q: 'Bench', limit: 1 })).items
      if (bench === undefined) throw new Error('The seeded library has no bench press')
      const plan = await mine.workouts.create({ name: 'Strength', notes: null })
      const five = { targetReps: 5, targetWeightG: 60_000 }
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [
            {
              name: 'Heavy',
              entries: [
                {
                  exerciseId: bench.id,
                  progression: { kind: 'linear', incrementG: 2500, afterSuccesses: 1 },
                  sets: [five, five, five],
                },
              ],
            },
          ],
        }),
      )

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      const first = app.session.entry(0)
      expect(await first.target()).toBe('Prescribed 5 × 60 kg')
      expect(await first.last()).toBeNull()
      await first.log()
      await first.log()
      await first.log()
      await app.session.finish()

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      const next = app.session.entry(0)
      expect(await next.value('weight')).toBe('62.5')
      expect(await next.target()).toBe('Progressed to 5 × 62.5 kg, the plan says 5 × 60 kg')
      expect(await next.last()).toBe('Last time 5, 5, 5 × 60 kg')

      // The plan is as its author wrote it: progression carries it, it does not rewrite it.
      const written = (await mine.workouts.get(plan.id)).days[0]?.entries[0]?.sets
      expect(written?.map((s) => s.target.weightG)).toEqual([60_000, 60_000, 60_000])
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A prescribed reserve is a floor (#45): every rep done, but ground out with none left in reserve
 * against two prescribed, holds the target — and the logger says why, since last time's sets show
 * the reps were all there.
 */
test(
  'a session ground out past its reserve holds the next one, and the logger says why',
  async () => {
    await withApp('held-for-effort', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('he'))
      const mine = await page.client()
      const [bench] = (await mine.exercises.list({ q: 'Bench', limit: 1 })).items
      if (bench === undefined) throw new Error('The seeded library has no bench press')
      const plan = await mine.workouts.create({ name: 'Strength', notes: null })
      const five = { targetReps: 5, targetWeightG: 60_000, targetReserve: 2 }
      await mine.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [
            {
              name: 'Heavy',
              entries: [
                {
                  exerciseId: bench.id,
                  progression: { kind: 'linear', incrementG: 2500, afterSuccesses: 1 },
                  sets: [five, five, five],
                },
              ],
            },
          ],
        }),
      )

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      const first = app.session.entry(0)
      expect(await first.target()).toBe('Prescribed 5 × 60 kg')
      // What the set asks of how hard it is, said above the answer — never filled in with it.
      expect(await first.asks()).toBe('Leave 2 in reserve')
      for (let set = 0; set < 3; set += 1) {
        await first.reserve('0')
        await first.log()
      }
      await app.session.finish()

      await page.goto('/workouts')
      await app.workouts.openFirst()
      await app.workouts.startDay(0)
      const next = app.session.entry(0)
      expect(await next.value('weight')).toBe('60')
      // Why, by its set (ADR-0026): the reps were there, done harder than asked — not a stall.
      expect(await next.target()).toBe(
        'Prescribed 5 × 60 kg, held for effort: set 1 left 0 in reserve, asked 2',
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The workout's own moves (#24): once an entry has all it asked, the set just logged offers one
 * more; a swap mid-plan takes the focus, logged with no entry, and rests the default two minutes,
 * there being no entry to say otherwise. When the day is done, and which entry "+ set" goes to, are
 * the contract's `workoutView`, tested beside it; this proves the taps reach it.
 */
test(
  'a done entry takes one more set, and a swap mid-plan takes the focus and rests two minutes',
  async () => {
    await withApp('another-and-swap', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('swap'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      await bench.fill('weight', '60')
      for (let i = 0; i < 3; i += 1) await bench.log()
      await app.session.another()
      await bench.log()
      expect(await bench.done()).toBe('4 done')

      const pushUp = await app.session.addExercise('Push-Up')
      const swap = app.session.adhoc(pushUp)
      await swap.fill('reps', '12')
      await swap.log()
      expect(await swap.done()).toBe('1 done')
      expect(await swap.rest()).toMatch(/^Rest (2:00|1:5\d)$/u)

      const mine = await page.client()
      const logs = (await mine.sessions.get(await app.session.id())).logs
      expect(logs.map((l) => [l.entryId === null, l.reps])).toEqual([
        [false, 8],
        [false, 8],
        [false, 8],
        [false, 8],
        [true, 12],
      ])
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Reps in reserve, end to end (ADR-0027): a target set in the editor, said of a set before it is logged
 * (#37) — never pre-filled from the plan's, never carried to the next set, which would be answers
 * the athlete did not give, and not asked again once the set is logged.
 */
test(
  'a set logged with one rep left reads back as one in reserve, and the next is asked afresh',
  async () => {
    await withApp('reserve-asked', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('reserve'))
      await app.planEditor.create()
      // Under a rule, one row of reps in reserve asks it of every working set.
      await app.planEditor.entry(0, 0).progression('linear')
      await app.planEditor.entry(0, 0).reserve('2')
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      expect(await bench.asks()).toBe('Leave 2 in reserve')
      // Asked before the set, and not filled in from the plan's 2: the answer is the athlete's.
      expect(await bench.reserveChosen()).toBe('none')
      await bench.reserve('1')
      // Refused — no bar holds 9999 kg — nothing logged, and the set is asked again whole.
      await bench.fill('weight', '9999')
      await bench.attemptLog()
      expect(await app.session.error()).not.toBeNull()
      await bench.reserve('1')
      await bench.fill('weight', '60')
      await bench.log()
      // The next set is asked afresh: its answer is its own. The one logged says its own.
      expect(await bench.reserveChosen()).toBe('none')
      expect(await app.session.lastSetText()).toBe('8 × 60 kg | 1 in reserve')
      await bench.log()
      expect(
        (await app.session.loggedRows()).some((row) => row.endsWith(' | 8 × 60 kg | 1 in reserve')),
      ).toBe(true)

      const mine = await page.client()
      const [latest] = (await mine.sessions.list({ limit: 1 })).items
      if (latest === undefined) throw new Error('The session was not listed')
      const logs = (await mine.sessions.get(latest.id)).logs
      expect(logs.map((l) => l.reserve)).toEqual([1, null])
      // And the editor's 2 in reserve was saved as the plan's target, as it was said.
      const [plan] = (await mine.workouts.list({})).items
      if (plan === undefined) throw new Error('The plan was not listed')
      const saved = (await mine.workouts.get(plan.id)).days[0]?.entries[0]?.sets
      expect(saved?.filter((s) => !s.isWarmup).map((s) => s.target.reserve)).toEqual([2, 2, 2])
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * What the plan tells the athlete beyond its numbers: the rest after a working set, counted down
 * from when the set was logged, and a cue under the exercise — both written in the editor. The rest
 * runs in Log's place (#63), with the set just logged under it and Undo; once it is over all of it
 * goes, and Log is back — the chime is the cue, nothing stays on screen to say so.
 */
test(
  "a working set's rest takes Log's place, and goes once over; the plan's cue is shown",
  async () => {
    await withApp('rest-and-cue', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('rest'))
      await app.planEditor.create()
      const entry = app.planEditor.entry(0, 0)
      await entry.rest('5')
      // A cue is one line (#51): Enter, pressed at its end, starts no second.
      await entry.cueKeys(['Pause 1 s at the chest', 'Enter'])
      expect(await entry.cueWritten()).not.toContain('\n')
      // Enter from a keyboard submits it, as it did a field of one line: it is left, and kept.
      await entry.cueKeyboardEnter()
      await page.until(entry.cueFocused, (focused) => !focused)
      expect(await entry.cueWritten()).not.toContain('\n')
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      expect(await bench.cue()).toBe('Pause 1 s at the chest')
      expect(await bench.rest()).toBeNull()
      await bench.log()
      expect(await bench.rest()).toMatch(/^Rest 0:0[1-5]$/u)
      expect(await bench.canLog()).toBe(false)
      expect(await app.session.canUndoJustLogged()).toBe(true)
      expect(await app.session.justLogged()).toBe(true)
      await page.until(bench.rest, (said) => said === null, 8000)
      expect(await bench.canLog()).toBe(true)
      expect(await app.session.canUndoJustLogged()).toBe(false)
      expect(await app.session.justLogged()).toBe(false)
      // The next set starts it again, from the full rest.
      await bench.log()
      expect(await bench.rest()).toMatch(/^Rest 0:0[1-5]$/u)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A workout's notes (#51): read first by whoever wrote them, as an athlete will; folded to their
 * first lines above the plan, with Show all; and in the session's menu on the day they are needed,
 * which the logger alone never showed.
 */
test(
  "a workout's notes are read first, fold above the plan, and are in the session's menu",
  async () => {
    await withApp('workout-notes', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('wnotes'))
      await app.planEditor.create()
      const notes = [
        'Main lifts stop with 2 reps in reserve.',
        'Accessories may go to 1.',
        'Add 2.5 kg after two sessions at every target.',
        'Supersets rest after the round.',
        'Week 5 is a deload: two sets, 3 in reserve.',
        'On a bad day, drop 10% and finish the day.',
        'Two easy rides on rest days.',
        'Never ride the day before Lower A.',
        'Sleep before chasing a number.',
        'Log every set, warm-ups included.',
        'Film a top set once a week.',
        'Eat before Lower A.',
      ].join('\n')
      await app.planEditor.notes(notes)

      expect(await app.planEditor.notesRead()).toBe(notes)
      expect(await app.planEditor.notesFold()).toBe('Show all')
      expect(await app.planEditor.notesCut()).toBe(true)
      await app.planEditor.toggleNotesFold()
      expect(await app.planEditor.notesFold()).toBe('Show less')
      expect(await app.planEditor.notesCut()).toBe(false)

      await app.planEditor.saveAndStart()
      expect(await app.session.workoutNotes()).toBe(notes)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A mistake caught as the set is logged (#63): Undo, in Log's place, takes it back and ends its
 * rest, and the logger holds what the set said — one wrong number is fixed, not the whole set typed
 * again. Skip ends a rest early, and +30 s — a tap on the countdown — lengthens it.
 *
 * What stands in Log's place is the contract's (`justLogged`, `restHeldAfter`), tested there with
 * no browser (just-logged.test.ts); this proves the screen sends each tap, twice over (#38): held
 * on the phone — seen at once, without a signal — and told to the server, which keeps the rest for
 * every device. Proven by rebuilding the app without each send: it fails each time.
 */
test(
  'Undo in Log’s place takes the set back, holding what it said; Skip and +30 s',
  async () => {
    await withApp('undo-in-place', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('uip'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      await bench.fill('weight', '62.5')
      await bench.fill('reps', '6')
      await bench.reserve('2')
      await bench.log()
      expect(await bench.rest()).toMatch(/^Rest (2:00|1:5\d)$/u)
      expect(await app.session.lastSetText()).toBe('6 × 62.5 kg | 2 in reserve')

      await app.session.undoJustLogged()
      await page.until(
        async () => (await app.session.loggedIds()).length,
        (rows) => rows === 0,
      )
      expect(await bench.rest()).toBeNull()
      expect(await bench.canLog()).toBe(true)
      expect(await bench.value('weight')).toBe('62.5')
      expect(await bench.value('reps')).toBe('6')
      expect(await bench.reserveChosen()).toBe('2')

      await bench.fill('reps', '8')
      await bench.log()
      const mine = await page.client()
      const id = await app.session.id()
      /** How long the rest is, as the server keeps it: 0 once skipped. */
      const keptSeconds = async () => {
        const { rest } = await mine.sessions.get(id)
        return rest === null ? null : msToS(Date.parse(rest.endsAt) - Date.parse(rest.since))
      }
      await page.until(keptSeconds, (seconds) => seconds === 120)

      // Without a signal the tap is held here, and the countdown says so at once.
      await page.goOffline()
      await app.session.extendRest()
      await page.until(bench.rest, (said) => /^Rest 2:[23]\d$/u.test(said ?? ''))
      expect(await keptSeconds()).toBe(120)
      // With one, the server is told: the same rest, on every device.
      await page.goOnline()
      await page.until(keptSeconds, (seconds) => seconds === 150)

      await page.goOffline()
      await app.session.skipRest()
      expect(await bench.canLog()).toBe(true)
      expect(await app.session.justLogged()).toBe(false)
      await page.goOnline()
      await page.until(keptSeconds, (seconds) => seconds === 0)

      const { logs } = await mine.sessions.get(id)
      expect(logs.map((l) => [l.reps, l.weightG, l.reserve])).toEqual([[8, 62_500, 2]])
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A set fixed in the session's list (#63), right below its row: apart from the set being logged and
 * its rest, which run on untouched.
 */
test(
  'a set is fixed right below its row in progress, while the rest runs on',
  async () => {
    await withApp('fix-in-progress', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('fip'))
      await app.planEditor.create()
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      // The plan prescribes no weight: each set is given its own.
      await bench.fill('weight', '60')
      await bench.log()
      await bench.fill('weight', '60')
      await bench.log()
      const [first] = await app.session.loggedIds()
      if (first === undefined) throw new Error('The first set is not among those logged')

      await app.fix.open(first)
      expect(await app.fix.under()).toBe(first)
      await app.fix.fill('weight', '65')
      await app.fix.save()
      await page.until(
        async () => await app.session.loggedLines(),
        (lines) => lines.includes('8 × 65 kg') && lines.includes('8 × 60 kg'),
      )
      expect(await bench.rest()).toMatch(/^Rest \d:\d\d$/u)
      expect(await app.session.canUndoJustLogged()).toBe(true)
      expect(await app.session.lastSetText()).toBe('8 × 60 kg')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A set with no rest after it — straight on, as in a superset's first — keeps Undo beside Log until
 * the next set is logged (#63). The one journey that draws Undo beside Log, and taps both there:
 * which sets have no rest after them — a superset's first among them — is the contract's, tested
 * with no browser (just-logged.test.ts).
 */
test(
  'with no rest after a set, Undo sits beside Log until the next set',
  async () => {
    await withApp('undo-no-rest', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('unr'))
      await app.planEditor.create()
      await app.planEditor.entry(0, 0).rest('0')
      await app.planEditor.saveAndStart()

      const bench = app.session.entry(0)
      await bench.fill('weight', '60')
      await bench.log()
      expect(await bench.rest()).toBeNull()
      expect(await bench.canLog()).toBe(true)
      expect(await app.session.canUndoJustLogged()).toBe(true)
      expect(await app.session.lastSetText()).toBe('8 × 60 kg')

      await bench.log()
      await app.session.undoJustLogged()
      await page.until(
        async () => (await app.session.loggedIds()).length,
        (rows) => rows === 1,
      )
      // After an undo nothing is just logged: the first set is not offered to undo again. Log is back.
      expect(await app.session.canUndoJustLogged()).toBe(false)
      expect(await app.session.justLogged()).toBe(false)
      expect(await bench.canLog()).toBe(true)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The tap that logs a set starts the sound its rest ends with, and any tap while it has not started
 * yet starts it anew (#39), closing the first. That one's start then failed with nobody listening:
 * an unhandled rejection, which only a slow machine or an instant second tap showed.
 */
test(
  'a tap while the rest’s sound is still starting fails nothing',
  async () => {
    await withApp('sound-still-starting', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('snd'))
      await startTwoEntryDay(page)
      await app.session.entry(0).logThenTapAtOnce()
      // The failure comes a moment after the tap: stay while the two minutes' rest counts down some.
      await page.until(app.session.entry(0).restLeft, (left) => left !== null && left <= 118)
      expect(await app.session.lastSetText()).toBe('8 × 60 kg')
    })
  },
  E2E_TIMEOUT_MS,
)

/** Am I progressing? The exercise screen answers: its trend, and whether it has stalled. */
test(
  'an exercise shows its estimated max over time, and says when it has stalled',
  async () => {
    await withApp('estimated-max-trend', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('trend'))
      const mine = await page.client()
      const lift = await mine.exercises.create(
        ExerciseCreate.parse({
          name: unique('Press '),
          muscles: [{ muscle: 'pectoralis_major', loadPct: 100 }],
        }),
      )
      const endurance = await mine.exercises.create(
        ExerciseCreate.parse({
          name: unique('Curl '),
          muscles: [{ muscle: 'biceps_brachii', loadPct: 100 }],
        }),
      )
      // 55, then 60 three sessions running: a rise, then a stall. And a curl stuck at fifteen reps,
      // past what the estimate reads — a stall with no trend to draw.
      for (const weightG of [55_000, 60_000, 60_000, 60_000]) {
        // oxlint-disable-next-line no-await-in-loop -- sessions in order: what is under test.
        const session = await mine.sessions.start({ workoutId: null, dayId: null })
        for (const set of [
          { exerciseId: lift.id, weightG, reps: 5 },
          { exerciseId: endurance.id, weightG: 10_000, reps: 15 },
        ]) {
          // oxlint-disable-next-line no-await-in-loop -- one set after another.
          await mine.sessions.logSet(session.id, LogSetInput.parse(set))
        }
        // oxlint-disable-next-line no-await-in-loop -- finished before the next can start.
        await mine.sessions.update(session.id, { endedAt: new Date().toISOString() })
      }

      await page.goto(`/exercises/${lift.id}`)
      await app.exercise.shown()
      // 60 × (1 + 5/30): five reps at 60 kg suggest 70 kg once.
      expect(await app.exercise.trend()).toEqual({
        first: '64 kg at first',
        latest: '70 kg now',
        stalled: '3 sessions at 5 × 60 kg',
      })

      await page.goto(`/exercises/${endurance.id}`)
      await app.exercise.shown()
      expect(await app.exercise.trend()).toEqual({
        first: null,
        latest: null,
        stalled: '4 sessions at 15 × 10 kg',
      })
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * What Chrome asks of a manifest before it offers to install a site, as its installability criteria
 * document them: a name, a start, a display that is an app's, and icons. A copy of the rules, not
 * Chrome: this WebView is WebKit, which never decides whether to offer an install. What it does
 * prove for real is the rest — the files served, and a worker registered over the whole app.
 */
const Installable = z.object({
  name: z.string().min(1),
  short_name: z.string().min(1),
  start_url: z.string().min(1),
  display: z.enum(['fullscreen', 'standalone', 'minimal-ui']),
  icons: z.array(z.object({ src: z.string(), sizes: z.string(), type: z.string() })).min(1),
  prefer_related_applications: z.literal(false).optional(),
})

test(
  'installable: a manifest meeting Chrome’s criteria, its icons served, a worker over the app',
  async () => {
    await withApp('installable', async (page) => {
      const app = screens(page)
      const { manifest, icons } = await app.install.manifest()
      expect(Installable.safeParse(manifest).error?.issues ?? []).toEqual([])
      expect(icons.filter((icon) => icon.status !== 200)).toEqual([])
      // The two sizes installers ask for, each served as a PNG of exactly that size.
      for (const px of [192, 512]) {
        expect(
          icons.some(
            (icon) =>
              icon.type?.startsWith('image/png') === true &&
              icon.size?.width === px &&
              icon.size.height === px,
          ),
        ).toBe(true)
      }
      expect(await app.install.workerScope()).toBe(`${page.origin}/`)
    })
  },
  E2E_TIMEOUT_MS,
)

/** A flaky gym signal: the app opens from what the worker kept, with nothing answering at all. */
test(
  'without a signal, the installed app still opens',
  async () => {
    await withApp(
      'offline-shell',
      async (page) => {
        const app = screens(page)
        await app.install.workerScope()
        page.cutNetwork()
        await page.goto('/')
        await app.auth.onLoginScreen()
      },
      // The login screen asks the instance whether to offer sign-up (#71): the one request a cut
      // network must fail. Unanswered, it offers it.
      { allowErrors: [/\[network\] Load failed/u] },
    )
  },
  E2E_TIMEOUT_MS,
)

/**
 * Signed in, at the gym, no signal: the app opens and says it cannot reach the server — and the
 * session is still there, not signed out into needing a password and a signal to get back in.
 */
test(
  'without a signal, a signed-in app keeps its session',
  async () => {
    await withApp(
      'offline-signed-in',
      async (page) => {
        const app = screens(page)
        await app.auth.register(unique('gym'))
        await app.install.workerScope()
        page.cutNetwork()
        await page.goto('/')
        await app.auth.onUnreachable()
        // The token the page kept still works: the API itself is up, only the site is cut.
        const { user } = await (await page.client()).auth.me()
        expect(user.username).toStartWith('gym')
      },
      // Asking the server who the token is: the one request a cut network must fail.
      { allowErrors: [/\[network\] Load failed/u] },
    )
  },
  E2E_TIMEOUT_MS,
)

/** A client the journey sets up data with — never a screen. */
type Client = Awaited<ReturnType<Page['client']>>

/**
 * A finished session of the plan's first day, its first entry trained `reps` at `kg` a set — the
 * steps a finish takes (ADR-0026), set up as a fixture.
 */
async function trained(mine: Client, kg: number, ...reps: number[]): Promise<void> {
  const [summary] = (await mine.workouts.list({})).items
  if (summary === undefined) throw new Error('No plan to train')
  const day = (await mine.workouts.get(summary.id)).days[0]
  const entry = day?.entries[0]
  if (day === undefined || entry === undefined) throw new Error('The plan has no entry')
  const session = await mine.sessions.start({ workoutId: summary.id, dayId: day.id })
  for (const r of reps) {
    // oxlint-disable-next-line no-await-in-loop -- sets in order.
    await mine.sessions.logSet(
      session.id,
      LogSetInput.parse({
        exerciseId: entry.exerciseId,
        entryId: entry.id,
        weightG: kgToG(kg),
        reps: r,
      }),
    )
  }
  await mine.sessions.update(session.id, { endedAt: new Date().toISOString() })
}

/**
 * A double entry carried session by session past its plan (ADR-0026): the plan stays as written,
 * the athlete's own next session moves — on its line, in its editor, and in the logger — and a
 * finish in the app moves it again; Change puts it where they say.
 */
test(
  'a double entry advances over sessions, and the plan says where you are without changing',
  async () => {
    await withApp('double-advances', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('dbl'))
      await app.planEditor.create()
      const bench = app.planEditor.entry(0, 0)
      await bench.progression('double')
      // Start at is the range, so reps outside it cannot be asked.
      expect(await bench.startAtChoices()).toEqual(['8', '9', '10', '11', '12'])
      await bench.focus('weight')
      await page.keys(['6', '0'])
      await app.planEditor.saved()
      expect(await bench.next()).toBe('8 × 60 kg')

      const mine = await page.client()
      await trained(mine, 60, 8, 8, 8)
      await trained(mine, 60, 9, 9, 9)
      await page.goto('/workouts')
      await app.workouts.openFirst()
      expect(await bench.text()).toContain(
        '3 sets, 8 × 60 kg | Double 8–12, +2.5 kg | next 10 × 60 kg',
      )
      expect(await bench.next()).toBe('10 × 60 kg')

      await app.planEditor.saved()
      await app.workouts.startDay(0)
      const logger = app.session.entry(0)
      expect(await logger.target()).toBe('Progressed to 10 × 60 kg, the plan says 8 × 60 kg')
      for (let set = 0; set < 3; set += 1) await logger.log()
      await app.session.finish()

      // Finishing moved it; the plan still says 8.
      await page.goto('/workouts')
      await app.workouts.openFirst()
      await page.until(bench.next, (next) => next === '11 × 60 kg')
      expect(await bench.text()).toContain('3 sets, 8 × 60 kg')
      // Change: where the athlete says they are, inside the range.
      await bench.changeReps(12)
      await page.until(bench.next, (next) => next === '12 × 60 kg')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A typo restarts nothing for good (ADR-0026): editing what the rule judges says the target
 * restarts from the plan, and putting it back brings the target back — the reset is derived, never
 * written.
 */
test(
  'a typo in the plan restarts the target, and putting it back brings it back',
  async () => {
    await withApp('typo-and-back', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('typo'))
      await app.planEditor.create()
      const bench = app.planEditor.entry(0, 0)
      await bench.progression('double')
      await bench.focus('weight')
      await page.keys(['6', '0'])
      await app.planEditor.saved()
      await trained(await page.client(), 60, 8, 8, 8)
      await page.goto('/workouts')
      await app.workouts.openFirst()
      await page.until(bench.next, (next) => next === '9 × 60 kg')

      await bench.focus('weight')
      await page.keys(['6', '5'])
      await page.until(
        bench.restarts,
        (said) => said === 'Your next session restarts from the plan (you were at 9 × 60 kg).',
      )
      await page.until(bench.next, (next) => next === '8 × 65 kg')

      // Still in the field, where a tap puts the caret: to its end, emptied, and typed again.
      await bench.focus('weight')
      await page.keys(['End', 'Backspace', 'Backspace', '6', '0'])
      await page.until(bench.restarts, (said) => said === null)
      await page.until(bench.next, (next) => next === '9 × 60 kg')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A top set and its back-offs, written on Manual as on paper (ADR-0026): each line its own, said
 * as runs on the outline, and asked set by set in the logger. A rule would make them one, so
 * switching asks first.
 */
test(
  'a manual top set and back-offs are written line by line, and logged as written',
  async () => {
    await withApp('manual-back-offs', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('top'))
      await app.planEditor.create()
      const bench = app.planEditor.entry(0, 0)
      const lines: readonly (readonly [number, string, string[]])[] = [
        [1, '6', ['9', '0']],
        [2, '8', ['8', '0']],
        [3, '8', ['8', '0']],
      ]
      for (const [n, reps, kg] of lines) {
        // oxlint-disable-next-line no-await-in-loop -- line by line, as a thumb would.
        await bench.line(n).focus('reps')
        // oxlint-disable-next-line no-await-in-loop -- line by line.
        await page.keys([reps])
        // oxlint-disable-next-line no-await-in-loop -- line by line.
        await bench.line(n).focus('weight')
        // oxlint-disable-next-line no-await-in-loop -- line by line.
        await page.keys(kg)
      }
      // A rule would ask every working set the same: asked first, and kept when declined.
      await bench.progression('linear')
      expect(await bench.asksToAlign()).toBe(true)
      await bench.align('cancel')
      await app.planEditor.saved()
      expect(await bench.text()).toContain('1 set 6 × 90 kg, 2 sets 8 × 80 kg | Manual')

      await app.workouts.startDay(0)
      const logger = app.session.entry(0)
      expect(await logger.value('weight')).toBe('90')
      expect(await logger.value('reps')).toBe('6')
      await logger.log()
      await page.until(
        async () => await logger.value('weight'),
        (kg) => kg === '80',
      )
      expect(await logger.value('reps')).toBe('8')
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * Reps in reserve ramping by set under a rule (ADR-0026): the rows stay open while they differ,
 * each set asks its own in the logger, and Same for all sets asks before making them one.
 */
test(
  'reps in reserve vary by set, each asked of its own set, and are made one only when asked',
  async () => {
    await withApp('vary-by-set', async (page) => {
      const app = screens(page)
      await app.auth.register(unique('ramp'))
      await app.planEditor.create()
      const bench = app.planEditor.entry(0, 0)
      await bench.progression('double')
      await bench.varyReserve()
      for (const [n, reserve] of [
        [1, '2'],
        [2, '1'],
        [3, '0'],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- set by set.
        await bench.line(n).reserve(reserve)
      }
      await app.planEditor.saved()
      // Opened again, the rows are still open: a difference is never hidden behind one row.
      expect(await bench.reserveBySet()).toBe(true)
      await bench.sameReserveForAll('cancel')
      expect(await bench.reserveBySet()).toBe(true)

      await app.planEditor.saved()
      await app.workouts.startDay(0)
      const logger = app.session.entry(0)
      expect(await logger.asks()).toBe('Leave 2 in reserve')
      await logger.log()
      await page.until(logger.asks, (asks) => asks === 'Leave 1 in reserve')
      await app.session.back()

      await app.planEditor.open((await (await page.client()).workouts.list({})).items[0]?.id ?? '')
      await bench.sameReserveForAll('confirm')
      await app.planEditor.saved()
      expect(await bench.reserveBySet()).toBe(false)
      const [plan] = (await (await page.client()).workouts.list({})).items
      const saved =
        plan === undefined
          ? []
          : ((await (await page.client()).workouts.get(plan.id)).days[0]?.entries[0]?.sets ?? [])
      expect(saved.filter((s) => !s.isWarmup).map((s) => s.target.reserve)).toEqual([2, 2, 2])
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A superset rests after the round (#48): its earlier entry's rest counts only when it ends the
 * round, which its editor says beside the field, and a reader is told where each rest falls.
 */
test(
  'a superset’s rest reads where it falls: edited, and read only',
  async () => {
    const athlete = unique('ssr')
    await withApp('superset-rest-words', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)
      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const [first, second] = (await coach.api.exercises.list({ limit: 50 })).items.filter(
        (exercise) => exercise.tracking === 'weight_reps',
      )
      if (first === undefined || second === undefined) throw new Error('Too few lifts seeded')
      const sets = [{ targetReps: 10, targetWeightG: 20_000 }]
      const superset = WorkoutPlanInput.parse({
        days: [
          {
            name: 'Pairs',
            entries: [
              { exerciseId: first.id, sets, supersetGroup: 'A', restSeconds: 90 },
              { exerciseId: second.id, sets, supersetGroup: 'A', restSeconds: 90 },
            ],
          },
        ],
      })
      const mine = await page.client()
      const own = await mine.workouts.create({ name: 'Mine', notes: null })
      await mine.workouts.replacePlan(own.id, superset)
      const coached = await coach.api.workouts.create({ name: 'Coached', notes: null })
      await coach.api.workouts.replacePlan(coached.id, superset)
      await coach.api.workouts.transfer(coached.id, { toGroupId: squad.id })

      await app.planEditor.open(own.id)
      expect(await app.planEditor.entry(0, 1).restNote()).toBeNull()
      expect(await app.planEditor.entry(0, 0).restNote()).toContain(
        'Counts only when this entry ends the round',
      )
      await page.screenshot('superset-rest-note')

      await app.planEditor.open(coached.id)
      expect(await app.planEditor.entry(0, 0).restSaid()).toBe(
        'Rest 1:30 when it ends the round, superset A',
      )
      expect(await app.planEditor.entry(0, 1).restSaid()).toBe(
        'Rest 1:30 after the round, superset A',
      )
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * A target is its person's, not the plan's (ADR-0026): a reader of a coach's plan opens an entry
 * read only — the plan said, nothing of it to change — and still sets their own next session,
 * which leaves the coach's own as it was.
 */
test(
  "a reader opens a coach's entry read only, and changes their own target",
  async () => {
    const athlete = unique('rdr')
    await withApp('reader-changes-target', async (page) => {
      const app = screens(page)
      await app.auth.register(athlete)
      const coach = await signUp(`${athlete}c`)
      const squad = await coach.api.groups.create({ name: 'Squad' })
      await coach.api.groups.addMember(squad.id, { username: athlete, role: 'reader' })
      const [bench] = (await coach.api.exercises.list({ q: 'Bench', limit: 1 })).items
      if (bench === undefined) throw new Error('The seeded library has no bench press')
      const plan = await coach.api.workouts.create({ name: 'Coached', notes: null })
      const eight = { targetReps: 8, targetWeightG: kgToG(60) }
      await coach.api.workouts.replacePlan(
        plan.id,
        WorkoutPlanInput.parse({
          days: [
            {
              name: 'Press',
              entries: [
                {
                  exerciseId: bench.id,
                  progression: { kind: 'double', repRange: [8, 12], incrementG: 2500 },
                  sets: [eight, eight, eight],
                },
              ],
            },
          ],
        }),
      )
      await coach.api.workouts.transfer(plan.id, { toGroupId: squad.id })

      await app.planEditor.open(plan.id)
      const entry = app.planEditor.entry(0, 0)
      expect(await entry.readOnly()).toBe(true)
      expect(await entry.progressionSummary()).toContain('Climb from 8 to 12 reps')
      expect(await entry.next()).toBe('8 × 60 kg')
      await entry.changeReps(10)
      await page.until(entry.next, (next) => next === '10 × 60 kg')

      // Theirs alone: the coach's own next session is the plan's still.
      const [coachs] = await coach.api.workouts.progression(plan.id)
      expect(coachs?.target.reps).toBe(8)
    })
  },
  E2E_TIMEOUT_MS,
)

// Alone: while sign-up is closed, no other journey can register.
test.serial(
  'a curator closes sign-up from Settings, and the front door stops offering an account (#71)',
  async () => {
    await withApp('sign-up-closed', async (page) => {
      const app = screens(page)
      const curator = unique('cur')
      // Its own session, kept for reopening sign-up after the page's has signed out.
      const { api: mine } = await signUp(curator)
      await app.auth.signIn(curator, `${curator}-password`)
      // Only the curator is offered the switch: until then, this account is a reader.
      expect(await app.settings.offersSignUpSwitch()).toBe(false)

      await makeCurator(curator)
      try {
        await app.settings.setSignUp('closed')
        await page.screenshot('sign-up-closed-settings')
        await app.settings.signOut()
        await app.auth.stopsOfferingSignUp()
        await page.screenshot('sign-up-closed-login')
      } finally {
        // The e2e database is the whole run's: the journeys after it register, and none expects
        // another curator in the library.
        await mine.instance.update({ signUp: 'open' })
        await makeCurator(curator, false)
      }
      await page.goto('/login')
      expect(await app.auth.offersSignUp()).toBe(true)
    })
  },
  E2E_TIMEOUT_MS,
)

/**
 * The start button: on the dock on a phone, atop the sidebar on a wider screen. It says what it
 * would do — choose a workout with none planned, start the next day, resume the session left
 * open — and does it from any tab, so nothing else has to follow the session around.
 */
for (const layout of ['phone', 'desktop'] as const) {
  test(
    `the start button starts the next day and resumes it from another tab (${layout})`,
    async () => {
      await withApp(
        `start-button-${layout}`,
        async (page) => {
          const app = screens(page)
          await app.auth.register(unique('start'))
          await app.nav.onToday()
          expect(await app.nav.startSays()).toBe('Choose a workout')
          // Athletes only to a coach (#30).
          expect(await app.nav.offered()).toEqual(['today', 'workouts', 'exercises', 'progress'])

          const mine = await page.client()
          const [goblet] = (await mine.exercises.list({ q: 'Goblet Squat', limit: 1 })).items
          if (goblet === undefined) throw new Error('The seeded library has no Goblet Squat')
          const day = (name: string) => ({
            name,
            entries: [{ exerciseId: goblet.id, sets: [{ targetReps: 8 }] }],
          })
          const plan = await mine.workouts.create({ name: 'Legs', notes: null })
          const saved = await mine.workouts.replacePlan(
            plan.id,
            WorkoutPlanInput.parse({ days: [day('Upper A'), day('Lower A')] }),
          )
          // A plan is current once a day of it was trained: Upper A was, so Lower A is next.
          const first = await mine.sessions.start({
            workoutId: plan.id,
            dayId: saved.days[0]?.id ?? null,
          })
          await mine.sessions.update(first.id, { endedAt: new Date().toISOString() })
          // A navigation reloads the page, so Today is read again with the plan in it.
          await page.goto('/exercises')
          expect(
            await page.until(
              async () => await app.nav.startSays(),
              (said) => said === 'Start Lower A',
            ),
          ).toBe('Start Lower A')
          await app.nav.start()
          expect(await app.session.entry(0).canLog()).toBe(true)

          await app.nav.tab('progress')
          expect(await app.nav.startSays()).toBe('Resume Lower A')
          await app.session.returnTo()
          expect(await app.session.entry(0).canLog()).toBe(true)
        },
        { layout },
      )
    },
    E2E_TIMEOUT_MS,
  )
}
