import {
  BACKUP_MIME,
  Backup,
  type BackupQuery,
  EXPORT_MIME,
  type ExportKind,
  type ExportQuery,
  backupFileName,
  exportFileName,
} from '@cedo/contract'
import type { Training } from '../coaching/training.ts'
import { trainingLog } from '../session/training-log.ts'
import { athleteFileSheets, athleteFileTable } from './athlete-file.ts'
import { makeBackup } from './backup.ts'
import { csvOf } from './csv.ts'
import { readAthleteFile } from './read-athlete-file.ts'
import { type ReaderTerms, type Table, clockIn, dayOf } from './table.ts'
import { sessionsTable, setsTable } from './training-log.ts'
import { xlsxOf } from './xlsx.ts'

/**
 * Exports (ADR-0036): the training log, or the athlete's file, as a file for reading elsewhere, in
 * the reader's own unit and time. Built whole in memory: tens of thousands of sets are a few
 * megabytes, for the moment it takes to send them.
 */

export interface ExportedFile {
  readonly name: string
  readonly mime: string
  readonly bytes: Uint8Array<ArrayBuffer>
}

/** A CSV holds one table and a workbook several, so each says which it has. */
function fileOf(
  kind: ExportKind,
  { format, timeZone }: ExportQuery,
  tables: { readonly csv: () => Table; readonly xlsx: () => readonly Table[] },
): ExportedFile {
  return {
    name: exportFileName(kind, format, dayOf(clockIn(timeZone)(new Date()))),
    mime: EXPORT_MIME[format],
    bytes: format === 'csv' ? csvOf(tables.csv()) : xlsxOf(tables.xlsx()),
  }
}

const termsOf = (training: Training, { timeZone }: ExportQuery): ReaderTerms => ({
  unit: training.reader.weightUnit,
  clock: clockIn(timeZone),
})

export async function exportTrainingLog(
  training: Training,
  query: ExportQuery,
): Promise<ExportedFile> {
  const sessions = await trainingLog(training)
  const terms = termsOf(training, query)
  const sets = () => setsTable(sessions, terms)
  return fileOf('training-log', query, {
    csv: sets,
    xlsx: () => [sets(), sessionsTable(sessions, terms)],
  })
}

export async function exportAthleteFile(
  training: Training,
  query: ExportQuery,
): Promise<ExportedFile> {
  const file = await readAthleteFile(training)
  const reader = { readerId: training.reader.userId, ...termsOf(training, query) }
  return fileOf('athlete-file', query, {
    csv: () => athleteFileTable(file, reader),
    xlsx: () => athleteFileSheets(file, reader),
  })
}

/** Their training and workouts as one file to import again: a backup, not for reading. */
export async function exportBackup(
  training: Training,
  { contents }: BackupQuery,
): Promise<ExportedFile> {
  // Read as an import will read it: one it would refuse is no backup, and must fail now, not then.
  const backup = Backup.parse(await makeBackup(training, contents))
  return {
    name: backupFileName(contents, backup.madeAt.slice(0, 10)),
    mime: BACKUP_MIME,
    bytes: new TextEncoder().encode(JSON.stringify(backup)),
  }
}
