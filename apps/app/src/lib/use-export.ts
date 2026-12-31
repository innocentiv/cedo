import { useState } from 'react'
import type { ExportFormat, ExportKind } from '@cedo/contract'
import { type ExportedFile, useExportFile } from '../api/exports.ts'
import { saveFile, savesOnATap } from './save-file.ts'
import { useSubmit } from './use-submit.ts'

/**
 * One export, made and saved. Where saving takes a tap of its own (`savesOnATap`), the file made
 * waits for the next one, until it is saved or its format changes. Leaving the screen closes it, in
 * every layout, so none is kept for later.
 */
export function useExport(kind: ExportKind) {
  const { mutateAsync: make } = useExportFile(kind)
  const { submit, busy, error } = useSubmit()
  const [format, setFormat] = useState<ExportFormat>('xlsx')
  const [made, setMade] = useState<ExportedFile | null>(null)

  return {
    busy,
    error,
    format,
    /** Made, and waiting for the tap that saves it. */
    ready: made !== null,
    choose: (chosen: ExportFormat) => {
      setFormat(chosen)
      setMade(null)
    },
    run: () => {
      void submit(async () => {
        const file = made ?? (await make(format))
        if (made === null && savesOnATap(file)) setMade(file)
        else if (await saveFile(file)) setMade(null)
      })
    },
  }
}
