import { describe, expect, test } from 'bun:test'
import { Backup, BackupQuery, backupFileName } from './backup.ts'
import v1 from './fixtures/backup-v1.json'

/** The file each version was made as is kept, and never edited: `version` is a promise (ADR-0036). */
describe('a backup', () => {
  test('of version 1 still reads, every field of it', () => {
    const read: unknown = Backup.parse(v1)
    expect(read).toEqual(v1)
  })

  test('of workouts only holds nobody', () => {
    expect(Backup.parse({ ...v1, person: null }).person).toBeNull()
  })

  test('is refused as another file, another version, or with something it does not know', () => {
    for (const change of [{ format: 'other' }, { version: 2 }, { version: 0 }, { extra: true }])
      expect(Backup.safeParse({ ...v1, ...change }).success).toBe(false)
  })

  const saying = (file: unknown): string[] =>
    (Backup.safeParse(file).error?.issues ?? []).map((i) => i.message)
  const [squat, plank] = v1.exercises
  const [first, second] = v1.person.sessions
  const [step] = v1.person.steps
  const withPerson = (change: object) => ({ ...v1, person: { ...v1.person, ...change } })

  test('is refused when two things have one key', () => {
    expect(saying({ ...v1, exercises: [squat, plank, squat] })).toEqual([
      'Two exercises have one key',
    ])
  })

  test('is refused when it names what it does not hold', () => {
    expect(saying({ ...v1, exercises: [squat] })).toEqual(['x2 is not among the exercises'])
    expect(saying(withPerson({ favourites: { exercises: [], workouts: ['w9'] } }))).toEqual([
      'w9 is not among the workouts',
    ])
    expect(saying(withPerson({ sessions: [{ ...first, day: 'd9' }, second] }))).toEqual([
      'd9 is not among the days',
    ])
    expect(saying(withPerson({ steps: [{ ...step, entry: 'e9' }] }))).toEqual([
      'e9 is not among the plan entries',
    ])
    expect(saying(withPerson({ steps: [{ ...step, session: 's9' }] }))).toEqual([
      's9 is not among the sessions',
    ])
  })

  test('is of everything unless told, and its name says which it is', () => {
    expect(BackupQuery.parse({}).contents).toBe('everything')
    expect(BackupQuery.safeParse({ contents: 'photos' }).success).toBe(false)
    expect(backupFileName('everything', '2026-10-12')).toBe('cedo-backup-2026-10-12.json')
    expect(backupFileName('workouts', '2026-10-12')).toBe('cedo-workouts-2026-10-12.json')
  })
})
