import { z } from 'zod'

/**
 * Exports (GLOSSARY.md; ADR-0036): a person's training log, or their athlete's file, as a table to
 * read somewhere else — in their own weight unit, and their own time. Never brought back in: that is
 * a backup.
 */

/** What can be exported, by the last part of its route: `GET /export/training-log`. */
export type ExportKind = 'training-log' | 'athlete-file'

/**
 * XLSX for spreadsheets, whose typed cells every locale reads right, so offered first; CSV for
 * programs.
 */
export const EXPORT_FORMATS = ['xlsx', 'csv'] as const
export const ExportFormat = z.enum(EXPORT_FORMATS)
export type ExportFormat = z.output<typeof ExportFormat>

/** Each format as a person chooses it, and as a file says what it is. */
export const EXPORT_FORMAT_LABELS: Readonly<Record<ExportFormat, string>> = {
  xlsx: 'Excel',
  csv: 'CSV',
}
export const EXPORT_MIME: Readonly<Record<ExportFormat, string>> = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

function isTimeZone(name: string): boolean {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone !== ''
  } catch {
    return false
  }
}

export const ExportQuery = z.strictObject({
  format: ExportFormat,
  /** Where the reader is, `Europe/Rome`: the server cannot know, so their device says. */
  timeZone: z.string().max(64).refine(isTimeZone, 'Not a time zone').default('UTC'),
})
export type ExportQuery = z.output<typeof ExportQuery>

/** `cedo-training-log-2026-10-12.csv`: an export's file, named for the `YYYY-MM-DD` it was made. */
export const exportFileName = (kind: ExportKind, format: ExportFormat, day: string): string =>
  `cedo-${kind}-${day}.${format}`
