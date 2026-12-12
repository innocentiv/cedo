import { StyleSheet, TextInput } from 'react-native'
import { CONTROL_HEIGHT, color, radius, space, stroke, type } from '../tokens.ts'
import { GrowingInput } from './growing-input.tsx'
import { useFocus } from './use-focus.ts'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'

export interface FieldProps {
  readonly label: string
  readonly error?: string | undefined
  readonly hint?: string | undefined
  readonly children: React.ReactNode
}

/** Label, control, and the one place an error message is allowed to appear under a control. */
export function Field({ label, error, hint, children }: FieldProps): React.JSX.Element {
  return (
    <Stack gap="label">
      <Text variant="fieldLabel" tone="muted">
        {label}
      </Text>
      {children}
      {error === undefined ? null : (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      )}
      {error === undefined && hint !== undefined ? (
        <Text variant="caption" tone="faint">
          {hint}
        </Text>
      ) : null}
    </Stack>
  )
}

export interface InputProps {
  readonly value: string
  readonly onChangeText: (value: string) => void
  readonly placeholder?: string | undefined
  readonly secure?: boolean
  readonly autoFocus?: boolean
  readonly autoCapitalize?: 'none' | 'sentences'
  /** The keyboard: `url` for a server's address (#78), with `/` and `.` at hand. */
  readonly inputMode?: 'text' | 'url'
  /**
   * What the field holds, for the password manager: an account's `username`, the password it
   * signs in with, or a `new-password` it is about to have — so the iOS Keychain offers to fill
   * the one and save the other.
   */
  readonly autoComplete?: 'username' | 'current-password' | 'new-password' | 'name' | undefined
  /**
   * Text in paragraphs: the box grows with what is written, to a dozen lines, then scrolls
   * inside — so long notes are read whole while they are written, not through two lines (#51).
   */
  readonly multiline?: boolean
  /**
   * One line that wraps, for a cue (#51): all of it shows while it is written, and Enter submits
   * rather than starting a second line. Ignored when `multiline`.
   */
  readonly wraps?: boolean
  readonly invalid?: boolean
  readonly onSubmitEditing?: (() => void) | undefined
  /** When the field is left: where a text kept as it is written is saved. */
  readonly onBlur?: (() => void) | undefined
  /**
   * A name edited where it is read (#26), with no box — tapping it is how it is renamed: a
   * workout's and its days', in the display face (`titleCompact`). `field`, the default, is a
   * boxed input.
   */
  readonly look?: 'field' | 'titleCompact'
  readonly testID?: string | undefined
}

export function Input({
  value,
  onChangeText,
  placeholder,
  secure = false,
  autoFocus = false,
  autoCapitalize = 'none',
  inputMode = 'text',
  autoComplete,
  multiline = false,
  wraps = false,
  invalid = false,
  onSubmitEditing,
  onBlur,
  look = 'field',
  testID,
}: InputProps): React.JSX.Element {
  const focus = useFocus(onBlur)
  if (multiline || wraps) {
    return (
      <GrowingInput
        value={value}
        onChangeText={onChangeText}
        shape={multiline ? 'paragraphs' : 'line'}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoCapitalize={autoCapitalize}
        invalid={invalid}
        onSubmitEditing={onSubmitEditing}
        onBlur={onBlur}
        testID={testID}
      />
    )
  }
  return (
    <TextInput
      testID={testID}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={color.textFaint}
      secureTextEntry={secure}
      autoFocus={autoFocus}
      autoCapitalize={autoCapitalize}
      inputMode={inputMode}
      autoComplete={autoComplete}
      autoCorrect={false}
      onSubmitEditing={onSubmitEditing}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      submitBehavior="blurAndSubmit"
      style={[
        fieldBox.input,
        focus.focused ? fieldBox.focused : null,
        look === 'field' ? null : [styles.inline, type[look]],
        invalid ? fieldBox.invalid : null,
      ]}
    />
  )
}

/** A field's box: a line round it, chalk while it has the keyboard, red when what it holds is refused. */
/** A field's box, without its text: a box that holds a number and its unit as one field. */
const BOX = {
  minHeight: CONTROL_HEIGHT,
  paddingHorizontal: space.md,
  borderRadius: radius.control,
  backgroundColor: color.bg,
  borderWidth: stroke.hairline,
  borderColor: color.border,
} as const

export const fieldBox = StyleSheet.create({
  box: BOX,
  input: {
    ...BOX,
    color: color.text,
    fontSize: type.body.fontSize,
    fontFamily: type.body.fontFamily,
  },
  focused: { borderColor: color.text },
  invalid: { borderColor: color.danger },
})

const styles = StyleSheet.create({
  inline: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    paddingHorizontal: 0,
  },
})
