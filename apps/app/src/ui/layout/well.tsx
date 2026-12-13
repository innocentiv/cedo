import { StyleSheet, View } from 'react-native'
import { STEPPER, color, space } from '../tokens.ts'

/**
 * A well sunk into a card or a sheet, in the floor's colour: something read inside it — a workout's
 * notes in the session's menu, a cue in how to do an exercise.
 */
export function Well({
  children,
  testID,
}: {
  readonly children: React.ReactNode
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <View testID={testID} style={styles.well}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  well: { backgroundColor: color.bg, borderRadius: STEPPER.radius, padding: space.md },
})
