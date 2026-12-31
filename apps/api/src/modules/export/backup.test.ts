import { beforeEach, describe, expect, test } from 'bun:test'
import {
  BACKUP_MIME,
  Backup,
  type BackupContents,
  Exercise,
  Media,
  SetLog,
  Workout,
  WorkoutSession,
} from '@cedo/contract'
import { withQueryCount } from '../../db/client.ts'
import { coachedSquad, ok } from '../../test/coaching.ts'
import { expectContract } from '../../test/contract.ts'
import { type TestApi, type TestUser, makeApi } from '../../test/harness.ts'
import { own } from '../coaching/training.ts'
import { makeBackup } from './backup.ts'

/** Backups (ADR-0036): what one carries of a person, and what it never does. */

let h: TestApi
let alice: TestUser

beforeEach(async () => {
  h = await makeApi()
  alice = await h.as('alice')
})

const backup = async (user: TestUser, contents: BackupContents = 'everything'): Promise<Backup> =>
  expectContract(Backup, (await user.wire(`/export/backup?contents=${contents}`)).body)

const exercise = async (user: TestUser, name: string, more = {}) =>
  expectContract(
    Exercise,
    await ok(user, '/exercises', {
      name,
      muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
      ...more,
    }),
  ).id

/** A workout of one day, one linear entry: a warm-up, then 5 × 60 kg. */
async function planned(user: TestUser, name: string, exerciseId: string) {
  const { id } = expectContract(Workout, await ok(user, '/workouts', { name, notes: 'Slowly' }))
  const plan = {
    days: [
      {
        name: 'Lower',
        entries: [
          {
            exerciseId,
            cue: 'Brace first',
            progression: { kind: 'linear', incrementG: 2500, afterSuccesses: 1 },
            sets: [
              { targetReps: 8, targetWeightG: 40_000, isWarmup: true },
              { targetReps: 5, targetWeightG: 60_000 },
            ],
          },
        ],
      },
    ],
  }
  const saved = expectContract(Workout, await ok(user, `/workouts/${id}/plan`, plan, 'PUT'))
  const [day] = saved.days
  const [entry] = day?.entries ?? []
  if (day === undefined || entry === undefined) throw new Error('the plan did not save')
  return { workoutId: id, dayId: day.id, entryId: entry.id, exerciseId }
}
type Planned = Awaited<ReturnType<typeof planned>>

/** Trained as planned, its warm-up and its working set met. */
async function trained(user: TestUser, plan: Planned, { going = false } = {}): Promise<string> {
  const { workoutId, dayId, entryId, exerciseId } = plan
  const { id } = expectContract(WorkoutSession, await ok(user, '/sessions', { workoutId, dayId }))
  for (const set of [
    { weightG: 40_000, reps: 8, isWarmup: true },
    { weightG: 60_000, reps: 5 },
  ])
    expectContract(SetLog, await ok(user, `/sessions/${id}/logs`, { exerciseId, entryId, ...set }))
  if (!going) await ok(user, `/sessions/${id}`, { endedAt: new Date().toISOString() }, 'PATCH')
  return id
}

describe('a backup of everything', () => {
  test('is the plan, the sessions done on it and the steps they took, each naming the other', async () => {
    const link = expectContract(
      Media,
      await ok(alice, '/media/link', { url: 'https://youtu.be/aaaaaaaaaaa', title: 'How' }),
    )
    const squat = await exercise(alice, 'Squat', { mediaIds: [link.id] })
    const plan = await planned(alice, 'Autumn block', squat)
    await trained(alice, plan)
    await ok(
      alice,
      `/workouts/${plan.workoutId}/entries/${plan.entryId}/target`,
      { weightG: 70_000 },
      'PUT',
    )

    const file = await backup(alice)
    expect(file.exercises).toMatchObject([
      {
        key: 'x1',
        own: true,
        name: 'Squat',
        muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
        videos: [{ url: 'https://youtu.be/aaaaaaaaaaa', title: 'How' }],
      },
    ])
    expect(file.workouts).toMatchObject([
      {
        key: 'w1',
        own: true,
        name: 'Autumn block',
        notes: 'Slowly',
        days: [
          {
            key: 'd1',
            name: 'Lower',
            entries: [
              {
                key: 'e1',
                exercise: 'x1',
                cue: 'Brace first',
                progression: { kind: 'linear', incrementG: 2500, afterSuccesses: 1 },
                sets: [
                  { targetReps: 8, targetWeightG: 40_000, isWarmup: true },
                  { targetReps: 5, targetWeightG: 60_000, isWarmup: false },
                ],
              },
            ],
          },
        ],
      },
    ])
    expect(file.person?.sessions).toMatchObject([
      {
        key: 's1',
        workout: 'w1',
        day: 'd1',
        sets: [
          { exercise: 'x1', entry: 'e1', isWarmup: true, weightG: 40_000, reps: 8 },
          { exercise: 'x1', entry: 'e1', isWarmup: false, weightG: 60_000, reps: 5 },
        ],
      },
    ])
    expect(file.person?.steps).toMatchObject([
      { entry: 'e1', session: 's1', kind: 'session', target: { weightG: 62_500 } },
      { entry: 'e1', session: null, kind: 'by_hand', target: { weightG: 70_000 } },
    ])
  })

  test('is what is kept about them, and what they pinned', async () => {
    await ok(alice, '/weigh-ins', { day: '2026-10-12', weightG: 82_400 })
    await ok(alice, '/notes', { text: 'Left knee sore' })
    await ok(alice, '/auth/me', { birthYear: 1990, weightUnit: 'lb' }, 'PATCH')
    await ok(alice, '/equipment', { items: [{ slug: 'rack', weights: null }] }, 'PUT')
    const squat = await exercise(alice, 'Squat')
    await exercise(alice, 'Bench')
    await ok(alice, `/exercises/${squat}/favourite`, {}, 'PUT')

    const { person } = await backup(alice)
    expect(person).toMatchObject({
      weightUnit: 'lb',
      birthYear: 1990,
      equipment: { described: true, items: [{ slug: 'rack', weights: null }] },
      weighIns: [{ day: '2026-10-12', weightG: 82_400, byThem: true }],
      notes: [{ text: 'Left knee sore', editedAt: null, byThem: true }],
      // By name, so the bench is x1.
      favourites: { exercises: ['x2'], workouts: [] },
    })
  })

  test('holds no database id, and names nobody: a coach’s note says only that it was not theirs', async () => {
    const { coach, athlete } = await coachedSquad(h)
    await ok(coach, `/athletes/${athlete.userId}/notes`, { text: 'Add a squat day' })
    await trained(athlete, await planned(athlete, 'Block', await exercise(athlete, 'Squat')))
    const file = await backup(athlete)
    expect(file.person?.notes).toMatchObject([{ text: 'Add a squat day', byThem: false }])
    const text = JSON.stringify(file)
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/u)
    expect(text).not.toContain(coach.username)
    expect(text).not.toContain(athlete.username)
  })

  test('leaves out a session in progress, and everyone else’s', async () => {
    const bob = await h.as('bob')
    await trained(bob, await planned(bob, 'Bob’s', await exercise(bob, 'Curl')))
    await trained(alice, await planned(alice, 'Hers', await exercise(alice, 'Row')), {
      going: true,
    })
    const file = await backup(alice)
    expect(file.person?.sessions).toEqual([])
    expect(file.person?.steps).toEqual([])
    expect(file.workouts.map((w) => w.name)).toEqual(['Hers'])
    expect(file.exercises.map((e) => e.name)).toEqual(['Row'])
  })

  test('carries a shared workout they trained on, and counts what they can no longer see', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const press = await exercise(coach, 'Press')
    await exercise(coach, 'Never used')
    const plan = await planned(coach, 'Squad block', press)
    await ok(coach, `/exercises/${press}/transfer`, { toGroupId: squadId })
    await ok(coach, `/workouts/${plan.workoutId}/transfer`, { toGroupId: squadId })
    await trained(athlete, plan)
    // The coach's own target on the plan they share: nobody's business but the coach's.
    const { workoutId, entryId } = plan
    const path = `/workouts/${workoutId}/entries/${entryId}/target`
    await ok(coach, path, { weightG: 100_000 }, 'PUT')
    // Her own plan, around the group's exercise.
    await planned(athlete, 'Hers', press)

    const before = await backup(athlete)
    expect(before.exercises).toMatchObject([{ name: 'Press', own: false }])
    expect(before.workouts).toMatchObject([
      { name: 'Hers', own: true },
      { name: 'Squad block', own: false },
    ])
    expect(before.leftOut).toEqual({ photos: 0, sets: 0, planEntries: 0 })
    expect(before.person?.steps).toMatchObject([{ kind: 'session', session: 's1' }])

    await ok(coach, `/groups/${squadId}/members/${athlete.userId}`, undefined, 'DELETE')
    const after = await backup(athlete)
    expect(after.exercises).toEqual([])
    expect(after.workouts).toMatchObject([{ name: 'Hers', days: [{ entries: [] }] }])
    expect(after.person?.sessions).toMatchObject([{ workout: null, day: null, sets: [] }])
    expect(after.person?.steps).toEqual([])
    expect(after.leftOut).toEqual({ photos: 0, sets: 2, planEntries: 1 })
  })

  test('costs the same number of reads for one workout and session as for four', async () => {
    const reads = async () =>
      (await withQueryCount(async () => await makeBackup(own(alice.caller), 'everything'))).count
    const add = async (name: string) => {
      await trained(alice, await planned(alice, name, await exercise(alice, name)))
    }
    await add('One')
    const one = await reads()
    for (const name of ['Two', 'Three', 'Four']) await add(name)
    expect(await reads()).toBe(one)
  })
})

describe('a backup of workouts only', () => {
  test('is their workouts and exercises, and nothing about them', async () => {
    const squat = await exercise(alice, 'Squat')
    await trained(alice, await planned(alice, 'Autumn block', squat))
    await ok(alice, `/exercises/${squat}/favourite`, {}, 'PUT')
    await ok(alice, '/notes', { text: 'Left knee sore' })

    const file = await backup(alice, 'workouts')
    expect(file.person).toBeNull()
    expect(file.workouts.map((w) => w.name)).toEqual(['Autumn block'])
    expect(file.exercises.map((e) => e.name)).toEqual(['Squat'])
    expect(file.leftOut).toEqual({ photos: 0, sets: 0, planEntries: 0 })
  })

  test('leaves out a shared exercise they pinned or trained but plan nothing with', async () => {
    const { coach, athlete, squadId } = await coachedSquad(h)
    const press = await exercise(coach, 'Press')
    await ok(coach, `/exercises/${press}/transfer`, { toGroupId: squadId })
    await ok(athlete, `/exercises/${press}/favourite`, {}, 'PUT')
    expect((await backup(athlete, 'workouts')).exercises).toEqual([])
    expect((await backup(athlete)).exercises).toMatchObject([{ name: 'Press', own: false }])
  })
})

describe('the backup file', () => {
  test('is saved, named for its contents and day, and kept by nothing on the way', async () => {
    const { headers } = await alice.wire('/export/backup')
    expect(headers.get('content-type')).toBe(BACKUP_MIME)
    expect(headers.get('content-disposition')).toMatch(
      /^attachment; filename="cedo-backup-\d{4}-\d\d-\d\d\.json"$/u,
    )
    expect(headers.get('cache-control')).toBe('private, no-store')
    const only = await alice.wire('/export/backup?contents=workouts')
    expect(only.headers.get('content-disposition')).toContain('cedo-workouts-')
  })

  test('is refused signed out, and with contents that are none', async () => {
    expect((await h.wire('/export/backup')).status).toBe(401)
    expect((await alice.wire('/export/backup?contents=photos')).status).toBe(422)
  })
})
