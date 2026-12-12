import type { WeekDay as Day } from '@cedo/contract'
import { WeekDay } from '../art/week-day.tsx'
import { Stack } from '../layout/stack.tsx'

/** The week at a glance (#25): a mark per day, Monday first (`WeekDay`). */
export function WeekStrip({
  days,
  testID,
}: {
  readonly days: readonly Day[]
  readonly testID: string
}): React.JSX.Element {
  return (
    <Stack direction="row" gap="label" testID={testID}>
      {days.map((day) => (
        <WeekDay
          key={day.index}
          day={day}
          testID={`${testID}-${String(day.index)}${day.trained ? '-trained' : ''}`}
        />
      ))}
    </Stack>
  )
}
