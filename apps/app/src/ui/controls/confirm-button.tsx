import { useState } from 'react'
import type { IconName } from '../art/icon.tsx'
import { Button } from './button.tsx'
import { FormError } from '../layout/feedback.tsx'
import { Stack } from '../layout/stack.tsx'

export interface ConfirmButtonProps {
  /** What it does — "Delete", "Remove", "Leave". */
  readonly title: string
  readonly onConfirm: () => Promise<void>
  readonly busy?: boolean
  /** Why the server refused it, shown where it was asked — not at the top of a long screen. */
  readonly error?: string | null
  /** Compact beside other compact actions, as on a note (#41); asking again is always full size. */
  readonly size?: 'compact' | 'regular'
  /**
   * `primary` for the one final step a screen is for — finishing a session — not a removal;
   * `secondary` for a move that takes nothing away, if felt by others: a transfer.
   */
  readonly kind?: 'destructive' | 'primary' | 'secondary'
  readonly icon?: IconName | undefined
  readonly testID: string
}

/**
 * An action that cannot be taken back, asked twice: the first tap turns it into "<title> — tap again
 * to confirm" beside Cancel, the second does it. In the app's own UI, never a browser dialog — which
 * would also block the e2e WebView. Every destructive action uses this one, so none invents its own.
 *
 * Once the action settles it asks again: a refused delete left armed would send the same request on
 * the next tap, unasked.
 */
export function ConfirmButton({
  title,
  onConfirm,
  busy = false,
  error = null,
  size = 'regular',
  kind = 'destructive',
  icon,
  testID,
}: ConfirmButtonProps): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  return (
    <Stack gap="tight">
      {asking ? (
        <Stack direction="row" gap="label">
          <Button
            title="Cancel"
            kind="secondary"
            grow
            disabled={busy}
            onPress={() => {
              setAsking(false)
            }}
            testID={`${testID}-cancel`}
          />
          <Button
            title={`${title} — tap again to confirm`}
            kind={kind}
            grow
            busy={busy}
            onPress={() => {
              void onConfirm().finally(() => {
                setAsking(false)
              })
            }}
            testID={`${testID}-confirm`}
          />
        </Stack>
      ) : (
        <Button
          title={title}
          kind={kind}
          icon={icon}
          size={size}
          onPress={() => {
            setAsking(true)
          }}
          testID={testID}
        />
      )}
      <FormError message={error} testID={`${testID}-error`} />
    </Stack>
  )
}
