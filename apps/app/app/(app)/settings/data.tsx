import { useState } from 'react'
import { EXPORT_FORMAT_LABELS, type ExportFormat, type ExportKind } from '@cedo/contract'
import { Button, Card, Choice, FormError, Screen, Stack, Text } from '../../../src/ui/index.ts'
import { type ExportedFile, exportFile } from '../../../src/api/exports.ts'
import { saveFile, savesOnATap } from '../../../src/lib/save-file.ts'
import { useGoBack } from '../../../src/lib/use-go-back.ts'
import { useSubmit } from '../../../src/lib/use-submit.ts'

/** As offered: Excel first, which every spreadsheet opens right whatever its language. */
const FORMATS = (['xlsx', 'csv'] as const satisfies readonly ExportFormat[]).map((value) => ({
  value,
  label: EXPORT_FORMAT_LABELS[value],
}))

/**
 * One export: its format, and the button that makes the file and saves it. Where saving takes a tap
 * of its own (`savesOnATap`), the button waits with the file made, and says so.
 */
function Export({
  kind,
  title,
  hint,
}: {
  readonly kind: ExportKind
  readonly title: string
  readonly hint: string
}): React.JSX.Element {
  const { submit, busy, error } = useSubmit()
  const [format, setFormat] = useState<ExportFormat>('xlsx')
  const [made, setMade] = useState<ExportedFile | null>(null)

  const save = () => {
    void submit(async () => {
      const file = made ?? (await exportFile(kind, format))
      if (made === null && savesOnATap(file)) setMade(file)
      else if (await saveFile(file)) setMade(null)
    })
  }

  return (
    <Card title={title} hint={hint} testID={`export-${kind}-card`}>
      <Stack gap="label">
        <Choice
          options={FORMATS}
          value={format}
          onChange={(chosen) => {
            setFormat(chosen)
            setMade(null)
          }}
          disabled={busy}
          testID={`export-${kind}-format`}
        />
        <Button
          title={made === null ? 'Export' : 'Save the file'}
          kind={made === null ? 'secondary' : 'primary'}
          icon="export"
          onPress={save}
          busy={busy}
          testID={`export-${kind}`}
        />
        <FormError message={error} testID={`export-${kind}-error`} />
      </Stack>
    </Card>
  )
}

/** What you have logged and said of yourself, taken out as files to read elsewhere (ADR-0036). */
export default function YourData(): React.JSX.Element {
  const goBack = useGoBack('/settings')
  return (
    <Screen onBack={goBack} title="Your data" testID="data-screen">
      <Text tone="muted">
        Take your data out as a spreadsheet, in your weight unit and your local time.
      </Text>
      <Export
        kind="training-log"
        title="Training log"
        hint="Every set of your finished sessions, a row each. Excel adds a sheet with a row for each session."
      />
      <Export
        kind="athlete-file"
        title="About you"
        hint="Your weigh-ins, notes, year of birth and equipment."
      />
    </Screen>
  )
}
