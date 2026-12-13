import { StyleSheet, View } from 'react-native'
import type { Area, MuscleSlug } from '@cedo/contract'
import { AreaTile } from '../art/area-tile.tsx'
import { BodyMap } from '../art/body-map.tsx'
import { Icon } from '../art/icon.tsx'
import type { MetaPiece } from '../meta.tsx'
import { Row } from './row.tsx'
import { Text } from '../text.tsx'
import { ICON_BUTTON, color, radius, stroke } from '../tokens.ts'

/**
 * An exercise in a list (#27): its area's tile, its name, what it mostly works, and the small body
 * map lit where it works. `notes` says anything else short, a line under the muscles — "In this
 * day", the group that owns it — and `flag` what keeps it from being done, on its own. In a picker that adds several at once, `picked`
 * ends it with a + or, once tapped, the order it was picked in.
 */
export function ExerciseRow({
  name,
  area,
  loads,
  muscles,
  notes = [],
  flag,
  picked,
  current = false,
  onPress,
  testID,
}: {
  readonly name: string
  readonly area: Area | null
  readonly loads: Partial<Record<MuscleSlug, number>>
  readonly muscles: string
  readonly notes?: readonly MetaPiece[]
  /** What keeps it from being done, a line of its own: missing equipment. */
  readonly flag?: MetaPiece | undefined
  /** In a picker: null while not picked, then its place in the order picked, from 1. */
  readonly picked?: number | null | undefined
  /** The one open beside the list (#29): its ground raised, as a list's current row is. */
  readonly current?: boolean
  readonly onPress: () => void
  readonly testID: string
}): React.JSX.Element {
  return (
    <Row
      lead={<AreaTile area={area} />}
      title={name}
      nameTestID={`${testID}-name`}
      meta={[muscles]}
      flag={flag}
      note={notes.length === 0 ? undefined : notes}
      trail={
        <>
          <BodyMap loads={loads} size="row" label={`${name}, muscles worked`} />
          {picked === undefined ? null : <PickMark order={picked} />}
        </>
      }
      // Counted, not checked: the trail says the place it was picked in.
      chosen={typeof picked === 'number' ? 'counted' : false}
      current={current}
      onPress={onPress}
      testID={testID}
    />
  )
}

/** A picker row's end: a + to pick it, or the place it was picked in, filled in chalk. */
function PickMark({ order }: { readonly order: number | null }): React.JSX.Element {
  return (
    <View style={[styles.mark, order === null ? null : styles.picked]}>
      {order === null ? (
        <Icon name="add" size="small" />
      ) : (
        <Text variant="rowTitle" tone="ink">
          {String(order)}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  mark: {
    width: ICON_BUTTON,
    height: ICON_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
    borderColor: color.border,
  },
  picked: { backgroundColor: color.text, borderColor: color.text },
})
