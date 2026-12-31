import {
  BACKUP_MIME,
  type BackupContents,
  EXPORT_MIME,
  type ExportFormat,
  type ExportKind,
  backupFileName,
  calendarDayOf,
  exportFileName,
} from '@cedo/contract'
import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import { send } from './http.ts'

/** A file the server made, on this device but not saved yet (`../lib/save-file.ts`). */
export interface ExportedFile {
  readonly name: string
  readonly type: string
  readonly bytes: ArrayBuffer
}

/** Makes the file its person chose: an export in a format, a backup with its contents. */
export type MakeFile<Chosen> = UseMutationResult<ExportedFile, Error, Chosen>

/**
 * An export (ADR-0036), in this device's time zone. Fetched with the session's token in its header,
 * never opened as a link: a link would have to carry the token in its address.
 */
async function exportFile(kind: ExportKind, format: ExportFormat): Promise<ExportedFile> {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions()
  const answer = await send('GET', `/export/${kind}`, { query: { format, timeZone } })
  return {
    name: exportFileName(kind, format, calendarDayOf(new Date())),
    type: EXPORT_MIME[format],
    bytes: await answer.arrayBuffer(),
  }
}

/** A backup (ADR-0036), fetched as an export is. */
async function backupFile(contents: BackupContents): Promise<ExportedFile> {
  const answer = await send('GET', '/export/backup', { query: { contents } })
  return {
    name: backupFileName(contents, calendarDayOf(new Date())),
    type: BACKUP_MIME,
    bytes: await answer.arrayBuffer(),
  }
}

/** Asked now or not at all: with no signal it fails and says so, where a write would wait for one. */
const useFile = <Chosen>(make: (chosen: Chosen) => Promise<ExportedFile>): MakeFile<Chosen> =>
  useMutation({ mutationFn: make, networkMode: 'always', retry: false, gcTime: 0 })

export const useExportFile = (kind: ExportKind): MakeFile<ExportFormat> =>
  useFile(async (format) => await exportFile(kind, format))

export const useBackupFile = (): MakeFile<BackupContents> => useFile(backupFile)
