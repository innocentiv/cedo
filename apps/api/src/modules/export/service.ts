import {
  type ExportFormat,
  type ExportKind,
  type ExportQuery,
  exportFileName,
} from '@cedo/contract'
import type { Training } from '../coaching/training.ts'
import { trainingLog } from '../session/training-log.ts'
import { athleteFileSheets, athleteFileTable } from './athlete-file.ts'
import { csvOf } from './csv.ts'
import { readAthleteFile } from './read-athlete-file.ts'
import { type Table, clockIn, dayOf } from './table.ts'
import { sessionsTable, setsTable } from './training-log.ts'
import { xlsxOf } from './xlsx.ts'

/**
 * Exports (ADR-0036): the training log, or the athlete's file, as a file for reading elsewhere, in
 * the reader's own unit and time. Built whole in memory: tens of thousands of sets are a few
 * megabytes, for the moment it takes to send them.
 */

export interface ExportedFile {
  readonly name: string
  readonly format: ExportFormat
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
    format,
    bytes: format === 'csv' ? csvOf(tables.csv()) : xlsxOf(tables.xlsx()),
  }
}

export async function exportTrainingLog(
  training: Training,
  query: ExportQuery,
): Promise<ExportedFile> {
  const sessions = await trainingLog(training)
  const unit = training.reader.weightUnit
  const clock = clockIn(query.timeZone)
  const sets = () => setsTable(sessions, unit, clock)
  return fileOf('training-log', query, {
    csv: sets,
    xlsx: () => [sets(), sessionsTable(sessions, unit, clock)],
  })
}

export async function exportAthleteFile(
  training: Training,
  query: ExportQuery,
): Promise<ExportedFile> {
  const file = await readAthleteFile(training)
  const as = {
    readerId: training.reader.userId,
    unit: training.reader.weightUnit,
    clock: clockIn(query.timeZone),
  }
  return fileOf('athlete-file', query, {
    csv: () => athleteFileTable(file, as),
    xlsx: () => athleteFileSheets(file, as),
  })
}
