import { Stack } from 'expo-router'

/** Each tab owns a stack, so a screen pushed onto it keeps the tab's history and the back gesture. */
export default function TabStack(): React.JSX.Element {
  return <Stack screenOptions={{ headerShown: false }} />
}
