import { Stack } from 'expo-router'
import { useRestAlertsInApp } from '../../../src/lib/rest-alert-device.ts'

/**
 * Each tab owns a stack, so a screen pushed onto it keeps the tab's history and the back gesture. Today's
 * holds the session, where a tap on a rest's end told with the app closed goes (#39).
 */
export default function TabStack(): React.JSX.Element {
  useRestAlertsInApp()
  return <Stack screenOptions={{ headerShown: false }} />
}
