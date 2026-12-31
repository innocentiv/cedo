import { useState } from 'react'
import {
  BACKUP_MIME,
  type BackupContents,
  type ImportRequest,
  type ImportSummary,
  backupFromText,
  backupTooLarge,
} from '@cedo/contract'
import { useImports } from '../api/import-queries.ts'
import { useAuth } from '../auth/auth-provider.tsx'
import { type PickedFile, pickFile } from './pick-file.ts'
import { useSubmit } from './use-submit.ts'

/** A backup chosen and previewed, or brought in. What it adds is the server's to say, both times. */
export interface ChosenBackup {
  readonly request: ImportRequest
  readonly summary: ImportSummary
  readonly done: boolean
}

/** The file as a request holds it, or why it cannot be sent. Too large, it is not even read. */
async function read(file: PickedFile): Promise<ReturnType<typeof backupFromText>> {
  const refused = backupTooLarge(file.bytes)
  return refused === null ? backupFromText(await file.text()) : { refused }
}

/** Choosing a backup, seeing what it would add, and importing it (ADR-0036). */
export function useImport() {
  const { preview, run: importBackup } = useImports()
  const { updateAccount } = useAuth()
  const { submit, busy, error, reset } = useSubmit()
  const [chosen, setChosen] = useState<ChosenBackup | null>(null)
  const [refused, setRefused] = useState<string | null>(null)

  const show = async (request: ImportRequest) => {
    setChosen({ request, summary: await preview(request), done: false })
  }
  const close = () => {
    setChosen(null)
    setRefused(null)
    reset()
  }
  /** Not busy while the chooser is open: an older browser never says it was put away. */
  const choose = async () => {
    const file = await pickFile(BACKUP_MIME, '.json')
    if (file === null) return
    close()
    await submit(async () => {
      const answer = await read(file)
      if ('refused' in answer) setRefused(answer.refused)
      else await show({ backup: answer.backup, contents: 'everything' })
    })
  }

  return {
    chosen,
    busy,
    error: refused ?? error,
    close,
    choose,
    choosePart: (contents: BackupContents) => {
      if (chosen !== null)
        void submit(async () => {
          await show({ ...chosen.request, contents })
        })
    },
    run: () => {
      if (chosen !== null)
        void submit(async () => {
          const summary = await importBackup(chosen.request)
          setChosen({ ...chosen, summary, done: true })
          // The account says the unit and the year of birth: read again, once either was set.
          if (summary.settings.length > 0) await updateAccount({})
        })
    },
  }
}
