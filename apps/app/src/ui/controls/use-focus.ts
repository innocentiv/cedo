import { useState } from 'react'
import type { NativeSyntheticEvent, TargetedEvent } from 'react-native'

/** Whether the field has the keyboard — its border turns chalk — and what to do as it leaves. */
export function useFocus(leave: (() => void) | undefined): {
  readonly focused: boolean
  readonly onFocus: (event: NativeSyntheticEvent<TargetedEvent>) => void
  readonly onBlur: () => void
} {
  const [focused, setFocused] = useState(false)
  return {
    focused,
    onFocus: () => {
      setFocused(true)
    },
    onBlur: () => {
      setFocused(false)
      leave?.()
    },
  }
}
