import { Button } from '../controls/button.tsx'
import { Meta } from '../meta.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'

export interface LastSetProps {
  /** `Set 2 of Bench Press logged`. */
  readonly title: string
  /** What it said, as pieces: `['8 × 60 kg', '2 in reserve']`. */
  readonly effort: readonly string[]
  readonly best: boolean
  readonly waiting: boolean
  /** "+ set": another beyond the prescription, once the set's entry has all it asked for. */
  readonly onAnother?: (() => void) | undefined
  readonly testID: string
}

/**
 * The set just logged (#24), under the rest control that can take it back (#63): a line beside its
 * check — or its trophy, a personal best — saying which it was, what it was, and its reserve, said
 * before it was logged (#37). A set still waiting for a signal is said so: there is nothing to take
 * back until the server has it.
 */
export function LastSet({
  title,
  effort,
  best,
  waiting,
  onAnother,
  testID,
}: LastSetProps): React.JSX.Element {
  return (
    <Stack gap="tight" testID={testID}>
      <Stack direction="row" align="center" gap="label">
        <Stack grow direction="row" gap="group" wrap>
          <Meta pieces={[{ text: title, icon: 'check' }]} />
          <Meta pieces={effort} testID={`${testID}-effort`} />
          {best ? (
            <Meta
              pieces={[{ text: 'A personal best', icon: 'personal-best', tone: 'best' }]}
              testID={`${testID}-best`}
            />
          ) : null}
        </Stack>
        {onAnother === undefined ? null : (
          <Button
            title="+ set"
            kind="secondary"
            size="compact"
            onPress={onAnother}
            testID={`${testID}-another`}
          />
        )}
      </Stack>
      {waiting ? (
        <Text variant="caption" tone="muted" testID={`${testID}-waiting`}>
          Waiting for a signal — kept, and sent when it is back.
        </Text>
      ) : null}
    </Stack>
  )
}
