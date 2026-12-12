import { StyleSheet } from 'react-native'
import { color, radius, stroke } from '../tokens.ts'

/**
 * The look of a list's filters (`FilterRow`): one bar, a line between its segments. Each segment
 * after the first draws the line before it. The library's phase of the redesign redraws it.
 */
export const segmented = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderRadius: radius.control,
    borderWidth: stroke.hairline,
    borderColor: color.border,
    overflow: 'hidden',
  },
  divided: { borderLeftWidth: stroke.hairline, borderLeftColor: color.border },
})
