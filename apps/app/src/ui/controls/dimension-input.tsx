import { useState } from 'react'
import { type Dimension, type TrackingMode, assistable, assistance, fieldFor } from '@cedo/contract'
import { useWeightUnit } from '../../lib/weight-unit.ts'
import { type ChoiceOption, Choice } from './choice.tsx'
import { CompactField, TypedNumber } from './number-input.tsx'

export interface DimensionInputProps {
  readonly dimension: Dimension
  /** Only weight reads it: on a bodyweight movement the field is weight ADDED, `+kg`. */
  readonly tracking?: TrackingMode | undefined
  /** In base units — grams, millimetres, seconds — as stored everywhere. Null means empty. */
  readonly value: number | null
  readonly onChange: (value: number | null) => void
  /**
   * Defaults to the dimension's unit. A progression increment says "Add kg". `null` for none, where
   * a column's heading says it: an item's weights, a row of three under From, Step and To.
   */
  readonly label?: string | null | undefined
  readonly size?: 'regular' | 'large' | undefined
  /**
   * The unit in the field's box, after the number, not over it: a set's targets, where the set's
   * name labels the pair — "40 kg", "5 reps".
   */
  readonly unitInside?: boolean | undefined
  /** What an empty field means, in it: "No cap" for a heaviest weight not given. */
  readonly placeholder?: string | undefined
  /** Its name said aloud with no label over it: "Dumbbells, from kg", under its column's heading. */
  readonly said?: string | undefined
  readonly testID?: string | undefined
}

/**
 * One measured quantity, typed in its display unit and handed back in base units. The unit, the
 * label, the decimals and the conversion are all the contract's (`fieldFor`): the logger, the
 * plan editor and the progression field used to decide them each for themselves, and disagreed.
 */
export function DimensionInput({
  dimension,
  tracking,
  value,
  onChange,
  label,
  size,
  unitInside = false,
  placeholder,
  said,
  testID,
}: DimensionInputProps): React.JSX.Element {
  // Weight in the person's own unit; every other dimension is the same for everyone.
  const field = fieldFor(dimension, useWeightUnit())
  const canAssist = tracking !== undefined && assistable(dimension, tracking)
  /**
   * Assistance is NEGATIVE added weight (#19), and a minus sign cannot be typed on a phone's number
   * pad — so the number typed is the size, and the toggle its sign. The rules are the contract's
   * (`assistance`); this keeps only the last sign seen, for a field emptied on the way to retyping.
   */
  const [remembered, setRemembered] = useState(() => assistance.remembered(value, false))
  const assisted = canAssist && assistance.of(value, remembered)
  const change = (next: number | null) => {
    setRemembered(assistance.remembered(next, assisted))
    onChange(next)
  }
  const caption = label ?? field.unit(tracking, assisted)
  const large = size === 'large'
  const inline = large || unitInside
  const input = (
    <TypedNumber
      value={canAssist ? assistance.shown(value) : value}
      onChange={(typed) => {
        change(canAssist ? assistance.stored(typed, assisted) : typed)
      }}
      typing={field}
      placeholder={placeholder}
      said={said}
      size={size}
      // Shown large, or in its box, the unit is said on the number's line; otherwise it labels it.
      unit={inline ? caption : undefined}
      testID={testID}
    />
  )
  return (
    <CompactField label={inline || label === null ? null : caption}>
      {input}
      {canAssist ? (
        <Choice
          options={ASSISTANCE}
          value={assisted ? 'assisted' : 'added'}
          onChange={(chosen) => {
            const toAssisted = chosen === 'assisted'
            setRemembered(toAssisted)
            onChange(assistance.turned(value, toAssisted))
          }}
          testID={`${testID ?? 'weight'}-assistance`}
        />
      ) : null}
    </CompactField>
  )
}

const ASSISTANCE: readonly ChoiceOption<'added' | 'assisted'>[] = [
  { value: 'added', label: 'Added' },
  { value: 'assisted', label: 'Assisted' },
]
