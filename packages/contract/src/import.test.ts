import { describe, expect, test } from 'bun:test'
import { BACKUP_VERSION } from './backup.ts'
import v1 from './fixtures/backup-v1.json'
import {
  type ImportSummary,
  backupFromText,
  backupTooLarge,
  damaged,
  importAdds,
  importKeeps,
  importMadeOn,
  importWarnings,
  readBackup,
} from './import.ts'

const NOTHING: ImportSummary = {
  madeAt: '2026-10-12T08:00:00.000Z',
  holds: 'everything',
  sessions: { added: 0, there: 0 },
  workouts: { added: 0, there: 0 },
  exercises: { added: 0, there: 0 },
  weighIns: { added: 0, there: 0 },
  notes: { added: 0, there: 0, noRoom: 0 },
  favourites: { added: 0, there: 0 },
  settings: [],
  beside: [],
  retaken: [],
  leftOut: { photos: 0, sets: 0, planEntries: 0 },
}

describe('a file is read', () => {
  test('when it is a backup of a version so far', () => {
    expect(readBackup(v1)).toHaveProperty('backup')
  })

  test('or refused in words: not a backup, a later one, or damaged and where', () => {
    const newer = 'That backup was made by a newer cedo. Update this server, then import it.'
    for (const file of [null, 'text', [], {}, { ...v1, format: 'other' }])
      expect(readBackup(file)).toEqual({ refused: 'That file is not a cedo backup.' })
    expect(readBackup({ ...v1, version: BACKUP_VERSION + 1, more: 1 })).toEqual({ refused: newer })
    const damagedAt = readBackup({ ...v1, workouts: 3 })
    expect('refused' in damagedAt ? damagedAt.refused : '').toStartWith(
      'That backup is damaged, at workouts:',
    )
    expect(damaged([], 'Two days have one key')).toBe(
      'That backup is damaged: Two days have one key',
    )
  })

  test('refused when a session ends before it starts, or a step judges nothing', () => {
    const { person } = v1
    const [session] = person.sessions
    const [step] = person.steps
    const early = { ...session, endedAt: '2001-01-01T00:00:00.000Z' }
    for (const changed of [
      { ...person, sessions: [early, ...person.sessions.slice(1)] },
      { ...person, steps: [{ ...step, kind: 'session', session: null }] },
    ])
      expect(readBackup({ ...v1, person: changed })).toHaveProperty('refused')
  })
})

describe('a chosen file is sent', () => {
  test('unless it is larger than the API takes', () => {
    expect(backupTooLarge(12 * 1024 * 1024)).toBeNull()
    expect(backupTooLarge(12 * 1024 * 1024 + 1)).toBe(
      'That file is too large to import: a backup can be up to 12 MB.',
    )
  })

  test('unless it is not JSON: what else is wrong is the server’s to say', () => {
    expect(backupFromText('{"hello":1}')).toEqual({ backup: { hello: 1 } })
    expect(backupFromText('Date,Workout')).toEqual({ refused: 'That file is not a cedo backup.' })
  })
})

describe('an import is said', () => {
  test('by the day its backup was made', () => {
    expect(importMadeOn({ ...NOTHING, madeAt: '2026-10-12T12:00:00.000Z' })).toBe(
      'Made on Monday 12 October 2026',
    )
  })

  test('as what it adds, a line each, and nothing when it adds nothing', () => {
    expect(importAdds(NOTHING)).toEqual([])
    expect(
      importAdds({
        ...NOTHING,
        sessions: { added: 12, there: 3 },
        weighIns: { added: 1, there: 0 },
        settings: ['equipment'],
      }),
    ).toEqual(['12 sessions', '1 weigh-in', 'Your equipment'])
  })

  test('with what is there already', () => {
    expect(importKeeps(NOTHING)).toEqual([])
    expect(
      importKeeps({
        ...NOTHING,
        sessions: { added: 12, there: 3 },
        workouts: { added: 0, there: 1 },
      }),
    ).toEqual(['3 sessions', '1 workout'])
  })

  test('with what to know first', () => {
    expect(importWarnings(NOTHING)).toEqual([])
    expect(
      importWarnings({
        ...NOTHING,
        beside: ['Autumn block'],
        retaken: ['Winter block'],
        notes: { added: 0, there: 0, noRoom: 1 },
        leftOut: { photos: 1, sets: 2, planEntries: 0 },
      }),
    ).toEqual([
      'You have a different Autumn block already: the backup’s comes in beside it.',
      'Your next targets in Winter block are worked out again, with the sessions it adds.',
      '1 note does not fit: cedo keeps 100.',
      'Left out when the backup was made: 1 photo, 2 sets.',
    ])
  })
})
