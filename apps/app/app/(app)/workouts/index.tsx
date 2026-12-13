import { useState } from 'react'
import { useRouter } from 'expo-router'
import { areaMix, counted } from '@cedo/contract'
import {
  Button,
  Empty,
  FilterRow,
  Field,
  Input,
  Loaded,
  PlanCard,
  Screen,
  Stack,
} from '../../../src/ui/index.ts'
import { useCreateWorkout, useWorkouts } from '../../../src/api/queries.ts'
import { useGroupName } from '../../../src/lib/group-name.ts'
import { pinnedPiece } from '../../../src/lib/placement.tsx'
import { ALL, type ScopeChoice, ScopePicker } from '../../../src/lib/scope-picker.tsx'
import { ShowMore } from '../../../src/lib/show-more.tsx'
import { useSubmit } from '../../../src/lib/use-submit.ts'

export default function WorkoutList(): React.JSX.Element {
  const router = useRouter()
  const [scope, setScope] = useState<ScopeChoice>(ALL)
  const [name, setName] = useState('')
  const workouts = useWorkouts({ ...scope, limit: 50 })
  const create = useCreateWorkout()
  const groupNameOf = useGroupName()
  const { submit, busy, error: saveError } = useSubmit()

  const add = () => {
    void submit(async () => {
      const created = await create.mutateAsync({ name, notes: null })
      setName('')
      router.push(`/workouts/${created.id}`)
    })
  }

  return (
    <Screen title="Workouts" testID="workouts-screen">
      <FilterRow
        onClear={
          scope.scope === 'all'
            ? undefined
            : () => {
                setScope(ALL)
              }
        }
        testID="workout-filters"
      >
        <ScopePicker value={scope} onChange={setScope} testID="workout-scope" />
      </FilterRow>

      <Loaded query={workouts} testID="workouts">
        {(data) =>
          data.length === 0 ? (
            <Empty
              title="No plans yet"
              detail="Name one below to start."
              card
              testID="workouts-empty"
            />
          ) : (
            <Stack gap="group" testID="workout-list">
              {data.map((workout) => {
                const owner = groupNameOf(workout.ownerGroupId)
                return (
                  <PlanCard
                    key={workout.id}
                    name={workout.name}
                    meta={[
                      counted(workout.dayCount, 'day'),
                      ...(owner === undefined ? [] : [owner]),
                      ...pinnedPiece(workout.isFavourite),
                    ]}
                    mix={areaMix(workout.muscleSets)}
                    onPress={() => {
                      router.push(`/workouts/${workout.id}`)
                    }}
                    testID={`workout-row-${workout.id}`}
                  />
                )
              })}
              <ShowMore query={workouts} title="Show more workouts" testID="workouts-more" />
            </Stack>
          )
        }
      </Loaded>

      <Field label="New plan" error={saveError ?? undefined}>
        <Stack direction="row" gap="label" align="center">
          <Stack grow>
            <Input
              value={name}
              onChangeText={setName}
              placeholder="Upper / Lower"
              autoCapitalize="sentences"
              testID="workout-name"
            />
          </Stack>
          <Button
            title="Create"
            kind="secondary"
            icon="add"
            onPress={add}
            busy={busy}
            testID="create-workout"
          />
        </Stack>
      </Field>
    </Screen>
  )
}
