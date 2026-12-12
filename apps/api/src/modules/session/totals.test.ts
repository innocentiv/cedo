import { beforeEach, describe, expect, test } from 'bun:test'
import {
  Exercise,
  GroupMembership,
  type MuscleSets,
  SessionDetail,
  Today,
  TrainingReview,
  Workout,
  WorkoutSession,
  WorkoutSessionSummary,
  WorkoutSummary,
  daysToMs,
  kgToG,
  page,
} from '@cedo/contract'
import { expectContract } from '../../test/contract.ts'
import { type TestApi, type TestUser, makeApi } from '../../test/harness.ts'

/**
 * What a session worked, per muscle (`muscleSets`): read the same on its history row and on its
 * own, counted from its working sets, and only of the exercises its reader can still see.
 */

let h: TestApi
let alice: TestUser
let bob: TestUser

beforeEach(async () => {
  h = await makeApi()
  alice = await h.as('alice')
  bob = await h.as('bob')
})

async function anExercise(user: TestUser, name: string, muscles: unknown[]): Promise<string> {
  const res = await user.wire('/exercises', {
    method: 'POST',
    body: JSON.stringify({ name, muscles }),
  })
  return expectContract(Exercise, res.body).id
}

/** Bob's crew, with Alice in it, holding one exercise of his: all quadriceps. */
async function bobsCrewWithAlice(): Promise<{ crewId: string; squatId: string }> {
  const group = await bob.wire('/groups', {
    method: 'POST',
    body: JSON.stringify({ name: 'Crew' }),
  })
  const crewId = expectContract(GroupMembership, group.body).id
  await bob.wire(`/groups/${crewId}/members`, {
    method: 'POST',
    body: JSON.stringify({ username: alice.username, role: 'editor' }),
  })
  const squatId = await anExercise(bob, 'Front Squat', [{ muscle: 'quadriceps', loadPct: 100 }])
  await bob.wire(`/exercises/${squatId}/transfer`, {
    method: 'POST',
    body: JSON.stringify({ toGroupId: crewId }),
  })
  return { crewId, squatId }
}

async function logSet(sessionId: string, set: Record<string, unknown>): Promise<void> {
  const res = await alice.wire(`/sessions/${sessionId}/logs`, {
    method: 'POST',
    body: JSON.stringify(set),
  })
  expect(res.status).toBe(200)
}

/** Both reads of Alice's one session: its history row, and the session on its own. */
async function readBoth(sessionId: string) {
  const listed = expectContract(page(WorkoutSessionSummary), (await alice.wire('/sessions')).body)
  const opened = expectContract(SessionDetail, (await alice.wire(`/sessions/${sessionId}`)).body)
  return { listed: listed.items[0]?.muscleSets, opened: opened.muscleSets }
}

describe('what a session worked', () => {
  test('each working set counts at each muscle’s share of it, most first; warm-ups do not', async () => {
    const { squatId } = await bobsCrewWithAlice()
    const benchId = await anExercise(alice, 'Bench Press', [
      { muscle: 'triceps_brachii', loadPct: 30 },
      { muscle: 'pectoralis_major', loadPct: 70 },
    ])
    const started = await alice.wire('/sessions', { method: 'POST', body: '{}' })
    const { id } = expectContract(WorkoutSession, started.body)
    await logSet(id, { exerciseId: benchId, weightG: kgToG(40), reps: 10, isWarmup: true })
    for (let set = 0; set < 3; set += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one set after another, as they are done.
      await logSet(id, { exerciseId: benchId, weightG: kgToG(80), reps: 5 })
    }
    await logSet(id, { exerciseId: squatId, weightG: kgToG(100), reps: 5 })
    await logSet(id, { exerciseId: squatId, weightG: kgToG(100), reps: 5 })

    const worked: MuscleSets[] = [
      { muscle: 'pectoralis_major', sets: 2.1 },
      { muscle: 'quadriceps', sets: 2 },
      { muscle: 'triceps_brachii', sets: 0.9 },
    ]
    expect(await readBoth(id)).toEqual({ listed: worked, opened: worked })
  })

  test('an exercise out of reach adds nothing: its muscles left with it', async () => {
    const { crewId, squatId } = await bobsCrewWithAlice()
    const benchId = await anExercise(alice, 'Bench Press', [
      { muscle: 'pectoralis_major', loadPct: 100 },
    ])
    const started = await alice.wire('/sessions', { method: 'POST', body: '{}' })
    const { id } = expectContract(WorkoutSession, started.body)
    await logSet(id, { exerciseId: benchId, weightG: kgToG(80), reps: 5 })
    await logSet(id, { exerciseId: squatId, weightG: kgToG(100), reps: 5 })
    const before: MuscleSets[] = [
      { muscle: 'pectoralis_major', sets: 1 },
      { muscle: 'quadriceps', sets: 1 },
    ]
    expect(await readBoth(id)).toEqual({ listed: before, opened: before })

    const removed = await bob.wire(`/groups/${crewId}/members/${alice.userId}`, {
      method: 'DELETE',
    })
    expect(removed.status).toBeLessThan(300)

    const after: MuscleSets[] = [{ muscle: 'pectoralis_major', sets: 1 }]
    expect(await readBoth(id)).toEqual({ listed: after, opened: after })
  })

  test('a session with no working sets worked nothing', async () => {
    const started = await alice.wire('/sessions', { method: 'POST', body: '{}' })
    const { id } = expectContract(WorkoutSession, started.body)
    const none: MuscleSets[] = []
    expect(await readBoth(id)).toEqual({ listed: none, opened: none })
  })
})

/**
 * The same muscles, read wherever else they are drawn: the week's strip, the next day and the
 * period's body map. An exercise out of reach leaves each of them, its muscles and its area with it.
 */
describe('what the rest of the app says was worked', () => {
  test('loses an exercise out of reach on Today, in the review and on the plan, as on the session', async () => {
    const { crewId, squatId } = await bobsCrewWithAlice()
    const benchId = await anExercise(alice, 'Bench Press', [
      { muscle: 'pectoralis_major', loadPct: 100 },
    ])
    const created = expectContract(
      Workout,
      (await alice.wire('/workouts', { method: 'POST', body: JSON.stringify({ name: 'Full' }) }))
        .body,
    )
    const entry = (exerciseId: string) => ({
      exerciseId,
      sets: [{ targetReps: 5, targetWeightG: kgToG(60) }],
    })
    const saved = await alice.wire(`/workouts/${created.id}/plan`, {
      method: 'PUT',
      body: JSON.stringify({ days: [{ name: 'A', entries: [entry(squatId), entry(benchId)] }] }),
    })
    const workout = expectContract(Workout, saved.body)
    const started = await alice.wire('/sessions', {
      method: 'POST',
      body: JSON.stringify({ workoutId: workout.id, dayId: workout.days[0]?.id }),
    })
    const { id } = expectContract(WorkoutSession, started.body)
    await logSet(id, { exerciseId: squatId, weightG: kgToG(100), reps: 5 })
    await logSet(id, { exerciseId: benchId, weightG: kgToG(80), reps: 5 })

    const read = async () => {
      const weekStart = encodeURIComponent(new Date(Date.now() - daysToMs(1)).toISOString())
      const today = expectContract(Today, (await alice.wire(`/today?weekStart=${weekStart}`)).body)
      const review = expectContract(TrainingReview, (await alice.wire('/review?weeks=4')).body)
      return {
        week: today.week.map((s) => s.muscleSets),
        entries: today.next?.entries.map((e) => [e.name, e.area]),
        next: today.next?.muscleSets,
        worked: review.muscleWork.worked,
        plan: [
          expectContract(page(WorkoutSummary), (await alice.wire('/workouts')).body).items[0]
            ?.muscleSets,
          expectContract(Workout, (await alice.wire(`/workouts/${workout.id}`)).body).muscleSets,
        ],
      }
    }
    const both: MuscleSets[] = [
      { muscle: 'pectoralis_major', sets: 1 },
      { muscle: 'quadriceps', sets: 1 },
    ]
    expect(await read()).toEqual({
      week: [both],
      entries: [
        ['Front Squat', 'legs'],
        ['Bench Press', 'chest'],
      ],
      next: both,
      worked: both,
      plan: [both, both],
    })

    const removed = await bob.wire(`/groups/${crewId}/members/${alice.userId}`, {
      method: 'DELETE',
    })
    expect(removed.status).toBeLessThan(300)

    const bench: MuscleSets[] = [{ muscle: 'pectoralis_major', sets: 1 }]
    expect(await read()).toEqual({
      week: [bench],
      entries: [['Bench Press', 'chest']],
      next: bench,
      worked: bench,
      plan: [bench, bench],
    })
  })
})
