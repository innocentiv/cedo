import { Icon, IconButton } from '../art/icon.tsx'
import { InlineProse } from '../prose.tsx'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'

/**
 * What the session is on, atop its block (#24): the exercise's name, how to do it, and the plan's
 * cue under them beside the cue's whistle — drawn as written, bold and links included (#51). In
 * `ink` on its area's colour.
 */
export function FocusHeading({
  name,
  cue,
  onHowTo,
  ink,
  testID,
}: {
  readonly name: string
  readonly cue: string | null
  /** How to do it — absent where there is nothing more to show than its name. */
  readonly onHowTo?: (() => void) | undefined
  readonly ink: boolean
  readonly testID: string
}): React.JSX.Element {
  const tone = ink ? 'ink' : 'default'
  return (
    <Stack gap="group">
      <Stack direction="row" align="center" gap="group">
        <Stack grow>
          <Text variant="title" tone={tone} testID={`${testID}-name`}>
            {name}
          </Text>
        </Stack>
        {onHowTo === undefined ? null : (
          <IconButton
            name="how-to"
            label="How to do it"
            ink={ink}
            onPress={onHowTo}
            testID={`${testID}-how-to`}
          />
        )}
      </Stack>
      {cue === null ? null : (
        <Stack direction="row" align="flex-start" gap="label">
          <Icon name="cue" tone={tone} size="inline" />
          <Stack grow>
            <InlineProse text={cue} tone={tone} testID={`${testID}-cue`} />
          </Stack>
        </Stack>
      )}
    </Stack>
  )
}
