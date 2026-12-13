import { elapsedS, formatDuration } from '@cedo/contract'
import { Text } from '../ui/index.ts'
import { useNow } from './use-now.ts'

/**
 * How long a session has run, ticking each second while it runs — its own part, so only it
 * redraws — or how long it took, once finished. On the start button in ink on yellow, on Today's
 * card muted, in the session's block in ink.
 */
export function RunningClock({
  startedAt,
  endedAt = null,
  variant,
  tone,
  testID,
}: {
  readonly startedAt: string
  readonly endedAt?: string | null
  readonly variant: 'clock' | 'timer'
  readonly tone: 'onAccent' | 'muted' | 'ink' | 'default'
  readonly testID?: string | undefined
}): React.JSX.Element {
  const now = useNow(endedAt === null)
  return (
    <Text variant={variant} tone={tone} testID={testID}>
      {formatDuration(elapsedS(startedAt, endedAt === null ? now : Date.parse(endedAt)))}
    </Text>
  )
}
