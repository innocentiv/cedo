import { Button } from '../controls/button.tsx'
import { Card } from '../layout/card.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'

export interface LastSetProps {
  readonly title: string
  readonly effort: string
  readonly best: boolean
  readonly waiting: boolean
  /** "+ set": another beyond the prescription, once the set's entry has all it asked for. */
  readonly onAnother?: (() => void) | undefined
  readonly testID: string
}

/**
 * The set just logged (#24), under the rest control that can take it back (#63): what it was — its
 * reserve with it, said before it was logged (#37) — and whether it was a personal best. A set
 * still waiting for a signal is said so: there is nothing to take back until the server has it.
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
    <Card testID={testID}>
      <Stack gap="group">
        <Stack direction="row" align="center" gap="label">
          <Stack grow gap="tight">
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {title}
            </Text>
            <Stack direction="row" align="baseline" gap="group" wrap>
              <Text variant="number" testID={`${testID}-effort`}>
                {effort}
              </Text>
              {best ? (
                <Text variant="label" tone="best" testID={`${testID}-best`}>
                  Personal best
                </Text>
              ) : null}
            </Stack>
          </Stack>
          {onAnother === undefined ? null : (
            <Button
              title="+ set"
              variant="secondary"
              size="small"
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
    </Card>
  )
}
