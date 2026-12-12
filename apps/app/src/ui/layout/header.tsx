import { IconButton } from '../art/icon.tsx'
import { Stack } from './stack.tsx'
import { Text } from '../text.tsx'

/**
 * A top-level screen's header (docs/design/README.md, "Navigation"): its title, and its buttons at
 * the right. No back, and no logo.
 */
export function TopHeader({
  title,
  action,
  titleTestID,
}: {
  readonly title: string
  readonly action?: React.ReactNode
  readonly titleTestID?: string | undefined
}): React.JSX.Element {
  return (
    <Stack direction="row" align="center" gap="group">
      <Stack grow>
        <Text variant="title" accessibilityRole="header" testID={titleTestID}>
          {title}
        </Text>
      </Stack>
      {action}
    </Stack>
  )
}

/**
 * A pushed screen's header: back, its title, and at the right what it needs — a clock, a menu. A
 * pushed screen has no dock, so this back is the way out of it.
 */
export function PushedHeader({
  title,
  onBack,
  backTestID,
  action,
  titleTestID,
}: {
  readonly title: string
  readonly onBack: () => void
  readonly backTestID: string
  readonly action?: React.ReactNode
  readonly titleTestID?: string | undefined
}): React.JSX.Element {
  return (
    <Stack direction="row" align="center" gap="group">
      <IconButton name="back" label="Back" onPress={onBack} testID={backTestID} />
      <Stack grow>
        <Text variant="titleCompact" accessibilityRole="header" testID={titleTestID}>
          {title}
        </Text>
      </Stack>
      {action}
    </Stack>
  )
}
