import {
  EXPORT_MIME,
  type ExportFormat,
  type ExportKind,
  calendarDayOf,
  exportFileName,
} from '@cedo/contract'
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
export async function exportFile(kind: ExportKind, format: ExportFormat): Promise<ExportedFile> {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions()
  const answer = await send('GET', `/export/${kind}`, { query: { format, timeZone } })
  return {
    name: exportFileName(kind, format, calendarDayOf(new Date())),
    type: EXPORT_MIME[format],
    bytes: await answer.arrayBuffer(),
  }
}
