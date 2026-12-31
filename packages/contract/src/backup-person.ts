import { z } from 'zod'
import { Against, STEP_KINDS } from './against.ts'
import { AthleteEquipment } from './athlete-equipment.ts'
import { AthleteNoteInput } from './athlete-note.ts'
import { Key } from './backup-plan.ts'
import { LoggedDistanceMm, LoggedDurationS, LoggedReps, LoggedWeightG } from './measurement.ts'
import { Timestamp } from './primitives.ts'
import { Held, SetTarget } from './progression.ts'
import { Reserve } from './rpe.ts'
import { WeightUnit } from './units.ts'

/** What a backup (`backup.ts`) holds of its person: their training, and what is kept about them. */

/** A finished session: a person has one at a time, so the instant it started says which it is. */
const BackupSession = z.strictObject({
  key: Key,
  startedAt: Timestamp,
  endedAt: Timestamp,
  notes: z.string().nullable(),
  /** The workout and day it followed; null without one, or once out of the person's reach. */
  workout: Key.nullable(),
  day: Key.nullable(),
  /** In the order done, which is what numbers them. */
  sets: z.array(
    z.strictObject({
      exercise: Key,
      /** The plan entry it counts toward; null for none. */
      entry: Key.nullable(),
      isWarmup: z.boolean(),
      weightG: LoggedWeightG.nullable(),
      reps: LoggedReps.nullable(),
      reserve: Reserve.nullable(),
      durationS: LoggedDurationS.nullable(),
      distanceMm: LoggedDistanceMm.nullable(),
      loggedAt: Timestamp,
    }),
  ),
})
export type BackupSession = z.output<typeof BackupSession>

/** A step (GLOSSARY.md) as it was taken: one set by hand cannot be worked out again. */
const BackupStep = z.strictObject({
  entry: Key,
  /** The session it judged; null for one set by hand. */
  session: Key.nullable(),
  kind: z.enum(STEP_KINDS),
  takenAt: Timestamp,
  from: SetTarget,
  target: SetTarget,
  held: Held.nullable(),
  streak: z.int().nonnegative(),
  against: Against,
})
export type BackupStep = z.output<typeof BackupStep>

/** Whether the person wrote it themselves. Nobody else is named in a backup. */
const byThem = z.boolean()

/** What says something of the person: absent whole from a backup of workouts only. */
export const BackupPerson = z.strictObject({
  weightUnit: WeightUnit,
  birthYear: z.int().nullable(),
  equipment: AthleteEquipment,
  weighIns: z.array(z.strictObject({ day: z.iso.date(), weightG: z.int().positive(), byThem })),
  notes: z.array(
    z.strictObject({
      text: AthleteNoteInput.shape.text,
      writtenAt: Timestamp,
      editedAt: Timestamp.nullable(),
      byThem,
    }),
  ),
  favourites: z.strictObject({ exercises: z.array(Key), workouts: z.array(Key) }),
  sessions: z.array(BackupSession),
  steps: z.array(BackupStep),
})
export type BackupPerson = z.output<typeof BackupPerson>
