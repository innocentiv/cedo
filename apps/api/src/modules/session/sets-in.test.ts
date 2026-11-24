import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'

/**
 * The hole the lint cannot see. It fences an import, and the stored `entry_id` is a column of a
 * table `session/` may import: a read of `setLogs.entryId` beside `setsIn` takes a set for one
 * answering an entry its reader has lost. The kept rest did, and ended a rest the phone was still
 * counting. This fails on the stored column named in `session/` outside the relation.
 *
 * It reads source, so it sees the column named off the table — not a whole row selected
 * (`select({ log: setLogs })`) and its `entryId` read off the result, nor the stored column that
 * `setsOf(training)` carries: a guard against the join written again, not a proof.
 */

const STORED = /\bsetLogs\s*(?:\.\s*entryId\b|\[\s*['"]entryId['"]\s*\])/u

describe('which entry a set answers is read through setsIn', () => {
  const root = new URL('.', import.meta.url).pathname
  const files = [...new Glob('**/*.ts').scanSync(root)].filter(
    (file) => !file.endsWith('.test.ts') && file !== 'sets-in.ts',
  )

  test('the scan reaches the files it is meant to guard', () => {
    for (const reader of ['service.ts', 'numbering.ts', 'rest.ts', 'write-session.ts'])
      expect(files).toContain(reader)
    expect(files).not.toContain('sets-in.ts')
  })

  test('it finds the stored column named off the table, either way it is written', async () => {
    expect(STORED.test('entryId: setLogs.entryId,')).toBe(true)
    expect(STORED.test("isNotNull(setLogs['entryId'])")).toBe(true)
    expect(STORED.test('entryId: sets.entryId,')).toBe(false)
    // And the one place it is read: the relation's own join.
    expect(STORED.test(await Bun.file(`${root}sets-in.ts`).text())).toBe(true)
  })

  test('every file', async () => {
    const offences: string[] = []
    for (const file of files) {
      if (STORED.test(await Bun.file(`${root}${file}`).text()))
        offences.push(`${file}: reads the stored entry_id; read setsIn(reader, session) instead`)
    }
    expect(offences).toEqual([])
  })
})
