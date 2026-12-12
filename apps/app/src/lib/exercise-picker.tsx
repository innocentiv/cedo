import { useState } from 'react'
import type { Exercise } from '@cedo/contract'
import { useExercises, useRecentExercises } from '../api/queries.ts'
import { ExerciseListRow } from './exercise-media.tsx'
import { ExerciseFilters, useExerciseFilters } from './exercise-filters.tsx'
import { ShowMore } from './show-more.tsx'
import { Button, Empty, Input, List, Loaded, Screen, Stack, Text } from '../ui/index.ts'

export interface ExercisePickerProps {
  /** What it adds to: `Add to Lower A`. */
  readonly title?: string | undefined
  /** The whole exercises, in the order picked — callers need their names and tracking modes. */
  readonly onPick: (exercises: readonly Exercise[]) => void
  readonly onCancel: () => void
  /** What the day already has: marked, still pickable — a second squat is a real plan. */
  readonly already?: ReadonlySet<string> | undefined
}

/**
 * Choosing exercises to add (#27): what was logged lately first, then the library — searched, or
 * narrowed to a muscle, and only what your equipment lets you do unless asked for everything (#35)
 * — each row its area, what it mostly works and where. Several are picked at once, in the order
 * tapped, each row counting its place, and added together. Back puts it away with nothing added.
 *
 * Rendered in place rather than pushed as a route: the page it adds to holds its own state, and
 * navigating away and back would lose it.
 */
export function ExercisePicker({
  title = 'Add exercises',
  onPick,
  onCancel,
  already,
}: ExercisePickerProps): React.JSX.Element {
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<readonly Exercise[]>([])
  const filters = useExerciseFilters()
  const trimmed = search.trim()
  // Searched, or narrowed to a group or a muscle: what was logged lately is not what was asked for.
  const narrowed = trimmed !== '' || filters.narrowed
  const exercises = useExercises({
    limit: 50,
    ...filters.query,
    ...(trimmed === '' ? {} : { q: trimmed }),
  })
  const recent = useRecentExercises()

  const toggle = (exercise: Exercise) => {
    setChosen((now) =>
      now.some((e) => e.id === exercise.id)
        ? now.filter((e) => e.id !== exercise.id)
        : [...now, exercise],
    )
  }
  // Logged lately and in the library both: told apart by their test ids, which must not repeat.
  const row = (exercise: Exercise, lately: boolean) => (
    <ExerciseListRow
      key={`${lately ? 'lately' : 'library'}-${exercise.id}`}
      exercise={exercise}
      tag={already?.has(exercise.id) === true ? 'In this day' : undefined}
      picked={pickedAt(chosen, exercise.id)}
      onPress={() => {
        toggle(exercise)
      }}
      testID={lately ? `picker-recent-${exercise.id}` : `picker-row-${exercise.id}`}
    />
  )

  return (
    <Screen
      title={title}
      onBack={onCancel}
      testID="exercise-picker"
      footer={
        <Button
          title={chosen.length === 0 ? 'Add' : `Add ${String(chosen.length)}`}
          icon="add"
          disabled={chosen.length === 0}
          onPress={() => {
            onPick(chosen)
          }}
          testID="picker-add"
        />
      }
    >
      <Input
        value={search}
        onChangeText={setSearch}
        placeholder="Search"
        autoFocus
        testID="picker-search"
      />
      <ExerciseFilters filters={filters} testID="picker" />
      {narrowed || recent.data === undefined || recent.data.length === 0 ? null : (
        <Stack gap="tight" testID="picker-recent">
          <Text variant="label" tone="muted">
            Logged lately
          </Text>
          <List>{recent.data.map((exercise) => row(exercise, true))}</List>
        </Stack>
      )}
      <Loaded query={exercises} testID="picker">
        {(data) =>
          data.length === 0 ? (
            <Empty title="No match" testID="picker-empty" />
          ) : (
            <Stack gap="tight" testID="picker-library">
              {narrowed ? null : (
                <Text variant="label" tone="muted">
                  All exercises
                </Text>
              )}
              <List>{data.map((exercise) => row(exercise, false))}</List>
              <ShowMore query={exercises} title="Show more exercises" testID="picker-more" />
            </Stack>
          )
        }
      </Loaded>
    </Screen>
  )
}

/** Its place in the order picked, from 1; null while not picked. */
const pickedAt = (chosen: readonly Exercise[], id: string): number | null => {
  const at = chosen.findIndex((e) => e.id === id)
  return at === -1 ? null : at + 1
}
