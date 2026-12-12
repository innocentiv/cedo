import { type Area, bySuperset } from '@cedo/contract'
import { AreaTile } from '../art/area-tile.tsx'
import { Icon } from '../art/icon.tsx'
import { Stack } from '../layout/stack.tsx'
import { Meta } from '../meta.tsx'
import { Row } from '../rows/row.tsx'
import { Text } from '../text.tsx'

interface UpNextItem {
  readonly id: string
  readonly area: Area | null
  readonly name: string
  /** What it asks, as pieces: `['5 × 5 × 100 kg']`. */
  readonly detail: readonly string[]
  /** How far along: "1 of 3". */
  readonly progress: string
  readonly done: boolean
  readonly superset: string | null
}

/**
 * The day, under the exercise in focus (#24): a box per entry — its area's tile, its name, what it
 * asks, how far along — the one in focus ringed in chalk. Entries of a superset are together under
 * their letter, because they are done as one. A tap makes an entry current; a done one stays,
 * checked, so the day reads whole.
 */
export function UpNext({
  items,
  current,
  onChoose,
  title = 'The day',
  testID,
}: {
  readonly items: readonly UpNextItem[]
  readonly current: string | null
  readonly onChoose: (id: string) => void
  /** What the list is: "The day", or the exercises added to it. */
  readonly title?: string | undefined
  readonly testID: string
}): React.JSX.Element | null {
  if (items.length === 0) return null
  return (
    <Stack gap="label" testID={testID}>
      <Text variant="heading">{title}</Text>
      {bySuperset(items).map((group) => {
        const letter = group.length > 1 ? (group[0]?.superset ?? '') : null
        return (
          <Stack
            key={group[0]?.id}
            gap="tight"
            testID={letter === null ? undefined : `${testID}-superset-${letter}`}
          >
            {letter === null ? null : (
              <Meta pieces={[{ text: `Superset ${letter}`, icon: 'superset' }]} />
            )}
            {group.map((item) => (
              <Row
                key={item.id}
                box={item.id === current ? 'ringed' : 'plain'}
                lead={<AreaTile area={item.area} />}
                title={item.name}
                meta={item.detail}
                trail={
                  <Stack direction="row" align="center" gap="label">
                    {item.done ? <Icon name="check" size="small" tone="muted" /> : null}
                    <Text variant="mono" tone="muted">
                      {item.progress}
                    </Text>
                  </Stack>
                }
                onPress={() => {
                  onChoose(item.id)
                }}
                testID={`${testID}-${item.id}`}
              />
            ))}
          </Stack>
        )
      })}
    </Stack>
  )
}
