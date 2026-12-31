import {
  Exercise,
  type ExerciseCreateRequestInput,
  SetLog,
  Workout,
  WorkoutSession,
} from '@cedo/contract'
import { ok } from './coaching.ts'
import { expectContract } from './contract.ts'
import type { TestUser } from './harness.ts'

/** Someone with a plan and training done on it, made over HTTP as the app does — for backups. */

export const exerciseOf = async (
  user: TestUser,
  name: string,
  more: Partial<ExerciseCreateRequestInput> = {},
): Promise<string> =>
  expectContract(
    Exercise,
    await ok(user, '/exercises', {
      name,
      muscles: [{ muscle: 'quadriceps', loadPct: 100 }],
      ...more,
    }),
  ).id

/** A workout of one day, one linear entry: a warm-up, then 5 × `weightG`. */
export async function planned(user: TestUser, name: string, exerciseId: string, weightG = 60_000) {
  const { id } = expectContract(Workout, await ok(user, '/workouts', { name, notes: 'Slowly' }))
  return { workoutId: id, exerciseId, ...(await replanned(user, id, exerciseId, weightG)) }
}
export type Planned = Awaited<ReturnType<typeof planned>>

/** That plan written over a workout's, its day and entry new. */
export async function replanned(
  user: TestUser,
  workoutId: string,
  exerciseId: string,
  weightG: number,
) {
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
              { targetReps: 5, targetWeightG: weightG },
            ],
          },
        ],
      },
    ],
  }
  const saved = expectContract(Workout, await ok(user, `/workouts/${workoutId}/plan`, plan, 'PUT'))
  const [day] = saved.days
  const [entry] = day?.entries ?? []
  if (day === undefined || entry === undefined) throw new Error('the plan did not save')
  return { dayId: day.id, entryId: entry.id }
}

/** Trained as planned, its warm-up and its working set — or short of it, at `reps` × `weightG`. */
export async function trained(
  user: TestUser,
  plan: Planned,
  { going = false, weightG = 60_000, reps = 5 } = {},
): Promise<string> {
  const { workoutId, dayId, entryId, exerciseId } = plan
  const { id } = expectContract(WorkoutSession, await ok(user, '/sessions', { workoutId, dayId }))
  for (const set of [
    { weightG: 40_000, reps: 8, isWarmup: true },
    { weightG, reps },
  ])
    // oxlint-disable-next-line no-await-in-loop -- in order: the server numbers them as they come.
    expectContract(SetLog, await ok(user, `/sessions/${id}/logs`, { exerciseId, entryId, ...set }))
  if (!going) await ok(user, `/sessions/${id}`, { endedAt: new Date().toISOString() }, 'PATCH')
  return id
}
