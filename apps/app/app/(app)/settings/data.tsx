import {
  BACKUP_CONTENTS,
  BACKUP_CONTENTS_LABELS,
  type BackupContents,
  EXPORT_FORMATS,
  EXPORT_FORMAT_LABELS,
} from '@cedo/contract'
import { type MakeFile, useBackupFile, useExportFile } from '../../../src/api/exports.ts'
import {
  Button,
  Card,
  Choice,
  FormError,
  NavButton,
  Screen,
  Stack,
  Text,
} from '../../../src/ui/index.ts'
import { useExport } from '../../../src/lib/use-export.ts'
import { useGoBack } from '../../../src/lib/use-go-back.ts'

const FORMATS = EXPORT_FORMATS.map((value) => ({ value, label: EXPORT_FORMAT_LABELS[value] }))
const CONTENTS = BACKUP_CONTENTS.map((value) => ({ value, label: BACKUP_CONTENTS_LABELS[value] }))

/** What each backup holds, and what it does not: nobody should find out by importing it. */
const HOLDS: Readonly<Record<BackupContents, string>> = {
  everything:
    'Your sessions, workouts, exercises, weigh-ins, notes and settings. Not in it: uploaded photos, a session in progress, your groups, passwords and access tokens.',
  workouts:
    'Your workouts and exercises, with nothing about you, to give to someone else. Not in it: uploaded photos.',
}

/** One file to take away: what it is to be, and the button that makes it, then saves it. */
function FileCard<Chosen extends string>({
  name,
  title,
  hint,
  options,
  first,
  file,
  action = 'Export',
  holds,
}: {
  readonly name: string
  readonly title: string
  readonly hint: string
  readonly options: readonly { readonly value: Chosen; readonly label: string }[]
  readonly first: Chosen
  readonly file: MakeFile<Chosen>
  readonly action?: string
  readonly holds?: Readonly<Record<Chosen, string>>
}): React.JSX.Element {
  const { busy, error, chosen, ready, choose, run } = useExport(file, first)
  return (
    <Card title={title} hint={hint} testID={`export-${name}-card`}>
      <Stack gap="label">
        <Choice
          options={options}
          value={chosen}
          onChange={choose}
          disabled={busy}
          testID={`export-${name}-choice`}
        />
        {holds === undefined ? null : (
          <Text tone="muted" testID={`export-${name}-holds`}>
            {holds[chosen]}
          </Text>
        )}
        <Button
          title={ready ? 'Save the file' : action}
          kind={ready ? 'primary' : 'secondary'}
          icon="export"
          onPress={run}
          busy={busy}
          testID={`export-${name}`}
        />
        <FormError message={error} testID={`export-${name}-error`} />
      </Stack>
    </Card>
  )
}

/** What you have logged and said of yourself, taken out as files (ADR-0036). */
export default function YourData(): React.JSX.Element {
  const goBack = useGoBack('/settings')
  return (
    <Screen onBack={goBack} title="Your data" testID="data-screen">
      <Text tone="muted">
        Take your data out as a spreadsheet, in your weight unit and your local time, or as a backup
        to import again.
      </Text>
      <FileCard
        name="training-log"
        title="Training log"
        hint="Every set of your finished sessions, a row each. Excel adds a sheet with a row for each session."
        options={FORMATS}
        first="xlsx"
        file={useExportFile('training-log')}
      />
      <FileCard
        name="athlete-file"
        title="About you"
        hint="Your weigh-ins, notes, year of birth and equipment."
        options={FORMATS}
        first="xlsx"
        file={useExportFile('athlete-file')}
      />
      <FileCard
        name="backup"
        title="Backup"
        hint="One file to import into this account or another. It is for cedo, not for reading."
        options={CONTENTS}
        first="everything"
        file={useBackupFile()}
        action="Make a backup"
        holds={HOLDS}
      />
      <Card
        title="Import"
        hint="Bring a backup into this account. It adds what you do not have, and shows you first."
      >
        <NavButton
          title="Import a backup"
          kind="secondary"
          href="/settings/import"
          testID="import-backup"
        />
      </Card>
    </Screen>
  )
}
