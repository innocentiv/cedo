import { elapsedS, formatDuration } from '@cedo/contract'
import { Text } from '../ui/index.ts'
import { useNow } from './use-now.ts'

/**
 * How long a session has run, ticking each second: its own part, so only it redraws. On the start
 * button, in ink on yellow; on Today's card, muted beside "In progress".
 */
export function RunningClock({
  startedAt,
  on,
}: {
  readonly startedAt: string
  /** What it is drawn on: the yellow start button, or a card. */
  readonly on: 'accent' | 'card'
}): React.JSX.Element {
  const now = useNow(true)
  return (
    <Text
      variant={on === 'accent' ? 'clock' : 'timer'}
      tone={on === 'accent' ? 'onAccent' : 'muted'}
    >
      {formatDuration(elapsedS(startedAt, now))}
    </Text>
  )
}
