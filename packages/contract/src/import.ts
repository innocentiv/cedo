import { z } from 'zod'
import { NOTES_PER_ATHLETE } from './athlete-note.ts'
import { BACKUP_FORMAT, BACKUP_VERSION, Backup, BackupContents, LeftOut } from './backup.ts'
import { MAX_UPLOAD_BYTES } from './media.ts'
import { counted, formatLongDay } from './week.ts'

const NOT_A_BACKUP = 'That file is not a cedo backup.'

/**
 * An import (GLOSSARY.md; ADR-0036): a backup brought into an account, its own or another. It only
 * adds, and it is previewed by the code that makes it, so what is promised is what is done.
 */

/**
 * Why a file cannot be sent at all, asked before it is read; null when it can. As large as an
 * upload may be: the API's request limit is that and a little more, for what goes round it.
 */
export const backupTooLarge = (bytes: number): string | null =>
  bytes > MAX_UPLOAD_BYTES
    ? `That file is too large to import: a backup can be up to ${String(Math.floor(MAX_UPLOAD_BYTES / 1024 / 1024))} MB.`
    : null

/**
 * A chosen file's text as an `ImportRequest`'s `backup`. Only whether it is JSON at all is said here:
 * the rest is the server's to say, whose version may be later than the app's.
 */
export function backupFromText(
  text: string,
): { readonly backup: unknown } | { readonly refused: string } {
  try {
    const backup: unknown = JSON.parse(text)
    return { backup }
  } catch {
    return { refused: NOT_A_BACKUP }
  }
}

/**
 * `POST /import/preview`, and `POST /import` with the same body. The file goes as it is: whether it
 * is a backup, and one this server can read, is `readBackup`'s to say in words.
 */
export const ImportRequest = z.strictObject({
  backup: z.unknown(),
  contents: BackupContents.default('everything'),
})
export type ImportRequest = z.output<typeof ImportRequest>

const Head = z.looseObject({ format: z.literal(BACKUP_FORMAT), version: z.int().positive() })

/** A backup read from a file's JSON, of any version so far — or why it is refused. */
export function readBackup(
  file: unknown,
): { readonly backup: Backup } | { readonly refused: string } {
  const head = Head.safeParse(file)
  if (!head.success) return { refused: NOT_A_BACKUP }
  if (head.data.version > BACKUP_VERSION)
    return { refused: 'That backup was made by a newer cedo. Update this server, then import it.' }
  const read = Backup.safeParse(file)
  if (read.success) return { backup: read.data }
  const [issue] = read.error.issues
  return { refused: damaged(issue?.path ?? [], issue?.message ?? '') }
}

/** What is wrong with a backup, and where: only one changed by hand, or cut short, has either. */
export const damaged = (path: readonly PropertyKey[], message: string): string =>
  `That backup is damaged${path.length === 0 ? '' : `, at ${path.map(String).join('.')}`}: ${message}`

const Count = z.int().nonnegative()
/** Of what the file holds: what the import adds, and what the account has already, left as it is. */
const Tally = z.object({ added: Count, there: Count })

/** What a person says once, so set by an import only where they have not. */
export const IMPORT_SETTINGS = ['weightUnit', 'birthYear', 'equipment'] as const
const SETTING_WORDS: Readonly<Record<(typeof IMPORT_SETTINGS)[number], string>> = {
  weightUnit: 'Your weight unit',
  birthYear: 'Your year of birth',
  equipment: 'Your equipment',
}

export const ImportSummary = z.object({
  /** When the backup was made, and what it holds: a file of workouts only has nobody in it. */
  madeAt: z.iso.datetime(),
  holds: BackupContents,
  sessions: Tally,
  workouts: Tally,
  exercises: Tally,
  weighIns: Tally,
  /** `noRoom`: those past `NOTES_PER_ATHLETE`, oldest first to go. */
  notes: Tally.extend({ noRoom: Count }),
  favourites: Tally,
  settings: z.array(z.enum(IMPORT_SETTINGS)),
  /** Workouts coming in beside one of the same name whose plan or notes are not the same. */
  beside: z.array(z.string()),
  /** Workouts here already whose targets are taken again, with the sessions coming in. */
  retaken: z.array(z.string()),
  leftOut: LeftOut,
})
export type ImportSummary = z.output<typeof ImportSummary>

const TALLIES = [
  ['sessions', 'session'],
  ['workouts', 'workout'],
  ['exercises', 'exercise'],
  ['weighIns', 'weigh-in'],
  ['notes', 'note'],
  ['favourites', 'favourite'],
] as const

/** What an import adds, a line each: `12 sessions`, `Your equipment`. None when it adds nothing. */
export const importAdds = (summary: ImportSummary): string[] => [
  ...TALLIES.flatMap(([kind, one]) =>
    summary[kind].added === 0 ? [] : [counted(summary[kind].added, one)],
  ),
  ...summary.settings.map((setting) => SETTING_WORDS[setting]),
]

/** What is here already and stays as it is: `3 sessions`, `1 workout`. */
export const importKeeps = (summary: ImportSummary): string[] =>
  TALLIES.flatMap(([kind, one]) =>
    summary[kind].there === 0 ? [] : [counted(summary[kind].there, one)],
  )

/** Which backup it is: `Made on Monday 12 October 2026`, in the reader's time. */
export function importMadeOn({ madeAt }: ImportSummary): string {
  const at = new Date(madeAt)
  return `Made on ${formatLongDay(at)} ${String(at.getFullYear())}`
}

/** What to know before importing, a sentence each. */
export function importWarnings({ beside, retaken, notes, leftOut }: ImportSummary): string[] {
  const missing = [
    ...(leftOut.photos === 0 ? [] : [counted(leftOut.photos, 'photo')]),
    ...(leftOut.sets === 0 ? [] : [counted(leftOut.sets, 'set')]),
    ...(leftOut.planEntries === 0 ? [] : [counted(leftOut.planEntries, 'planned exercise')]),
  ]
  return [
    ...beside.map(
      (name) => `You have a different ${name} already: the backup’s comes in beside it.`,
    ),
    ...retaken.map(
      (name) => `Your next targets in ${name} are worked out again, with the sessions it adds.`,
    ),
    ...(notes.noRoom === 0
      ? []
      : [
          `${counted(notes.noRoom, 'note does', 'notes do')} not fit: cedo keeps ${String(NOTES_PER_ATHLETE)}.`,
        ]),
    ...(missing.length === 0 ? [] : [`Left out when the backup was made: ${missing.join(', ')}.`]),
  ]
}
