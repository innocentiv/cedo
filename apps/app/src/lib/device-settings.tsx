import { VERSION } from '@cedo/contract'
import { Choice, type ChoiceOption, FormError, Setting, Text } from '../ui/index.ts'
import { useInstance } from '../api/queries.ts'
import { useAuth } from '../auth/auth-provider.tsx'
import { type VersionNotice, hostOf, versionNotice } from '../auth/server.ts'
import {
  type AlertKind,
  ringsAlarms,
  tellsWhileClosed,
  useAlertKind,
  useChooseAlertKind,
} from './rest-alert-device.ts'

/**
 * The settings only this device has an answer to: how the phone tells a rest's end with cedo
 * closed, and which server the native app talks to. Settings shows each where it applies.
 */

/** What each choice does, said under it (#39): the two that tell differ most on silent. */
const ALERT_SAID: Readonly<Record<AlertKind, string>> = {
  off: 'Only the app tells you, while it is open.',
  notification:
    'cedo’s chime, and the rest counting down on the Lock Screen and in the Dynamic Island. Quiet when the phone is on silent.',
  alarm: 'cedo’s chime as an alarm, even on silent, until you stop it — and the countdown too.',
}

/** Alarm only where AlarmKit is: iOS 26 and later (#39). */
const ALERT_OPTIONS: readonly ChoiceOption<AlertKind>[] = [
  { value: 'off', label: 'Off' },
  { value: 'notification', label: 'Notification' },
  ...(ringsAlarms ? [{ value: 'alarm', label: 'Alarm' } as const] : []),
]

/**
 * Whether this device has a rest alert to set: the native app's only — a home-screen web app is
 * told nothing with cedo closed, so has nothing to choose, nor any device to ask.
 */
export const offersRestAlert = tellsWhileClosed

/**
 * How this phone tells a rest's end with cedo closed (#39): kept on the phone, which alone knows
 * what iOS allows it. Shown where `offersRestAlert`.
 */
export function RestAlertSetting(): React.JSX.Element {
  const chosen = useAlertKind()
  const { choose, refused } = useChooseAlertKind()
  return (
    <Setting
      icon="rest-alert"
      title="Rest over"
      meta={['How this phone tells you, with cedo closed']}
      testID="settings-rest-alert"
    >
      <Choice options={ALERT_OPTIONS} value={chosen} onChange={choose} testID="rest-alert-kind" />
      <Text variant="caption" tone="muted" testID="rest-alert-said">
        {ALERT_SAID[chosen]}
      </Text>
      <FormError message={refused} testID="rest-alert-error" />
    </Setting>
  )
}

/**
 * On native, which server — shown where the app keeps one, `server.base`; read here only; changing it is done signed out, from the sign-in
 * screen — and this app's version beside the server's (#78). A difference is said, never refused
 * (ADR-0032), naming the side to update. The web app is its server's own, so never shows it.
 */
export function ServerSetting(): React.JSX.Element | null {
  const { server } = useAuth()
  const instance = useInstance()
  // The web app keeps no server: its page is its server's own.
  if (server.base === null) return null
  const notice = instance.data === undefined ? null : versionNotice(VERSION, instance.data.version)
  // In agreement, the version is a value at the row's end; a difference is said under it.
  if (!instance.isError && notice === null) {
    return (
      <Setting
        icon="server"
        title="Server"
        meta={[hostOf(server.base)]}
        trail={
          <Text variant="rowTitle" tone="muted" testID="settings-version">
            {`cedo ${VERSION}`}
          </Text>
        }
        testID="settings-server"
      />
    )
  }
  return (
    <Setting icon="server" title="Server" meta={[hostOf(server.base)]} testID="settings-server">
      <Text testID="settings-version">
        {notice === null
          ? `This app is cedo ${VERSION}. Your server did not say which it is: update the older one.`
          : versionSaid(notice)}
      </Text>
    </Setting>
  )
}

function versionSaid({ app, server, update }: NonNullable<VersionNotice>): string {
  if (update === 'app')
    return `This app is cedo ${app}, and your server ${server}: update this app.`
  if (update === 'server') {
    return `Your server is cedo ${server}, and this app ${app}: update the server.`
  }
  return `This app is cedo ${app}, and your server ${server}: update the older one.`
}
