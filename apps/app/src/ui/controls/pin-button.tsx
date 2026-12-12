import { IconButton } from '../art/icon.tsx'

export interface PinButtonProps {
  readonly pinned: boolean
  readonly onToggle: () => void
  readonly busy?: boolean
  readonly edge?: 'start' | 'end' | undefined
  readonly testID: string
}

/**
 * Pins what you can see, or unpins it — for the "Pinned" filter of the list it is in. Small beside
 * which group it is in: rarely used, so it takes no line of its own. It draws what a tap does, as it
 * says it aloud — a pin, or a pin struck through while pinned, then in chalk where the unpinned is
 * muted: yellow is a screen's one main action (docs/design/README.md). Inert while the last tap is in flight, so a double tap
 * does not pin and unpin. Its refusal is shown by the line it sits in.
 */
export function PinButton({
  pinned,
  onToggle,
  busy = false,
  edge,
  testID,
}: PinButtonProps): React.JSX.Element {
  return (
    <IconButton
      name={pinned ? 'unpin' : 'pin'}
      label={pinned ? 'Unpin' : 'Pin'}
      tone={pinned ? 'default' : 'muted'}
      size="small"
      busy={busy}
      edge={edge}
      onPress={onToggle}
      testID={testID}
    />
  )
}
