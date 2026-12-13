import { useState } from 'react'
import { Button } from './button.tsx'
import { IconButton } from '../art/icon.tsx'
import { Stack } from '../layout/stack.tsx'

/**
 * Removing something at a row's end, asked twice where it stands: a day or an entry of a plan edited
 * in place (#26), saved as soon as it is gone and its id with it; a weigh-in; a group's member; a
 * token. The first tap turns the minus — or, given a `title`, a small button saying it: a token's
 * Revoke — into the same words beside Cancel; the second removes. `ConfirmButton`'s rule, in a row.
 * A removal sent to the server keeps asking, busy, until it settles: one shown again at once could be
 * sent twice, and a token read as revoked while it still works.
 */
export function RemoveButton({
  label,
  title,
  onRemove,
  testID,
}: {
  /** What is removed, said aloud: "Remove Lower A". */
  readonly label: string
  /** Said on it in place of the minus, where the glyph would not say it: "Revoke". */
  readonly title?: string | undefined
  readonly onRemove: () => void | Promise<void>
  readonly testID: string
}): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  const [removing, setRemoving] = useState(false)
  const ask = () => {
    setAsking(true)
  }
  if (!asking && title !== undefined) {
    return <Button title={title} kind="destructive" size="compact" onPress={ask} testID={testID} />
  }
  if (!asking) {
    return <IconButton name="remove" label={label} onPress={ask} testID={testID} />
  }
  return (
    <Stack direction="row" align="center" gap="tight">
      <Button
        title="Cancel"
        kind="ghost"
        size="compact"
        disabled={removing}
        onPress={() => {
          setAsking(false)
        }}
        testID={`${testID}-cancel`}
      />
      <Button
        title={title ?? 'Remove'}
        kind="destructive"
        size="compact"
        busy={removing}
        onPress={() => {
          setRemoving(true)
          void Promise.resolve(onRemove()).finally(() => {
            setRemoving(false)
            setAsking(false)
          })
        }}
        testID={`${testID}-confirm`}
      />
    </Stack>
  )
}
