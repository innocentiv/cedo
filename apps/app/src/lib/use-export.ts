import { useState } from 'react'
import type { ExportedFile, MakeFile } from '../api/exports.ts'
import { saveFile, savesOnATap } from './save-file.ts'
import { useSubmit } from './use-submit.ts'

/**
 * One export or backup, made and saved. Where saving takes a tap of its own (`savesOnATap`), the file made
 * waits for the next one, until it is saved or another is chosen. Leaving the screen closes it, in
 * every layout, so none is kept for later.
 */
export function useExport<Chosen>({ mutateAsync: make }: MakeFile<Chosen>, first: Chosen) {
  const { submit, busy, error } = useSubmit()
  const [chosen, setChosen] = useState(first)
  const [made, setMade] = useState<ExportedFile | null>(null)

  return {
    busy,
    error,
    chosen,
    /** Made, and waiting for the tap that saves it. */
    ready: made !== null,
    choose: (other: Chosen) => {
      setChosen(() => other)
      setMade(null)
    },
    run: () => {
      void submit(async () => {
        const file = made ?? (await make(chosen))
        if (made === null && savesOnATap(file)) setMade(file)
        else if (await saveFile(file)) setMade(null)
      })
    },
  }
}
