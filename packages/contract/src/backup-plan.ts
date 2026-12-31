import { z } from 'zod'
import { ExerciseDefinition } from './exercise.ts'
import { MediaCreateLink } from './media.ts'
import { WorkoutDayInput, WorkoutEntryInput } from './plan-input.ts'
import { WorkoutCreate } from './workout.ts'

/** What a backup (`backup.ts`) holds of exercises and workouts: nothing that says whose they are. */

/**
 * What one part of a file calls another: `x3`, the third exercise. Local to the file, never a
 * database id — that means nothing on another instance, and is not to be trusted on this one.
 */
export const Key = z.string().min(1).max(32)

/** Whether it was the person's own, or a shared one their training used or they pinned. */
const own = z.boolean()

export const BackupExercise = ExerciseDefinition.extend({
  key: Key,
  own,
  /** Its links; an uploaded photo is left out (`leftOut.photos`). */
  videos: z.array(z.strictObject({ url: z.url(), title: MediaCreateLink.shape.title })),
})
export type BackupExercise = z.output<typeof BackupExercise>

const { supersetGroup, restSeconds, cue, progression, sets } = WorkoutEntryInput.shape

export const BackupWorkout = z.strictObject({
  key: Key,
  own,
  ...WorkoutCreate.shape,
  days: z.array(
    z.strictObject({
      key: Key,
      name: WorkoutDayInput.shape.name,
      entries: z.array(
        z.strictObject({
          key: Key,
          exercise: Key,
          supersetGroup,
          restSeconds,
          cue,
          progression,
          sets,
        }),
      ),
    }),
  ),
})
export type BackupWorkout = z.output<typeof BackupWorkout>
