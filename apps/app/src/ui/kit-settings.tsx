import type { WeightUnit } from '@cedo/contract'
import {
  Card,
  Choice,
  type ChoiceOption,
  DimensionInput,
  Icon,
  List,
  RemoveButton,
  Row,
  Setting,
  Stack,
  Text,
  Well,
} from './index.ts'

const UNITS: readonly ChoiceOption<WeightUnit>[] = [
  { value: 'kg', label: 'Kilograms' },
  { value: 'lb', label: 'Pounds' },
]

/**
 * /kit's settings: a card of them — one set where it reads; one with no glyph, its place kept; one
 * that reads a value; a row that opens its own screen — a row of weights under their headings, and
 * something to copy exactly.
 */
export function KitSettingsParts({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  return (
    <Stack gap="group">
      <Card list>
        <List>
          <Setting icon="weight-unit" title="Weights" meta={['How weights read and are typed']}>
            <Choice options={UNITS} value="kg" onChange={onPress} testID="kit-unit" />
          </Setting>
          <Setting title="Sign-up" meta={['Whether anyone who reaches your server can sign up']} />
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
          <Row
            lead={<Icon name="tokens" size="inline" />}
            title="laptop"
            meta={['Never used']}
            trail={
              <RemoveButton
                label="Revoke laptop"
                title="Revoke"
                onRemove={onPress}
                testID="kit-revoke"
              />
            }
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
          <DimensionInput
            dimension="weight"
            label={null}
            value={null}
            placeholder="No cap"
            onChange={onPress}
          />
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
