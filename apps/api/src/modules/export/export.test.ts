import { beforeEach, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { EXPORT_MIME, Exercise, SetLog, Workout, WorkoutSession } from '@cedo/contract'
import { createApp } from '../../app.ts'
import { db, withQueryCount } from '../../db/client.ts'
import { setLogs, workoutSessions } from '../../db/schema.ts'
import { coachedSquad, ok } from '../../test/coaching.ts'
import { expectContract } from '../../test/contract.ts'
import { type TestApi, type TestUser, makeApi } from '../../test/harness.ts'
import { unzip } from '../../test/unzip.ts'
import { own } from '../coaching/training.ts'
import { exportTrainingLog } from './service.ts'

/** Exports (ADR-0036): whose rows they hold, and what each says. The files: ./files.test.ts. */

let h: TestApi
let alice: TestUser

beforeEach(async () => {
  h = await makeApi()
  alice = await h.as('alice')
})

/** A CSV's lines, its byte order mark dropped as decoding does: the header first. */
async function csv(user: TestUser, path: string): Promise<string[]> {
  const answer = await user.wire(`/export/${path}`)
  expect(answer.status).toBe(200)
  return String(answer.body).trimEnd().split('\r\n')
}

const exercise = async (user: TestUser, name: string) =>
  expectContract(
    Exercise,
    await ok(user, '/exercises', { name, muscles: [{ muscle: 'quadriceps', loadPct: 100 }] }),
  ).id

interface Done {
  readonly exerciseId: string
  readonly weightG?: number
  readonly reps?: number
  readonly reserve?: number
  readonly isWarmup?: boolean
}

/** A session of these sets, started when told and — unless it is still going — an hour long. */
async function trained(
  user: TestUser,
  sets: readonly Done[],
  { at = '2026-10-12T16:04:00Z', going = false, notes = '', plan = {} } = {},
): Promise<string> {
  const { id } = expectContract(WorkoutSession, await ok(user, '/sessions', plan))
  for (const set of sets) expectContract(SetLog, await ok(user, `/sessions/${id}/logs`, set))
  if (notes !== '') await ok(user, `/sessions/${id}`, { notes }, 'PATCH')
  if (going) return id
  await ok(user, `/sessions/${id}`, { endedAt: new Date().toISOString() }, 'PATCH')
  const startedAt = new Date(at)
  await db
    .update(workoutSessions)
    .set({ startedAt, endedAt: new Date(startedAt.getTime() + 3_600_000) })
    .where(eq(workoutSessions.id, id))
  return id
}

describe('the training log', () => {
  test('is a row a set, oldest session first, each set numbered within its exercise', async () => {
    const squat = await exercise(alice, 'Squat')
    const press = await exercise(alice, 'Press')
    await trained(alice, [{ exerciseId: squat, weightG: 62_500, reps: 5 }], {
      at: '2026-10-14T16:00:00Z',
      notes: 'Felt good, slept badly',
    })
    await trained(alice, [
      { exerciseId: squat, weightG: 40_000, reps: 8, isWarmup: true },
      { exerciseId: press, weightG: 30_000, reps: 10 },
      { exerciseId: squat, weightG: 60_000, reps: 5, reserve: 2 },
    ])

    expect(await csv(alice, 'training-log?format=csv&timeZone=Europe/Rome')).toEqual([
      'Date,Workout,Day,Exercise,Set,Kind,Weight (kg),Reps,Reps in reserve,Duration (s),Distance (m),Session notes',
      '2026-10-12 18:04,,,Squat,1,Warm-up,40,8,,,,',
      '2026-10-12 18:04,,,Press,1,Working,30,10,,,,',
      '2026-10-12 18:04,,,Squat,2,Working,60,5,2,,,',
      '2026-10-14 18:00,,,Squat,1,Working,62.5,5,,,,"Felt good, slept badly"',
    ])
  })

  test('leaves out a session in progress, and everyone else’s', async () => {
    const bob = await h.as('bob')
    await trained(bob, [{ exerciseId: await exercise(bob, 'Curl'), weightG: 10_000, reps: 5 }])
    await trained(alice, [{ exerciseId: await exercise(alice, 'Row'), weightG: 1000, reps: 5 }], {
      going: true,
    })
    expect(await csv(alice, 'training-log?format=csv')).toHaveLength(1)
    // The sessions are read apart from their sets, so their sheet has to say so too.
    const files = await workbook(alice, 'training-log?format=xlsx')
    expect(files.get('xl/worksheets/sheet2.xml')).not.toContain('<row r="2">')
  })

  test('says weights in the reader’s unit, and measures as they were taken', async () => {
    await ok(alice, '/auth/me', { weightUnit: 'lb' }, 'PATCH')
    const squat = await exercise(alice, 'Squat')
    const id = await trained(alice, [{ exerciseId: squat, weightG: 61_235, reps: 5 }])
    await db
      .update(setLogs)
      .set({ durationS: 90, distanceMm: 1_500_500 })
      .where(eq(setLogs.sessionId, id))
    const [header, row] = await csv(alice, 'training-log?format=csv')
    expect(header).toContain('Weight (lb)')
    expect(row).toBe('2026-10-12 16:04,,,Squat,1,Working,135,5,,90,1500.5,')
  })

  test('as a workbook, adds a row a session: warm-ups not counted, nor lifted', async () => {
    const plan = expectContract(Workout, await ok(alice, '/workouts', { name: 'Autumn block' }))
    const squat = await exercise(alice, 'Squat')
    await trained(
      alice,
      [
        { exerciseId: squat, weightG: 40_000, reps: 8, isWarmup: true },
        { exerciseId: squat, weightG: 60_000, reps: 5 },
      ],
      { plan: { workoutId: plan.id } },
    )

    const files = await workbook(alice, 'training-log?format=xlsx')
    expect(files.get('xl/worksheets/sheet1.xml')).toContain('Warm-up')
    const sessions = files.get('xl/worksheets/sheet2.xml') ?? ''
    expect(sessions).toContain('Autumn block')
    // One working set, 5 × 60 kg.
    expect(sessions).toContain('<c r="E2"><v>1</v></c><c r="F2"><v>300</v></c>')
    expect(sessions).not.toContain('<row r="3">')
  })

  test('costs the same number of reads for one session as for six', async () => {
    const squat = await exercise(alice, 'Squat')
    const reads = async () =>
      (
        await withQueryCount(
          async () =>
            await exportTrainingLog(own(alice.caller), { format: 'xlsx', timeZone: 'UTC' }),
        )
      ).count
    await trained(alice, [{ exerciseId: squat, weightG: 60_000, reps: 5 }])
    const one = await reads()
    for (let i = 0; i < 5; i += 1)
      await trained(alice, [{ exerciseId: squat, weightG: 60_000, reps: 5 }])
    expect(await reads()).toBe(one)
  })
})

/** An XLSX as its bytes, which the harness's `wire` would read as text. */
async function workbook(user: TestUser, path: string): Promise<Map<string, string>> {
  const answer = await createApp().handle(
    new Request(`http://localhost/export/${path}`, {
      headers: { authorization: `Bearer ${user.token}` },
    }),
  )
  expect(answer.headers.get('content-type')).toBe(EXPORT_MIME.xlsx)
  return unzip(new Uint8Array(await answer.arrayBuffer()))
}

describe('the athlete’s file', () => {
  const kept = async (user: TestUser) => {
    await ok(user, '/weigh-ins', { day: '2026-10-12', weightG: 82_400 })
    await ok(user, '/weigh-ins', { day: '2025-01-02', weightG: 80_000 })
    await ok(user, '/notes', { text: 'Left knee sore' })
    await ok(user, '/auth/me', { birthYear: 1990 }, 'PATCH')
    await ok(
      user,
      '/equipment',
      { items: [{ slug: 'dumbbells', weights: { stepG: 2000, minG: 2000, maxG: 30_000 } }] },
      'PUT',
    )
  }

  test('is everything kept about them, however old, each with its kind', async () => {
    await kept(alice)
    const [header, ...rows] = await csv(alice, 'athlete-file?format=csv')
    expect(header).toBe('Kind,Date,Bodyweight (kg),Details,By')
    expect(rows.slice(0, 2)).toEqual([
      'Weigh-in,2025-01-02,80,,You',
      'Weigh-in,2026-10-12,82.4,,You',
    ])
    expect(rows[2]).toMatch(/^Note,\d{4}-\d\d-\d\d \d\d:\d\d,,Left knee sore,You$/u)
    expect(rows[3]).toBe('Year of birth,,,1990,')
    expect(rows[4]).toStartWith('Equipment,,,')
    expect(rows[4]).toContain('from 2 kg to 30 kg, by 2 kg')
    expect(rows).toHaveLength(5)
  })

  test('as a workbook, is a sheet for each thing kept', async () => {
    await kept(alice)
    const files = await workbook(alice, 'athlete-file?format=xlsx')
    expect(files.get('xl/worksheets/sheet1.xml')).toContain('<v>82.4</v>')
    expect(files.get('xl/worksheets/sheet2.xml')).toContain('Left knee sore')
    expect(files.get('xl/worksheets/sheet3.xml')).toContain('<v>1990</v>')
  })

  test('says nothing of someone who has said nothing', async () => {
    expect(await csv(alice, 'athlete-file?format=csv')).toHaveLength(1)
  })

  test('is theirs alone: a coach exports their own, and says who wrote in an athlete’s', async () => {
    const { coach, athlete } = await coachedSquad(h)
    await ok(coach, `/athletes/${athlete.userId}/notes`, { text: 'Add a squat day' })
    expect(await csv(coach, 'athlete-file?format=csv')).toHaveLength(1)
    expect((await csv(athlete, 'athlete-file?format=csv'))[1]).toEndWith('Add a squat day,coach')
  })
})

describe('an export', () => {
  test('is a file to save, named for its day, that nothing on the way keeps', async () => {
    const { headers } = await alice.wire('/export/training-log?format=csv')
    expect(headers.get('content-type')).toBe(EXPORT_MIME.csv)
    expect(headers.get('content-disposition')).toMatch(
      /^attachment; filename="cedo-training-log-\d{4}-\d\d-\d\d\.csv"$/u,
    )
    expect(headers.get('cache-control')).toBe('private, no-store')
  })

  test('is refused signed out, and in a format or a time zone that is none', async () => {
    expect((await h.wire('/export/training-log?format=csv')).status).toBe(401)
    expect((await h.wire('/export/athlete-file?format=csv')).status).toBe(401)
    for (const query of ['', '?format=pdf', '?format=csv&timeZone=Mars/Olympus'])
      expect((await alice.wire(`/export/training-log${query}`)).status).toBe(422)
  })
})
