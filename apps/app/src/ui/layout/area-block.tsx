import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Area } from '@cedo/contract'
import { AREA_BLOCK, art, color } from '../tokens.ts'
import { useLayout } from '../use-layout.ts'
import { Stack } from './stack.tsx'

/**
 * The session's block (ADR-0033): its header, and the exercise in focus — its name, its cue, its
 * sets — on the exercise's area's colour, everything on it in ink. With no exercise in focus, or
 * one with no area, the card's neutral ground, in chalk. At the top of a phone, edge to edge and
 * under the status bar; atop the main column on a desktop (`Screen`'s `block`).
 */
export function AreaBlock({
  area,
  children,
  testID,
}: {
  readonly area: Area | null
  readonly children: React.ReactNode
  readonly testID?: string | undefined
}): React.JSX.Element {
  const insets = useSafeAreaInsets()
  const desk = useLayout() === 'tablet'
  return (
    <View
      testID={testID}
      style={[
        styles.block,
        desk ? styles.card : { ...styles.bleed, paddingTop: insets.top + AREA_BLOCK.top },
        { backgroundColor: area === null ? color.surface : art.area[area] },
      ]}
    >
      <Stack gap="group">{children}</Stack>
    </View>
  )
}

const styles = StyleSheet.create({
  block: {
    paddingTop: AREA_BLOCK.top,
    paddingHorizontal: AREA_BLOCK.side,
    paddingBottom: AREA_BLOCK.bottom,
  },
  card: { borderRadius: AREA_BLOCK.radius },
  bleed: {
    borderBottomLeftRadius: AREA_BLOCK.radius,
    borderBottomRightRadius: AREA_BLOCK.radius,
  },
})
