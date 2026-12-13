import type { MuscleSlug } from '@cedo/contract'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { BodyMap } from './body-map.tsx'
import { Meter } from './meter.tsx'

/**
 * What an exercise works: the body, front and back, lit by each muscle's share, and the muscles by
 * name, most loaded first, each with its share — beside the body, small, where it is glanced at (how
 * to do it, mid-session); or under it, each with its bar (`bars`), on the exercise's own page.
 */
export function MuscleShares({
  muscles,
  loads,
  label,
  bars = false,
  testID,
}: {
  readonly muscles: readonly { readonly name: string; readonly loadPct: number }[]
  readonly loads: Partial<Record<MuscleSlug, number>>
  readonly label: string
  readonly bars?: boolean
  readonly testID?: string | undefined
}): React.JSX.Element {
  if (bars) {
    return (
      <Stack gap="group" testID={testID}>
        <Stack align="center">
          <BodyMap loads={loads} label={label} />
        </Stack>
        {muscles.map((m) => (
          <Stack key={m.name} gap="tight">
            <Stack direction="row" gap="label">
              <Stack grow>
                <Text variant="rowTitle">{m.name}</Text>
              </Stack>
              <Text variant="rowTitle">{`${String(m.loadPct)}%`}</Text>
            </Stack>
            <Meter share={m.loadPct / 100} />
          </Stack>
        ))}
      </Stack>
    )
  }
  return (
    <Stack direction="row" align="center" gap="section" testID={testID}>
      <BodyMap loads={loads} size="card" label={label} />
      <Stack grow gap="tight">
        {muscles.map((m) => (
          <Stack key={m.name} direction="row" gap="label">
            <Stack grow>
              <Text>{m.name}</Text>
            </Stack>
            <Text variant="mono">{`${String(m.loadPct)}%`}</Text>
          </Stack>
        ))}
      </Stack>
    </Stack>
  )
}
