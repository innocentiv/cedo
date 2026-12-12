import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { color, gap, space } from '../tokens.ts'
import { Text } from '../text.tsx'
import { Button } from '../controls/button.tsx'
import { Card } from './card.tsx'
import { Stack } from './stack.tsx'

export function Spinner({ testID }: { readonly testID?: string | undefined }): React.JSX.Element {
  return (
    <View testID={testID} style={styles.centre}>
      <ActivityIndicator color={color.textMuted} />
    </View>
  )
}

export interface EmptyProps {
  readonly title: string
  readonly detail?: string | undefined
  readonly action?: { readonly title: string; readonly onPress: () => void }
  /**
   * A card where the list's first item would be, when what fills the list sits right under it: the
   * plans list's New plan. Centred in the space otherwise.
   */
  readonly card?: boolean
  readonly testID?: string | undefined
}

/** Empty states are a designed screen, not an accident. Every list has one. */
export function Empty({
  title,
  detail,
  action,
  card = false,
  testID,
}: EmptyProps): React.JSX.Element {
  if (card) {
    return (
      <Card testID={testID}>
        <Stack gap="group">
          <Stack gap="tight">
            <Text variant="heading">{title}</Text>
            {detail === undefined ? null : <Text tone="muted">{detail}</Text>}
          </Stack>
          {action === undefined ? null : (
            <Button title={action.title} onPress={action.onPress} kind="secondary" />
          )}
        </Stack>
      </Card>
    )
  }
  return (
    <View testID={testID} style={[styles.centre, styles.spaced]}>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {detail === undefined ? null : (
        <Text tone="muted" align="center">
          {detail}
        </Text>
      )}
      {action === undefined ? null : (
        <Button title={action.title} onPress={action.onPress} kind="secondary" />
      )}
    </View>
  )
}

export interface FormErrorProps {
  /** Null renders nothing, so a call site never needs a conditional around it. */
  readonly message: string | null
  readonly testID?: string | undefined
}

/** The whole-form error line, above the submit button. Every form shows failures the same way. */
export function FormError({ message, testID }: FormErrorProps): React.JSX.Element | null {
  if (message === null) return null
  return (
    <Text tone="danger" testID={testID}>
      {message}
    </Text>
  )
}

export interface ErrorNoticeProps {
  readonly message: string
  readonly onRetry?: (() => void) | undefined
  readonly testID?: string | undefined
}

/**
 * A failed request, rendered where the content would have been. `testID="error-notice"` so the
 * WebView harness can assert its absence on a healthy route. See docs/10-testing.md.
 */
export function ErrorNotice({
  message,
  onRetry,
  testID = 'error-notice',
}: ErrorNoticeProps): React.JSX.Element {
  return (
    <View testID={testID} style={[styles.centre, styles.spaced]}>
      <Text tone="danger" align="center">
        {message}
      </Text>
      {onRetry === undefined ? null : (
        <Button title="Try again" onPress={onRetry} kind="secondary" />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  spaced: { gap: gap.group },
})
