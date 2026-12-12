import type { AreaShare } from '@cedo/contract'
import { AreaMix } from '../art/area-mix.tsx'
import { Icon } from '../art/icon.tsx'
import { Card } from '../layout/card.tsx'
import { Stack } from '../layout/stack.tsx'
import { Meta, type MetaPiece } from '../meta.tsx'
import { Text } from '../text.tsx'

/**
 * A plan in the plans list: its name large, its meta — its days, whose it is, pinned — and what it
 * works, by area, across all its days. It opens the plan, so a chevron ends its first line.
 */
export function PlanCard({
  name,
  meta,
  mix,
  onPress,
  testID,
}: {
  readonly name: string
  readonly meta: readonly MetaPiece[]
  readonly mix: readonly AreaShare[]
  readonly onPress: () => void
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <Card onPress={onPress} testID={testID}>
      <Stack gap="group">
        <Stack direction="row" gap="label" align="center">
          <Stack grow gap="tight">
            <Text variant="titleCompact">{name}</Text>
            <Meta pieces={meta} />
          </Stack>
          <Icon name="chevron" tone="muted" />
        </Stack>
        {mix.length === 0 ? null : <AreaMix mix={mix} />}
      </Stack>
    </Card>
  )
}
