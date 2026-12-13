import type { MarkedSet } from '@cedo/contract'
import { Mark } from '../art/mark.tsx'
import { Stack } from '../layout/stack.tsx'

/**
 * An entry's sets at a glance, in order (#24), as marks: the next chalk and ringed, those done
 * filled, a personal best its trophy, a warm-up its icon, one waiting for a signal dashed. Progress
 * only, never a button (#63): the set just logged is taken back where it was logged, and any other
 * is fixed in the session's list.
 */
export function SetMarks({
  sets,
  ink,
  testID,
}: {
  readonly sets: readonly MarkedSet[]
  /** On an area's colour. */
  readonly ink: boolean
  readonly testID: string
}): React.JSX.Element {
  return (
    <Stack direction="row" gap="label" wrap testID={testID}>
      {sets.map((set) => (
        <Mark
          key={set.key}
          look={set.mark}
          label={set.label}
          warmup={set.isWarmup}
          ink={ink}
          said={`${set.isWarmup ? 'Warm-up' : 'Set'} ${set.label}, ${set.mark}`}
          testID={`${testID}-${set.key}`}
        />
      ))}
    </Stack>
  )
}
