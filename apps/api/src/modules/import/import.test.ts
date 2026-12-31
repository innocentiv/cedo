import { beforeEach, describe, expect, test } from 'bun:test'
import {
  ApiError,
  Backup,
  type BackupContents,
  EntryTarget,
  ImportSummary,
  Media,
  NOTES_PER_ATHLETE,
  Workout,
  WorkoutSession,
  WorkoutSummary,
  page,
} from '@cedo/contract'
import { z } from 'zod'
import v1 from '../../../../../packages/contract/src/fixtures/backup-v1.json'
import { eq } from 'drizzle-orm'
import { db, withQueryCount } from '../../db/client.ts'
import { exercises as exercisesTable, workoutEntries } from '../../db/schema.ts'
import {
  type Planned,
  exerciseOf,
  planned,
  replanned,
  trained,
} from '../../test/athlete-history.ts'
import { anotherAthlete, coachedSquad, ok, send } from '../../test/coaching.ts'
import { expectContract } from '../../test/contract.ts'
import { type TestApi, type TestUser, makeApi } from '../../test/harness.ts'
import { importBackup } from './service.ts'

/** Imports (ADR-0036): what one brings, what it finds there already, and that it only adds. */

let h: TestApi
let alice: TestUser
let bob: TestUser

beforeEach(async () => {
  h = await makeApi()
  alice = await h.as('alice')
  bob = await h.as('bob')
})

const backup = async (user: TestUser): Promise<Backup> =>
  expectContract(Backup, (await user.wire('/export/backup')).body)
const bring = async (user: TestUser, file: unknown, contents: BackupContents = 'everything') =>
  expectContract(ImportSummary, await ok(user, '/import', { backup: file, contents }))
const preview = async (user: TestUser, file: unknown, contents: BackupContents = 'everything') =>
  expectContract(ImportSummary, await ok(user, '/import/preview', { backup: file, contents }))

/** All a backup says but when it was made, whose things were whose, and who wrote what. */
const saying = (file: Backup) => ({
  exercises: file.exercises.map(({ own: _own, ...e }) => e),
  workouts: file.workouts.map(({ own: _own, ...w }) => w),
  person: file.person,
})

/** Where a workout of theirs is, as `trained` takes it. */
async function planOf(user: TestUser, name: string): Promise<Planned> {
  const { items } = expectContract(page(WorkoutSummary), (await user.wire('/workouts')).body)
  const workoutId = items.find((w) => w.name === name)?.id ?? ''
  const { days } = expectContract(Workout, (await user.wire(`/workouts/${workoutId}`)).body)
  const [entry] = days[0]?.entries ?? []
  return {
    workoutId,
    dayId: days[0]?.id ?? '',
    entryId: entry?.id ?? '',
    exerciseId: entry?.exerciseId ?? '',
  }
}

/** What the next session of a plan's one entry asks, but for the ids that say whose it is. */
async function asks(user: TestUser, plan: Planned) {
  const [target] = expectContract(
    z.array(EntryTarget),
    (await user.wire(`/workouts/${plan.workoutId}/progression`)).body,
  )
  if (target === undefined) throw new Error('the plan asks nothing')
  return { ...target, entryId: '', exerciseId: '' }
}

/** The coach's plan of one exercise, in the group its athletes read. */
async function sharedPlan(coach: TestUser, squadId: string): Promise<Planned> {
  const press = await exerciseOf(coach, 'Press')
  const plan = await planned(coach, 'Squad block', press)
  await ok(coach, `/exercises/${press}/transfer`, { toGroupId: squadId })
  await ok(coach, `/workouts/${plan.workoutId}/transfer`, { toGroupId: squadId })
  return plan
}

/** Nothing added, of anything. */
const addsNothing = (summary: ImportSummary) => {
  const { sessions, workouts, exercises, weighIns, notes, favourites, settings } = summary
  expect([sessions, workouts, exercises, weighIns, notes, favourites].map((t) => t.added)).toEqual([
    0, 0, 0, 0, 0, 0,
  ])
  expect(settings).toEqual([])
}

/** Alice, with something of everything a backup carries. */
async function aFullAccount() {
  const link = await ok(alice, '/media/link', { url: 'https://youtu.be/aaaaaaaaaaa', title: 'How' })
  const mediaId = expectContract(Media, link).id
  const squat = await exerciseOf(alice, 'Squat', { mediaIds: [mediaId], equipment: ['barbell'] })
  await exerciseOf(alice, 'Never done')
  const plan = await planned(alice, 'Autumn block', squat)
  await trained(alice, plan)
  await trained(alice, plan, { weightG: 62_500 })
  const target = `/workouts/${plan.workoutId}/entries/${plan.entryId}/target`
  await ok(alice, target, { weightG: 80_000 }, 'PUT')
  await ok(alice, '/workouts', { name: 'Not planned yet' })
  await ok(alice, `/exercises/${squat}/favourite`, {}, 'PUT')
  await ok(alice, `/workouts/${plan.workoutId}/favourite`, {}, 'PUT')
  await ok(alice, '/weigh-ins', { day: '2026-10-12', weightG: 82_400 })
  await ok(alice, '/notes', { text: 'Left knee sore' })
  await ok(alice, '/auth/me', { birthYear: 1990, weightUnit: 'lb' }, 'PATCH')
  await ok(alice, '/equipment', { items: [{ slug: 'rack', weights: null }] }, 'PUT')
  return plan
}

describe('an import into another account', () => {
  test('brings everything: its backup then says what the first one did', async () => {
    await aFullAccount()
    const file = await backup(alice)
    const summary = await bring(bob, file)
    expect(summary).toMatchObject({
      holds: 'everything',
      sessions: { added: 2, there: 0 },
      workouts: { added: 2, there: 0 },
      exercises: { added: 2, there: 0 },
      weighIns: { added: 1, there: 0 },
      notes: { added: 1, there: 0, noRoom: 0 },
      favourites: { added: 2, there: 0 },
      settings: ['weightUnit', 'birthYear', 'equipment'],
      beside: [],
    })
    expect(saying(await backup(bob))).toEqual(saying(file))
    // And it is Bob's own: Alice's is as it was.
    expect(saying(await backup(alice))).toEqual(saying(file))
  })

  test('a second time changes nothing', async () => {
    await aFullAccount()
    const file = await backup(alice)
    await bring(bob, file)
    const once = saying(await backup(bob))
    const again = await bring(bob, file)
    addsNothing(again)
    expect(again.sessions.there).toBe(2)
    expect(saying(await backup(bob))).toEqual(once)
  })

  test('asks next what it asked there, a target set by hand too, and steps on from it', async () => {
    const theirs = await aFullAccount()
    await bring(bob, await backup(alice))
    const mine = await planOf(bob, 'Autumn block')
    const before = await asks(bob, mine)
    expect(before).toMatchObject({ target: { weightG: 80_000 }, byHand: true })
    expect(before).toEqual(await asks(alice, theirs))

    await trained(alice, theirs, { weightG: 80_000 })
    await trained(bob, mine, { weightG: 80_000 })
    const after = await asks(bob, mine)
    expect(after.target.weightG).toBeGreaterThan(80_000)
    expect(after).toEqual(await asks(alice, theirs))
  })

  test('is previewed as it is done, and the preview does nothing', async () => {
    await aFullAccount()
    const file = await backup(alice)
    const before = saying(await backup(bob))
    const promised = await preview(bob, file)
    expect(saying(await backup(bob))).toEqual(before)
    expect(await bring(bob, file)).toEqual(promised)
  })

  test('uses an exercise they can see, their own before another’s, and never one they cannot', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const shared = await exerciseOf(coach, 'Squat')
    await ok(coach, `/exercises/${shared}/transfer`, { toGroupId: squadId })
    await trained(alice, await planned(alice, 'Block', await exerciseOf(alice, 'Squat')))
    const file = await backup(alice)

    expect((await bring(athlete, file)).exercises).toEqual({ added: 0, there: 1 })
    expect((await backup(athlete)).exercises).toMatchObject([{ name: 'Squat', own: false }])
    // Bob sees neither Alice's nor the squad's.
    expect((await bring(bob, file)).exercises).toEqual({ added: 1, there: 0 })
    expect((await backup(bob)).exercises).toMatchObject([{ name: 'Squat', own: true }])
  })

  test('uses their own exercise before one shared with them, and never one measured otherwise', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const shared = await exerciseOf(coach, 'Squat')
    await ok(coach, `/exercises/${shared}/transfer`, { toGroupId: squadId })
    await exerciseOf(athlete, 'Squat', { description: 'Mine' })
    await exerciseOf(athlete, 'Plank')
    await trained(alice, await planned(alice, 'Block', await exerciseOf(alice, 'Squat')))
    await exerciseOf(alice, 'Plank', { tracking: 'duration' })

    expect((await bring(athlete, await backup(alice))).exercises).toEqual({ added: 1, there: 1 })
    const after = await backup(athlete)
    const used = after.exercises.find((e) => e.key === after.person?.sessions[0]?.sets[0]?.exercise)
    expect(used).toMatchObject({ name: 'Squat', own: true, description: 'Mine' })
    expect(
      after.exercises
        .flatMap((e) => (e.name === 'Plank' ? [e.tracking] : []))
        .toSorted((a, b) => a.localeCompare(b)),
    ).toEqual(['duration', 'weight_reps'])
  })

  test('leaves out a coach’s name, and brings what they wrote with no author', async () => {
    const { coach, athlete } = await coachedSquad(h)
    await ok(coach, `/athletes/${athlete.userId}/notes`, { text: 'Add a squat day' })
    await bring(bob, await backup(athlete))
    expect((await bob.wire('/notes')).body).toMatchObject([
      { text: 'Add a squat day', author: null, canEdit: false, canDelete: true },
    ])
  })

  test('of the version 1 kept as a fixture still works, whole', async () => {
    await bring(bob, v1)
    expect(saying(await backup(bob))).toEqual(saying(Backup.parse(v1)))
  })
})

/**
 * What an account has may be older than the rules of today, or be what no rule was thought of for. A
 * backup of it is still a backup: whatever cedo hands over, it takes back.
 */
describe('a backup cedo made is one it takes', () => {
  test('with a set that got no reps, and the target it held', async () => {
    const plan = await planned(alice, 'Block', await exerciseOf(alice, 'Squat'))
    await trained(alice, plan, { reps: 0 })
    const file = await backup(alice)
    expect(file.person?.steps[0]?.held).toMatchObject({ did: { reps: 0 } })
    await bring(bob, file)
    expect(saying(await backup(bob))).toEqual(saying(file))
  })

  test('with sets, targets and a rule its exercise would not be given now', async () => {
    const dip = await exerciseOf(alice, 'Dip', { tracking: 'bodyweight_reps' })
    await trained(alice, await planned(alice, 'Block', dip, -20_000), { weightG: -20_000 })
    // As when an exercise's way of being measured could still be changed.
    await db.update(exercisesTable).set({ tracking: 'duration' }).where(eq(exercisesTable.id, dip))
    const file = await backup(alice)
    const promised = await preview(bob, file)
    expect(await bring(bob, file)).toEqual(promised)
    expect(saying(await backup(bob))).toEqual(saying(file))
  })

  test('with a cue from before cues were one line, and it is still the same workout', async () => {
    const plan = await planned(alice, 'Block', await exerciseOf(alice, 'Squat'))
    await db
      .update(workoutEntries)
      .set({ cue: 'Brace.\n\nDrive  up' })
      .where(eq(workoutEntries.id, plan.entryId))
    const file = await backup(alice)
    expect(file.workouts[0]?.days[0]?.entries[0]?.cue).toBe('Brace. Drive up')
    addsNothing(await bring(alice, file))
  })
})

describe('what was shared with them', () => {
  test('comes along when they pinned it, though they never trained on it', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const plan = await sharedPlan(coach, squadId)
    await ok(athlete, `/workouts/${plan.workoutId}/favourite`, {}, 'PUT')
    const file = await backup(athlete)
    expect(await bring(bob, file)).toMatchObject({
      workouts: { added: 1 },
      exercises: { added: 1 },
      favourites: { added: 1 },
    })
    expect(saying(await backup(bob))).toEqual(saying(file))
  })

  test('is one favourite, though they have a copy of their own', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const plan = await sharedPlan(coach, squadId)
    await ok(athlete, `/exercises/${plan.exerciseId}/duplicate`, {})
    await ok(athlete, `/exercises/${plan.exerciseId}/favourite`, {}, 'PUT')
    const file = await backup(athlete)
    expect(file.exercises.map((e) => e.name)).toEqual(['Press', 'Press'])
    addsNothing(await bring(athlete, file))
    expect(saying(await backup(athlete))).toEqual(saying(file))
  })

  test('keeps the target they set by hand, in another account that sees it too', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const other = await anotherAthlete(h, coach, squadId)
    const plan = await sharedPlan(coach, squadId)
    await trained(athlete, plan)
    const target = `/workouts/${plan.workoutId}/entries/${plan.entryId}/target`
    await ok(athlete, target, { weightG: 80_000 }, 'PUT')

    const summary = await bring(other, await backup(athlete))
    expect(summary).toMatchObject({ workouts: { added: 0, there: 1 }, retaken: [] })
    expect(await asks(other, plan)).toEqual(await asks(athlete, plan))
    expect(await asks(other, plan)).toMatchObject({ target: { weightG: 80_000 }, byHand: true })
  })
})

describe('an import into the account it came from', () => {
  test('adds nothing', async () => {
    await aFullAccount()
    const file = await backup(alice)
    addsNothing(await bring(alice, file))
    expect(saying(await backup(alice))).toEqual(saying(file))
  })

  test('brings back a session deleted since, onto its plan, its steps taken again', async () => {
    const plan = await planned(alice, 'Block', await exerciseOf(alice, 'Squat'))
    const lost = await trained(alice, plan)
    await trained(alice, plan, { weightG: 62_500 })
    const file = await backup(alice)
    await ok(alice, `/sessions/${lost}`, undefined, 'DELETE')
    // Later steps were judged without it: they are taken again, and the preview says whose.
    expect(await bring(alice, file)).toMatchObject({
      sessions: { added: 1, there: 1 },
      retaken: ['Block'],
    })
    expect(saying(await backup(alice))).toEqual(saying(file))
  })

  test('brings a workout changed since beside the changed one, and says so', async () => {
    const squat = await exerciseOf(alice, 'Squat')
    const plan = await planned(alice, 'Block', squat)
    await trained(alice, plan)
    const file = await backup(alice)
    await replanned(alice, plan.workoutId, squat, 100_000)

    const summary = await bring(alice, file)
    expect(summary.beside).toEqual(['Block'])
    expect(summary).toMatchObject({ workouts: { added: 1 }, sessions: { added: 0, there: 1 } })
    const after = await backup(alice)
    expect(
      after.workouts
        .map((w) => w.days[0]?.entries[0]?.sets[1]?.targetWeightG)
        .toSorted((a, b) => (a ?? 0) - (b ?? 0)),
    ).toEqual([60_000, 100_000])
  })

  test('keeps what they have said since', async () => {
    await aFullAccount()
    const file = await backup(alice)
    await ok(alice, '/auth/me', { birthYear: 1985, weightUnit: 'kg' }, 'PATCH')
    await ok(alice, '/equipment', { items: [] }, 'PUT')
    await ok(alice, '/weigh-ins', { day: '2026-10-12', weightG: 80_000 })
    addsNothing(await bring(alice, file))
    expect((await backup(alice)).person).toMatchObject({
      birthYear: 1985,
      weightUnit: 'kg',
      equipment: { described: true, items: [] },
      weighIns: [{ weightG: 80_000 }],
    })
  })

  test('leaves a session in progress going', async () => {
    const plan = await planned(alice, 'Block', await exerciseOf(alice, 'Squat'))
    const lost = await trained(alice, plan)
    const file = await backup(alice)
    await ok(alice, `/sessions/${lost}`, undefined, 'DELETE')
    const going = await trained(alice, plan, { going: true })
    await bring(alice, file)
    expect(
      expectContract(WorkoutSession, (await alice.wire(`/sessions/${going}`)).body).endedAt,
    ).toBeNull()
  })
})

describe('an import of workouts only', () => {
  test('brings theirs and nothing of the person, from a file of everything', async () => {
    await aFullAccount()
    const summary = await bring(bob, await backup(alice), 'workouts')
    expect(summary).toMatchObject({
      holds: 'everything',
      workouts: { added: 2 },
      exercises: { added: 2 },
      sessions: { added: 0, there: 0 },
      favourites: { added: 0 },
      settings: [],
    })
    expect((await backup(bob)).person).toEqual({
      weightUnit: 'kg',
      birthYear: null,
      equipment: { described: false, items: [] },
      weighIns: [],
      notes: [],
      favourites: { exercises: [], workouts: [] },
      sessions: [],
      steps: [],
    })
  })

  test('leaves behind a shared workout only their training used', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const plan = await sharedPlan(coach, squadId)
    await trained(athlete, plan)
    const file = await backup(athlete)
    expect(await preview(bob, file, 'workouts')).toMatchObject({
      workouts: { added: 0 },
      exercises: { added: 0 },
    })
    // With the training, it is what the sessions followed.
    expect(await bring(bob, file)).toMatchObject({
      workouts: { added: 1 },
      exercises: { added: 1 },
      sessions: { added: 1 },
    })
  })
})

describe('an import', () => {
  const refused = async (file: unknown) => {
    const answer = await send(bob, '/import', { backup: file })
    expect(answer.status).toBe(422)
    return expectContract(ApiError, answer.body).error.message
  }

  test('is refused for a file that is no backup, or one from a newer cedo', async () => {
    expect(await refused({ hello: 1 })).toBe('That file is not a cedo backup.')
    expect(await refused('text')).toBe('That file is not a cedo backup.')
    expect(await refused({ ...v1, version: 2, more: [] })).toContain('Update this server')
  })

  test('is all of it or none: one bad thing in the file, and nothing is brought', async () => {
    const before = saying(await backup(bob))
    const [squat, plank] = v1.exercises
    const heavy = { ...squat, muscles: [{ muscle: 'quadriceps', loadPct: 60 }] }
    expect(await refused({ ...v1, exercises: [heavy, plank] })).toBe(
      'That backup is damaged, at exercises.0.muscles: Muscle loads must sum to 100, got 60',
    )
    // A series longer than any session's: said by the preview too, which is the same decision.
    const [first, second] = v1.person.sessions
    const sets = Array.from({ length: 1001 }, () => first?.sets[0])
    const long = { ...v1, person: { ...v1.person, sessions: [{ ...first, sets }, second] } }
    expect(await refused(long)).toBe('A series holds at most 1000 sets')
    expect((await send(bob, '/import/preview', { backup: long })).status).toBe(422)
    expect(saying(await backup(bob))).toEqual(before)
  })

  test('fails whole when the database refuses a late write', async () => {
    const before = saying(await backup(bob))
    const [first, ...others] = v1.person.sessions
    // The one character Postgres keeps in no text: past every check, once the workouts are written.
    const sessions = [{ ...first, notes: `Easy${String.fromCodePoint(0)}` }, ...others]
    const changed = { ...v1, person: { ...v1.person, sessions } }
    const outcome = await importBackup(bob.caller, {
      backup: changed,
      contents: 'everything',
    }).then(
      () => 'imported',
      () => 'failed',
    )
    expect(outcome).toBe('failed')
    expect(saying(await backup(bob))).toEqual(before)
  })

  test('takes what a file says twice once, and keeps the order of sets logged in one instant', async () => {
    const [first, ...others] = v1.person.sessions
    const at = first?.sets[0]?.loggedAt
    const sets = [5, 4, 3, 2, 1].map((reps) =>
      Object.assign({ ...first?.sets[0] }, { reps, loggedAt: at }),
    )
    const sessions = [{ ...first, sets }, { ...first, key: 'again', sets }, ...others]
    const weighIns = [...v1.person.weighIns, ...v1.person.weighIns]
    const notes = [...v1.person.notes, ...v1.person.notes]
    const summary = await bring(bob, { ...v1, person: { ...v1.person, sessions, weighIns, notes } })
    expect(summary.sessions).toEqual({ added: v1.person.sessions.length, there: 1 })
    expect(summary.weighIns.added).toBe(v1.person.weighIns.length)
    expect(summary.notes.added).toBe(v1.person.notes.length)
    const brought = (await backup(bob)).person?.sessions.find(
      (s) => s.startedAt === first?.startedAt,
    )
    expect(brought?.sets.map((s) => s.reps)).toEqual([5, 4, 3, 2, 1])
  })

  test('refuses a date no database keeps', async () => {
    const [step] = v1.person.steps
    const steps = [{ ...step, takenAt: '0000-01-01T00:00:00Z' }]
    expect(await refused({ ...v1, person: { ...v1.person, steps } })).toContain('Before 1900')
  })

  test('stops at as many notes as anyone keeps, the oldest left out', async () => {
    for (let i = 0; i < NOTES_PER_ATHLETE - 1; i += 1)
      await ok(bob, '/notes', { text: `Note ${i}` })
    const summary = await bring(bob, v1)
    expect(summary.notes).toEqual({ added: 1, there: 0, noRoom: 1 })
    expect((await backup(bob)).person?.notes.map((n) => n.text)).toContain('Add a second squat day')
  })

  test('twice at once brings it once', async () => {
    const request = { backup: v1, contents: 'everything' as const }
    // Connections open first, so the two overlap rather than queue for one.
    await Promise.all(Array.from({ length: 10 }, async () => await bob.wire('/notes')))
    await Promise.all(
      Array.from({ length: 6 }, async () => await importBackup(bob.caller, request)),
    )
    expect(saying(await backup(bob))).toEqual(saying(Backup.parse(v1)))
  })

  test('costs the same number of statements for one workout and session as for four', async () => {
    const cost = async (file: Backup, user: TestUser) =>
      (
        await withQueryCount(
          async () => await importBackup(user.caller, { backup: file, contents: 'everything' }),
        )
      ).count
    const add = async (name: string) => {
      await trained(alice, await planned(alice, name, await exerciseOf(alice, name)))
    }
    await add('One')
    const one = await cost(await backup(alice), bob)
    for (const name of ['Two', 'Three', 'Four']) await add(name)
    expect(await cost(await backup(alice), await h.as('carol'))).toBe(one)
  })

  test('is refused signed out', async () => {
    for (const path of ['/import', '/import/preview'])
      expect(
        (await h.wire(path, { method: 'POST', body: JSON.stringify({ backup: v1 }) })).status,
      ).toBe(401)
  })
})
