import { EXPORT_FORMATS, EXPORT_FORMAT_LABELS, type ExportKind } from '@cedo/contract'
import { Button, Card, Choice, FormError, Screen, Stack, Text } from '../../../src/ui/index.ts'
import { useExport } from '../../../src/lib/use-export.ts'
import { useGoBack } from '../../../src/lib/use-go-back.ts'

const FORMATS = EXPORT_FORMATS.map((value) => ({ value, label: EXPORT_FORMAT_LABELS[value] }))

/** One export: its format, and the button that makes the file, then saves it. */
function Export({
  kind,
  title,
  hint,
}: {
  readonly kind: ExportKind
  readonly title: string
  readonly hint: string
}): React.JSX.Element {
  const { busy, error, format, ready, choose, run } = useExport(kind)
  return (
    <Card title={title} hint={hint} testID={`export-${kind}-card`}>
      <Stack gap="label">
        <Choice
          options={FORMATS}
          value={format}
          onChange={choose}
          disabled={busy}
          testID={`export-${kind}-format`}
        />
        <Button
          title={ready ? 'Save the file' : 'Export'}
          kind={ready ? 'primary' : 'secondary'}
          icon="export"
          onPress={run}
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
