import { StyleSheet, View } from 'react-native'
import { Text } from '../text.tsx'
import { AVATAR, color, radius } from '../tokens.ts'

/** Someone, before their name: their initial in a disc — who is signed in, an athlete in a list. */
export function Avatar({ name }: { readonly name: string }): React.JSX.Element {
  return (
    <View style={styles.avatar}>
      <Text variant="initial">{name.charAt(0).toUpperCase()}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
