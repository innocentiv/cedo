import { z } from 'zod'
import { BackupPerson } from './backup-person.ts'
import { BackupExercise, BackupWorkout } from './backup-plan.ts'
import { Timestamp } from './primitives.ts'

/**
 * A backup (GLOSSARY.md; ADR-0036): a person's training and workouts as one JSON file, to be
 * imported into another account or the same one. Base units and exact instants throughout, unlike an
 * export, which is for reading.
 *
 * `version` IS A PROMISE: every later cedo imports every earlier version. A change to the shape below
 * — a field more included, as the file is strict — is a new version, beside this one.
 */
export const BACKUP_VERSION = 1
export const BACKUP_FORMAT = 'cedo-backup'

/** What a backup carries: all of it, or only what says nothing about the person. */
export const BACKUP_CONTENTS = ['everything', 'workouts'] as const
export const BackupContents = z.enum(BACKUP_CONTENTS)
export type BackupContents = z.output<typeof BackupContents>

/** Each as a person chooses it. */
export const BACKUP_CONTENTS_LABELS: Readonly<Record<BackupContents, string>> = {
  everything: 'Everything',
  workouts: 'Workouts only',
}

export const BACKUP_MIME = 'application/json'

/** `GET /export/backup`. */
export const BackupQuery = z.strictObject({ contents: BackupContents.default('everything') })
export type BackupQuery = z.output<typeof BackupQuery>

/** `cedo-backup-2026-10-12.json`, or `cedo-workouts-…` for one that is safe to hand on. */
export const backupFileName = (contents: BackupContents, day: string): string =>
  `cedo-${contents === 'everything' ? 'backup' : 'workouts'}-${day}.json`

const Count = z.int().nonnegative()

/** What the account had that a backup does not, counted, so an import can say so. */
export const LeftOut = z.strictObject({
  photos: Count,
  /** Of exercises the person could no longer see: a set, and a plan's entry, need theirs. */
  sets: Count,
  planEntries: Count,
})

const BackupFile = z.strictObject({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  madeAt: Timestamp,
  leftOut: LeftOut,
  exercises: z.array(BackupExercise),
  workouts: z.array(BackupWorkout),
  /** Null in a backup of workouts only. */
  person: BackupPerson.nullable(),
})

/** Every key once, and every mention of one naming something in the file. */
export const Backup = BackupFile.superRefine((file, ctx) => {
  const { exercises, workouts, person } = file
  const days = workouts.flatMap((w) => w.days)
  const entries = days.flatMap((d) => d.entries)
  const sessions = person?.sessions ?? []
  const steps = person?.steps ?? []
  const done = sessions.flatMap((s) => s.sets)

  const check = (
    what: string,
    keyed: readonly { readonly key: string }[],
    mentions: readonly (string | null | undefined)[],
  ): void => {
    const keys = new Set(keyed.map((k) => k.key))
    if (keys.size !== keyed.length)
      ctx.addIssue({ code: 'custom', message: `Two ${what} have one key` })
    const missing = mentions.find((key) => typeof key === 'string' && !keys.has(key))
    if (missing !== undefined)
      ctx.addIssue({ code: 'custom', message: `${String(missing)} is not among the ${what}` })
  }
  check('exercises', exercises, [
    ...entries.map((e) => e.exercise),
    ...done.map((s) => s.exercise),
    ...(person?.favourites.exercises ?? []),
  ])
  check('workouts', workouts, [
    ...sessions.map((s) => s.workout),
    ...(person?.favourites.workouts ?? []),
  ])
  check(
    'days',
    days,
    sessions.map((s) => s.day),
  )
  check('plan entries', entries, [...done.map((s) => s.entry), ...steps.map((s) => s.entry)])
  check(
    'sessions',
    sessions,
    steps.map((s) => s.session),
  )
})
export type Backup = z.output<typeof Backup>
