import { REST_EXTENSION_S, formatDuration } from '@cedo/contract'
import { Button } from '../controls/button.tsx'
import { TimerButton } from '../controls/timer-button.tsx'
import { FormError } from '../layout/feedback.tsx'
import { IconButton } from '../art/icon.tsx'
import { LastSet, type LastSetProps } from './last-set.tsx'
import { Stack } from '../layout/stack.tsx'

/**
 * The set just logged, while it can still be taken back where it was logged (#63): while its rest
 * runs, or — no rest after it — until the next set. What the screen hands the logger to show in
 * Log's place.
 */
export interface JustLogged {
  /** The rest running, or null: none follows the set, and Log stays, beside Undo. */
  readonly rest: {
    readonly left: number
    /** How long the rest is, its +30 s in it: what `left` counts down from. */
    readonly of: number
    /** +30 s: a tap on the countdown. */
    readonly onExtend: () => void
    readonly onSkip: () => void
    /** Offered while nothing tells this phone a rest's end with the app closed (#39). */
    readonly onTell: (() => void) | null
  } | null
  /** Null while the set waits for a signal: there is nothing on the server to take back yet. */
  readonly onUndo: (() => void) | null
  readonly set: Omit<LastSetProps, 'testID'>
  /** A +30 s or a skip refused — or notifications, by iOS. */
  readonly error: string | null
}

/**
 * Where Log was, once a set is logged (#63) — a time control for what is linear in time: Undo, the
 * rest counting down, and Skip. Tapping the countdown adds 30 s; its chalk bar is what is still to
 * run. With no rest running, Undo sits beside `log`, the logger's own button; where nothing more is
 * logged — the day done — beside nothing. The set just logged is said under it, where Undo's effect
 * is seen. Once the rest is over none of it is shown: the chime says so, and Log is back.
 */
export function AfterSet({
  after,
  log,
}: {
  readonly after: JustLogged
  readonly log: React.ReactNode
}): React.JSX.Element {
  const { rest, onUndo } = after
  return (
    <Stack gap="label">
      <Stack direction="row" align="center" gap="label" testID="rest-control">
        {onUndo === null ? null : (
          <IconButton
            name="undo"
            label="Undo the set just logged"
            onPress={onUndo}
            testID="rest-control-undo"
          />
        )}
        <Stack grow>
          {rest === null ? (
            log
          ) : (
            <TimerButton
              label="Rest"
              clock={formatDuration(rest.left)}
              left={rest.left / rest.of}
              adds={`${String(REST_EXTENSION_S)} s`}
              said={`Rest, ${formatDuration(rest.left)} left. Add ${String(REST_EXTENSION_S)} seconds`}
              onPress={rest.onExtend}
              testID="rest-control-more"
              clockTestID="rest-control-left"
            />
          )}
        </Stack>
        {rest === null ? null : (
          <IconButton
            name="skip-rest"
            label="Skip the rest"
            onPress={rest.onSkip}
            testID="rest-control-skip"
          />
        )}
      </Stack>
      {rest?.onTell == null ? null : (
        <Button
          title="Tell me when rest is over"
          kind="ghost"
          onPress={rest.onTell}
          testID="rest-control-tell"
        />
      )}
      <FormError message={after.error} testID="rest-error" />
      <LastSet {...after.set} testID="last-set" />
    </Stack>
  )
}

/** Log, under the thumb — or, once a set is logged, the set just logged in its place (#63). */
export function LogSlot({
  after,
  action,
  value,
  busy,
  onLog,
  testID,
}: {
  readonly after: JustLogged | null
  /** The button's words: "Log set 3". */
  readonly action: string
  /** What it logs, at its far end: `8 × 60 kg`. */
  readonly value: string
  readonly busy: boolean
  readonly onLog: () => void
  readonly testID: string
}): React.JSX.Element {
  const log = (
    <Button
      title={action}
      icon="log-set"
      value={value}
      busy={busy}
      onPress={onLog}
      testID={testID}
    />
  )
  return after === null ? log : <AfterSet after={after} log={log} />
}
