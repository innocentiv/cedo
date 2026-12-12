import type { MuscleSlug } from '@cedo/contract'
import { DimensionInput } from './controls/dimension-input.tsx'
import { Empty } from './layout/feedback.tsx'
import { Card } from './layout/card.tsx'
import { List } from './rows/row.tsx'
import { ExerciseRow } from './rows/exercise-row.tsx'
import { PlanCard } from './plan/plan-card.tsx'
import { Stack } from './layout/stack.tsx'
import { Text } from './text.tsx'
import type { AreaShare } from '@cedo/contract'

/**
 * The plan's parts on `/kit` (app/kit.tsx), apart so the route keeps to its length: a plan in the
 * list, a plan the server would refuse, no plan yet, exercises in a picker, a set's numbers with
 * their units in the box.
 */
export function KitPlanParts({
  mix,
  loads,
  onPress,
}: {
  readonly mix: readonly AreaShare[]
  readonly loads: Partial<Record<MuscleSlug, number>>
  readonly onPress: () => void
}): React.JSX.Element {
  return (
    <Stack gap="group">
      <PlanCard
        name="Upper / Lower — Block 2"
        meta={['4 days', { text: 'Pinned', icon: 'pin' }]}
        mix={mix}
        onPress={onPress}
        testID="kit-plan-card"
      />
      <Card refused>
        <Stack gap="tight">
          <Text variant="rowTitle" tone="danger">
            Not saved
          </Text>
          <Text variant="caption" tone="danger">
            Day 1, exercise 1: Unavailable exercise — remove it to save
          </Text>
        </Stack>
      </Card>
      <Empty
        card
        title="No plans yet"
        detail="A plan is days of exercises, each with its sets."
        action={{ title: 'Create a plan', onPress }}
      />
      <List>
        <ExerciseRow
          name="Seated Leg Curl"
          area="hips"
          loads={loads}
          muscles="Hamstrings, Calves (gastroc)"
          notes={[{ text: 'In this day', tone: 'default' }]}
          picked={1}
          onPress={onPress}
          testID="kit-picked"
        />
        <ExerciseRow
          name="Lying Leg Curl"
          area="hips"
          loads={loads}
          muscles="Hamstrings, Calves (gastroc)"
          flag={{ text: 'Missing equipment', icon: 'missing-equipment' }}
          picked={null}
          onPress={onPress}
          testID="kit-pickable"
        />
      </List>
      <Stack direction="row" gap="label">
        <DimensionInput dimension="weight" value={100_000} onChange={onPress} unitInside />
        <DimensionInput dimension="reps" value={5} onChange={onPress} unitInside />
      </Stack>
    </Stack>
  )
}
