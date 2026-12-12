import { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  Card,
  Empty,
  Input,
  List,
  Loaded,
  NavButton,
  Screen,
  Stack,
  Text,
  useLayout,
} from '../../../src/ui/index.ts'
import { useExercises } from '../../../src/api/queries.ts'
import { ExerciseDetailView, ExerciseSheet } from '../../../src/lib/exercise-detail.tsx'
import { useFocused } from '../../../src/lib/use-focused.ts'
import { ExerciseListRow } from '../../../src/lib/exercise-media.tsx'
import { EquipmentPrompt } from '../../../src/lib/doable-filter.tsx'
import { ExerciseFilters, useExerciseFilters } from '../../../src/lib/exercise-filters.tsx'
import { ShowMore } from '../../../src/lib/show-more.tsx'

/**
 * The exercise library (#27): searched, scoped, narrowed to a muscle. On a desktop the exercise
 * chosen opens beside the list (#29) — reading one and the next side by side; on a phone in a sheet
 * over it, put away to choose another. A filter that no longer lists the one open leaves it open:
 * it is still being read.
 */
export default function ExerciseList(): React.JSX.Element {
  const router = useRouter()
  const desk = useLayout() === 'tablet'
  const focused = useFocused()
  const [search, setSearch] = useState('')
  const filters = useExerciseFilters()
  // In the address (`?open=`), so a reload or a link keeps it open (#29).
  const open = useLocalSearchParams<{ open?: string }>().open ?? null
  const setOpen = (id: string | null) => {
    router.setParams({ open: id ?? undefined })
  }

  const exercises = useExercises({
    limit: 50,
    ...filters.query,
    ...(search.trim() === '' ? {} : { q: search.trim() }),
  })

  const list = (
    <Stack gap="group">
      <Stack gap="label">
        <Input
          value={search}
          onChangeText={setSearch}
          placeholder="Search"
          testID="exercise-search"
        />
        <ExerciseFilters filters={filters} testID="exercise" />
      </Stack>
      {filters.doable.described === false ? <EquipmentPrompt /> : null}

      <Loaded query={exercises} testID="exercises">
        {(data) =>
          data.length === 0 ? (
            <Empty
              title="Nothing here yet"
              detail={search === '' ? 'Add one, or copy one from the shared library.' : 'No match.'}
              testID="exercises-empty"
            />
          ) : (
            <Stack gap="tight" testID="exercise-list">
              <List>
                {data.map((exercise) => (
                  <ExerciseListRow
                    key={exercise.id}
                    exercise={exercise}
                    pinned={exercise.isFavourite}
                    current={desk && open === exercise.id}
                    onPress={() => {
                      setOpen(exercise.id)
                    }}
                    testID={`exercise-row-${exercise.id}`}
                  />
                ))}
              </List>
              <ShowMore query={exercises} title="Show more exercises" testID="exercises-more" />
            </Stack>
          )
        }
      </Loaded>
    </Stack>
  )

  return (
    <Screen
      title="Exercises"
      testID="exercises-screen"
      action={
        <NavButton
          title="New exercise"
          href="/exercises/new"
          kind="secondary"
          icon="add"
          size="compact"
          testID="new-exercise"
        />
      }
      // Beside the list, each its own scroll: the exercise chosen low in it opens in view (#50).
      columns={{
        main: list,
        // Its cards stand on the floor beside the list, as on a phone's page.
        pane:
          open === null ? (
            <Card testID="exercise-pane">
              <Text tone="muted">Choose an exercise to see it here.</Text>
            </Card>
          ) : (
            <Stack testID="exercise-pane">
              <ExerciseDetailView
                key={open}
                id={open}
                place="pane"
                onGone={() => {
                  setOpen(null)
                }}
              />
            </Stack>
          ),
        chosen: open,
      }}
    >
      {desk || open === null || !focused ? null : (
        // Not while its editor, pushed from inside it, is the screen shown: over that, it hid it.
        <ExerciseSheet
          key={open}
          id={open}
          onClose={() => {
            setOpen(null)
          }}
        />
      )}
    </Screen>
  )
}
