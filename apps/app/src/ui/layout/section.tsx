import { Stack } from './stack.tsx'
import { Text } from '../text.tsx'

/**
 * A section of a screen: its heading, sentence case, a muted line under it if it needs one, an
 * action at the heading's end, and what it holds (docs/design/README.md, "Layout").
 */
export function Section({
  title,
  line,
  action,
  children,
  testID,
}: {
  readonly title: string
  readonly line?: string | undefined
  readonly action?: React.ReactNode
  readonly children: React.ReactNode
  readonly testID?: string | undefined
}): React.JSX.Element {
  return (
    <Stack gap="group" testID={testID}>
      <Stack gap="tight">
        <Stack direction="row" align="center" gap="group">
          <Stack grow>
            <Text variant="heading">{title}</Text>
          </Stack>
          {action}
        </Stack>
        {line === undefined ? null : (
          <Text variant="meta" tone="muted">
            {line}
          </Text>
        )}
      </Stack>
      {children}
    </Stack>
  )
}
