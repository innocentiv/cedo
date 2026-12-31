import {
  BACKUP_CONTENTS,
  BACKUP_CONTENTS_LABELS,
  importAdds,
  importKeeps,
  importMadeOn,
  importWarnings,
} from '@cedo/contract'
import {
  Button,
  Card,
  Choice,
  FormError,
  Meta,
  Screen,
  Stack,
  Text,
} from '../../../src/ui/index.ts'
import { useGoBack } from '../../../src/lib/use-go-back.ts'
import { type ChosenBackup, useImport } from '../../../src/lib/use-import.ts'

const CONTENTS = BACKUP_CONTENTS.map((value) => ({ value, label: BACKUP_CONTENTS_LABELS[value] }))

/** A few counts under what they are: what it adds, what is here already. */
function Counts({
  label,
  counts,
  testID,
}: {
  readonly label: string
  readonly counts: readonly string[]
  readonly testID: string
}): React.JSX.Element | null {
  if (counts.length === 0) return null
  return (
    <Stack gap="tight">
      <Text variant="label">{label}</Text>
      <Meta pieces={counts} testID={testID} />
    </Stack>
  )
}

/** What it adds, or added: nothing, when it is all here — as after an import whose answer was lost. */
function Adds({
  label,
  summary,
}: {
  readonly label: string
  readonly summary: ChosenBackup['summary']
}): React.JSX.Element {
  const adds = importAdds(summary)
  return adds.length === 0 ? (
    <Text testID="import-nothing">You have everything in it already.</Text>
  ) : (
    <Counts label={label} counts={adds} testID="import-adds" />
  )
}

/** Before it is imported: what it would add, what stays as it is, and what to know first. */
function Preview({
  chosen,
  busy,
  onChoosePart,
}: {
  readonly chosen: ChosenBackup
  readonly busy: boolean
  readonly onChoosePart: ReturnType<typeof useImport>['choosePart']
}): React.JSX.Element {
  const { summary, request } = chosen
  return (
    <Card title={importMadeOn(summary)} testID="import-preview">
      <Stack gap="group">
        {summary.holds === 'everything' ? (
          <Choice
            options={CONTENTS}
            value={request.contents}
            onChange={onChoosePart}
            disabled={busy}
            testID="import-choice"
          />
        ) : null}
        <Adds label="It adds" summary={summary} />
        <Counts
          label="Already here, left as it is"
          counts={importKeeps(summary)}
          testID="import-keeps"
        />
        {importWarnings(summary).map((warning) => (
          <Text key={warning} tone="muted" testID="import-warning">
            {warning}
          </Text>
        ))}
      </Stack>
    </Card>
  )
}

/**
 * A backup brought in (ADR-0036): chosen, shown for what it would add, then imported. The preview is
 * the asking twice, since nothing takes an import back.
 */
export default function ImportBackup(): React.JSX.Element {
  const goBack = useGoBack('/settings/data')
  const { chosen, busy, error, choose, choosePart, run, close } = useImport()
  const adds = chosen !== null && !chosen.done && importAdds(chosen.summary).length > 0

  return (
    <Screen onBack={goBack} title="Import a backup" testID="import-screen">
      <Text tone="muted">
        A file made with Make a backup, in this account or any other. It adds what you do not have
        and changes nothing you do. You see what it would add first.
      </Text>
      {chosen === null ? null : chosen.done ? (
        <Card title="Imported" testID="import-done">
          <Adds label="Added" summary={chosen.summary} />
        </Card>
      ) : (
        <Preview chosen={chosen} busy={busy} onChoosePart={choosePart} />
      )}
      {adds ? (
        <Stack direction="row" gap="label">
          <Button
            title="Cancel"
            kind="secondary"
            grow
            disabled={busy}
            onPress={close}
            testID="import-cancel"
          />
          <Button title="Import" grow busy={busy} onPress={run} testID="import-confirm" />
        </Stack>
      ) : (
        <Button
          title={chosen === null ? 'Choose a backup' : 'Choose another backup'}
          kind={chosen === null ? 'primary' : 'secondary'}
          busy={busy}
          onPress={() => {
            void choose()
          }}
          testID="import-choose"
        />
      )}
      <FormError message={error} testID="import-error" />
    </Screen>
  )
}
