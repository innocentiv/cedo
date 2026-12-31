import {
  EXPORT_MIME,
  type ExportFormat,
  type ExportKind,
  calendarDayOf,
  exportFileName,
} from '@cedo/contract'
import { useMutation } from '@tanstack/react-query'
import { send } from './http.ts'

/** A file the server made, on this device but not saved yet (`../lib/save-file.ts`). */
export interface ExportedFile {
  readonly name: string
  readonly type: string
  readonly bytes: ArrayBuffer
}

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

/** Asked now or not at all: with no signal it fails and says so, where a write would wait for one. */
export const useExportFile = (kind: ExportKind) =>
  useMutation({
    mutationFn: async (format: ExportFormat) => await exportFile(kind, format),
    networkMode: 'always',
    retry: false,
    gcTime: 0,
  })
