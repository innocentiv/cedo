import { type Backup, type ImportRequest, type ImportSummary, readBackup } from '@cedo/contract'
import { db } from '../../db/client.ts'
import { invalid } from '../../lib/error.ts'
import type { Caller } from '../../plugins/auth.ts'
import { decide } from './decide.ts'
import { readThere } from './read-there.ts'
import { writePerson } from './write-person.ts'
import { writeTraining } from './write-training.ts'

/**
 * Imports (ADR-0036): a backup brought into the caller's account. It only adds; `decide` says what,
 * and this reads for it and writes it. Always the caller's own account: nobody imports for another.
 */

function backupIn({ backup }: ImportRequest): Backup {
  const read = readBackup(backup)
  if ('refused' in read) throw invalid(read.refused)
  return read.backup
}

/** What importing it would do, and nothing done. */
export async function previewImport(
  caller: Caller,
  request: ImportRequest,
): Promise<ImportSummary> {
  const file = backupIn(request)
  const there = await readThere(db, caller, file, { lock: false })
  return decide(file, request.contents, there).summary
}

/**
 * All of it or none: one transaction, decided under the person's row lock on what is there then, not
 * when it was previewed.
 */
export async function importBackup(caller: Caller, request: ImportRequest): Promise<ImportSummary> {
  const file = backupIn(request)
  return await db.transaction(async (tx) => {
    const there = await readThere(tx, caller, file, { lock: true })
    const decision = decide(file, request.contents, there)
    // The person first: the unit they read weights in says what their equipment loads.
    const person = await writePerson(tx, caller, decision.about)
    await writeTraining(tx, person, decision)
    return decision.summary
  })
}
