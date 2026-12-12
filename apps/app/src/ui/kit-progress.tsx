import { Card } from './layout/card.tsx'
import { List, Row } from './rows/row.tsx'
import { Meter } from './art/meter.tsx'
import { MuscleLoadRow } from './rows/muscle-load-row.tsx'
import { Stack } from './layout/stack.tsx'
import { Text } from './text.tsx'

/**
 * The exercise's and progress's parts on `/kit` (app/kit.tsx), apart so the route keeps to its
 * length: a headed card, a list of groups, a muscle's load on the form.
 */
export function KitProgressParts({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  return (
    <Stack gap="group">
      <Card title="Muscles" aside="share of the load" hint="What a headed card says it holds.">
        <Stack gap="tight">
          <Stack direction="row" gap="label">
            <Stack grow>
              <Text variant="rowTitle">Quads</Text>
            </Stack>
            <Text variant="rowTitle">45%</Text>
          </Stack>
          <Meter share={0.45} />
        </Stack>
      </Card>
      <Card title="Needs attention">
        <List spaced>
          <Stack gap="tight">
            <Text variant="rowTitle">Stalled</Text>
            <Row title="Leg Press" meta={['4 sessions at 12 × 160 kg']} />
          </Stack>
          <Stack gap="tight">
            <Text variant="rowTitle">Falling</Text>
            <Row title="Overhead Press" meta={['Estimated max 61 kg → 57 kg']} />
          </Stack>
        </List>
      </Card>
      <MuscleLoadRow
        name="Hamstrings"
        load={{ muscle: 'hamstrings', loadPct: 40 }}
        onLoad={onPress}
        onRemove={onPress}
      />
    </Stack>
  )
}
