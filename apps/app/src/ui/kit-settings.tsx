import type { WeightUnit } from '@cedo/contract'
import { Card } from './layout/card.tsx'
import { Choice, type ChoiceOption } from './controls/choice.tsx'
import { DimensionInput } from './controls/dimension-input.tsx'
import { Icon } from './art/icon.tsx'
import { List, Row } from './rows/row.tsx'
import { Setting } from './rows/setting.tsx'
import { Stack } from './layout/stack.tsx'
import { Text } from './text.tsx'
import { Well } from './layout/well.tsx'

const UNITS: readonly ChoiceOption<WeightUnit>[] = [
  { value: 'kg', label: 'Kilograms' },
  { value: 'lb', label: 'Pounds' },
]

/**
 * /kit's settings: a card of them — one set where it reads, its glyph's place kept without one; one
 * that reads a value; a row that opens its own screen — a row of weights under their headings, and
 * something to copy exactly.
 */
export function KitSettingsParts({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  return (
    <Stack gap="group">
      <Card list>
        <List>
          <Setting title="Weights" meta={['How weights read and are typed']}>
            <Choice options={UNITS} value="kg" onChange={onPress} testID="kit-unit" />
          </Setting>
          <Setting
            icon="server"
            title="Server"
            meta={['cedo.example.com']}
            trail={
              <Text variant="rowTitle" tone="muted">
                cedo 0.1.2
              </Text>
            }
          />
          <Row
            lead={<Icon name="equipment" size="inline" />}
            title="Equipment"
            trail={<Text tone="muted">14 items</Text>}
            opens
            onPress={onPress}
          />
        </List>
      </Card>
      <Stack direction="row" gap="label" align="center">
        <Stack grow>
          <Text>Dumbbells</Text>
        </Stack>
        <Stack grow>
          <DimensionInput dimension="weight" label={null} value={2000} onChange={onPress} />
        </Stack>
        <Stack grow>
          <DimensionInput dimension="weight" label={null} value={40_000} onChange={onPress} />
        </Stack>
      </Stack>
      <Well>
        <Text variant="code">
          claude mcp add --transport http cedo https://cedo.example.com/api/mcp
        </Text>
      </Well>
    </Stack>
  )
}
