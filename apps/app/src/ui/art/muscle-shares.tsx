import type { MuscleSlug } from '@cedo/contract'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'
import { BodyMap } from './body-map.tsx'

/**
 * What an exercise works: the body, front and back, lit by each muscle's share, beside the muscles
 * by name, most loaded first, each with its share.
 */
export function MuscleShares({
  muscles,
  loads,
  label,
  testID,
}: {
  readonly muscles: readonly { readonly name: string; readonly loadPct: number }[]
  readonly loads: Partial<Record<MuscleSlug, number>>
  readonly label: string
  readonly testID?: string | undefined
}): React.JSX.Element {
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
