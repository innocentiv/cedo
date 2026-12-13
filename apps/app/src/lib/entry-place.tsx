import { type Exercise, type Workout, areaOfExercise } from '@cedo/contract'
import { AreaTile, Card, IconButton, Sheet, Stack, Text } from '../ui/index.ts'
import { EntrySettings } from './entry-settings.tsx'
import { entryAt } from './plan-draft.ts'
import type { PlanEditor } from './use-plan-editor.ts'

/**
 * The entry chosen on a workout's page, by its key: its exercise, and its settings — none while
 * nothing is chosen, or once the entry is gone.
 */
export function chosenEntry(
  workout: Workout,
  editor: Pick<PlanEditor, 'days' | 'library' | 'change'>,
  selected: string | null,
): { readonly exercise: Exercise | undefined; readonly settings: React.ReactNode } {
  const { days } = editor
  const at = selected === null ? null : entryAt(days, selected)
  const chosen = at === null ? undefined : days[at.day]?.entries[at.entry]
  const exercise = chosen === undefined ? undefined : editor.library.get(chosen.exerciseId)
  return {
    exercise,
    settings:
      at === null || exercise === undefined ? null : (
        <EntrySettings
          key={selected ?? ''}
          workoutId={workout.id}
          canEdit={workout.canEdit}
          days={days}
          at={at}
          exercise={exercise}
          onChange={editor.change}
        />
      ),
  }
}

/** The entry chosen, on a phone: its settings in a sheet, headed by its tile and its name. */
export function EntrySheet({
  exercise,
  onClose,
  children,
}: {
  readonly exercise: Exercise | undefined
  readonly onClose: () => void
  /** Its settings, or `null` while nothing is chosen. */
  readonly children: React.ReactNode
}): React.JSX.Element {
  return (
    <Sheet
      open={children !== null}
      onClose={onClose}
      title={exercise?.name ?? ''}
      lead={exercise === undefined ? undefined : <AreaTile area={areaOfExercise(exercise)} />}
      testID="entry-sheet"
    >
      {children}
    </Sheet>
  )
}

/**
 * The entry chosen, beside the outline on a desktop: headed as its sheet is on a phone — its tile,
 * its name, a close — then its settings; a line until there is one.
 */
export function EntryPane({
  exercise,
  canEdit,
  onClose,
  children,
}: {
  readonly exercise: Exercise | undefined
  /** A reader reads an entry: the line says so, rather than offering a change. */
  readonly canEdit: boolean
  readonly onClose: () => void
  /** Its settings, or `null` while nothing is chosen. */
  readonly children: React.ReactNode
}): React.JSX.Element {
  return (
    <Card testID="entry-panel">
      {children === null || exercise === undefined ? (
        <Text tone="muted">
          {canEdit
            ? 'Choose an exercise to change what it asks.'
            : 'Choose an exercise to read what it asks.'}
        </Text>
      ) : (
        <Stack gap="group">
          <Stack direction="row" align="center" gap="group">
            <AreaTile area={areaOfExercise(exercise)} />
            <Stack grow>
              <Text variant="titleCompact">{exercise.name}</Text>
            </Stack>
            <IconButton name="close" label="Close" onPress={onClose} testID="entry-panel-close" />
          </Stack>
          {children}
        </Stack>
      )}
    </Card>
  )
}
