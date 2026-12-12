import { useEffect, useId, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import {
  COUNT,
  type FieldEvent,
  type Typing,
  editField,
  fieldShowing,
  fieldText,
} from '@cedo/contract'
import { color, space, type } from '../tokens.ts'
import { DoneBar, onDoneBar } from './done-bar.tsx'
import { fieldBox } from './input.tsx'
import { useFocus } from './use-focus.ts'
import { Stack } from '../layout/stack.tsx'
import { Text } from '../text.tsx'

/**
 * A small caption over a numeric control, for rows of numbers side by side: a set's targets, the
 * logger's inputs, a progression's increments. Labels are lowercase, like the units beside them.
 * None over a number shown large: its unit is on its own line (`TypedNumber`'s `unit`).
 */
export function CompactField({
  label,
  children,
}: {
  readonly label: string | null
  readonly children: React.ReactNode
}): React.JSX.Element {
  return (
    <Stack gap="tight" grow>
      {label === null ? null : (
        <Text variant="caption" tone="faint">
          {label}
        </Text>
      )}
      {children}
    </Stack>
  )
}

export interface TypedNumberProps {
  /** Null means empty. An empty numeric field is not zero — zero reps is a meaningful log. */
  readonly value: number | null
  readonly onChange: (value: number | null) => void
  /** The text for a value, and what typed text means: `COUNT`, or a dimension's `fieldFor`. */
  readonly typing: Typing
  readonly placeholder?: string | undefined
  /** `large`: the next set's numbers on the workout screen — display size, typed where they stand. */
  readonly size?: 'regular' | 'large' | undefined
  /**
   * Large only: the unit, on the number's line just after it — smaller, quieter — the pair centred
   * as one: "102.5 kg".
   */
  readonly unit?: string | undefined
  readonly testID?: string | undefined
}

/** Wires a numeric input to the contract's `editField`, which holds every typing rule. */
export function TypedNumber({
  value,
  onChange,
  typing,
  placeholder,
  size = 'regular',
  unit,
  testID,
}: TypedNumberProps): React.JSX.Element {
  const [edit, setEdit] = useState(() => fieldShowing(value))
  // From the latest state, not this render's: on native two events can land before a re-render.
  const send = (event: FieldEvent): void => {
    setEdit((current) => editField(current, event, typing).edit)
  }
  if (value !== edit.value) send({ kind: 'value', value })
  // A keystroke's window closes once the render it caused has committed.
  useEffect(() => {
    if (edit.own) send({ kind: 'settled' })
  })
  const doneBarId = useId()
  const focus = useFocus(() => {
    send({ kind: 'blur' })
  })
  const shown = fieldText(edit, typing)
  const input = (
    <>
      <TextInput
        testID={testID}
        value={shown}
        {...onDoneBar(doneBarId)}
        onFocus={focus.onFocus}
        onBlur={focus.onBlur}
        /**
         * Focusing a prefilled numeric field selects it, so typing REPLACES the prescribed value.
         * Without it, tapping a field showing "8" and typing 8 logs 88 — into permanent history,
         * mid-workout, where nobody is checking.
         */
        selectTextOnFocus
        onChangeText={(text) => {
          const event = { kind: 'type', text } as const
          send(event)
          // What a keystroke emits depends on its text alone, so this render's state answers it.
          const { emit } = editField(edit, event, typing)
          if (emit !== undefined) onChange(emit)
        }}
        placeholder={placeholder}
        placeholderTextColor={color.textFaint}
        inputMode={typing.decimals ? 'decimal' : 'numeric'}
        style={[
          fieldBox.input,
          styles.numeric,
          focus.focused && size === 'regular' ? fieldBox.focused : null,
          size === 'large' ? styles.large : null,
        ]}
      />
      <DoneBar id={doneBarId} />
    </>
  )
  if (size === 'regular') return input
  /**
   * A text input is as wide as it is told, not as its text, so the unit could not sit just after
   * the number: the number's own text, unseen, sizes the box the input fills.
   */
  return (
    <Stack direction="row" align="baseline" justify="center" gap="tight">
      <View>
        <View style={styles.unseen} aria-hidden>
          <Text variant="display">{shown === '' ? (placeholder ?? ' ') : shown}</Text>
        </View>
        <View style={StyleSheet.absoluteFill}>{input}</View>
      </View>
      {unit === undefined ? null : (
        <Text variant="number" tone="faint">
          {unit}
        </Text>
      )}
    </Stack>
  )
}

export type NumberInputProps = Pick<
  TypedNumberProps,
  'value' | 'onChange' | 'placeholder' | 'testID'
>

/** A plain whole number — a count. A measured quantity is a `DimensionInput`. */
export function NumberInput(props: NumberInputProps): React.JSX.Element {
  return <TypedNumber {...props} typing={COUNT} />
}

const styles = StyleSheet.create({
  numeric: {
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    fontFamily: type.mono.fontFamily,
    fontSize: type.mono.fontSize,
  },
  unseen: { opacity: 0, paddingHorizontal: space.xs },
  large: {
    height: type.display.lineHeight,
    paddingVertical: 0,
    fontSize: type.display.fontSize,
    fontFamily: type.display.fontFamily,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    paddingHorizontal: 0,
  },
})
