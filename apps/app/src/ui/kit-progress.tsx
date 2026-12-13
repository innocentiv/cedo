import { Card } from './layout/card.tsx'
import { Columns } from './layout/columns.tsx'
import { List, Row } from './rows/row.tsx'
import { MuscleShares } from './art/muscle-shares.tsx'
import { MuscleLoadRow } from './rows/muscle-load-row.tsx'
import { Stack } from './layout/stack.tsx'
import { Text } from './text.tsx'

/**
 * The exercise's and progress's parts on `/kit` (app/kit.tsx), apart so the route keeps to its
 * length: a headed card, a list of groups, a muscle's load on the form, and two columns — side by
 * side, and stacked.
 */
export function KitProgressParts({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  return (
    <Stack gap="group">
      <Card title="Muscles" aside="share of the load" hint="What a headed card says it holds.">
        <MuscleShares
          muscles={[
            { name: 'Quads', loadPct: 60 },
            { name: 'Glute max', loadPct: 40 },
          ]}
          loads={{ quadriceps: 1, gluteus_maximus: 0.66 }}
          label="Muscles a squat works"
          bars
        />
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
      <Columns
        main={<Card>The main column</Card>}
        side={<Card>Its side, beside it from 1024</Card>}
      />
      <Columns
        stacked
        main={<Card>Stacked: one column</Card>}
        side={<Card>whatever the width — in a pane</Card>}
      />
    </Stack>
  )
}
