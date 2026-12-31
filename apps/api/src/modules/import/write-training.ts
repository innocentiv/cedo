import type { Transaction } from '../../db/client.ts'
import type { Caller } from '../../plugins/auth.ts'
import { insertExercises } from '../exercise/write.ts'
import { addLinks } from '../media/write-links.ts'
import { pinAll } from '../ownable/write.ts'
import { insertSteps, retakeSteps } from '../progression/service.ts'
import { insertFinished } from '../session/write-imported.ts'
import { insertWorkouts } from '../workout/write-imported.ts'
import type { Decision } from './decide.ts'

/** What an import brings of plans and training, each thing after what it names. */
export async function writeTraining(
  tx: Transaction,
  caller: Caller,
  decision: Decision,
): Promise<void> {
  await addLinks(tx, caller, decision.links)
  await insertExercises(tx, caller, decision.exercises)
  await insertWorkouts(tx, caller, decision.workouts, decision.tracking)
  await pinAll(tx, 'exercise', caller, decision.pins.exercise)
  await pinAll(tx, 'workout', caller, decision.pins.workout)
  await insertFinished(tx, caller, decision.sessions)
  await insertSteps(tx, caller, decision.steps)
  await retakeSteps(tx, caller, decision.retake)
}
