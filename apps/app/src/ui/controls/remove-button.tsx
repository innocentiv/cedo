import { useState } from 'react'
import { Button } from './button.tsx'
import { IconButton } from '../art/icon.tsx'
import { Stack } from '../layout/stack.tsx'

/**
 * Removing something from a plan edited in place (#26): the minus, asked twice — a day or an entry is
 * saved as soon as it is gone, and its id with it, so there is no taking it back. The first tap
 * turns the minus into Remove beside Cancel; the second removes. `ConfirmButton`'s rule, as a glyph —
 * or, given a `title`, as a small button of its own at a row's end: a token's Revoke.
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
  readonly onRemove: () => void
  readonly testID: string
}): React.JSX.Element {
  const [asking, setAsking] = useState(false)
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
        onPress={() => {
          setAsking(false)
        }}
        testID={`${testID}-cancel`}
      />
      <Button
        title={title ?? 'Remove'}
        kind="destructive"
        size="compact"
        onPress={() => {
          setAsking(false)
          onRemove()
        }}
        testID={`${testID}-confirm`}
      />
    </Stack>
  )
}
