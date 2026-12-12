import { useWindowDimensions } from 'react-native'
import { SIDE_BY_SIDE_MIN_WIDTH, TABLET_MIN_WIDTH } from './tokens.ts'

type Layout = 'phone' | 'tablet'

/**
 * The only layout branch in the app. A screen asks for this and picks between one column and two;
 * it never reads a raw width. See docs/08-frontend.md.
 */
export function useLayout(): Layout {
  const { width } = useWindowDimensions()
  return width >= TABLET_MIN_WIDTH ? 'tablet' : 'phone'
}

/**
 * Whether a screen's two columns have room side by side: the kit's own question, asked by `Screen`
 * and `Columns`, never by a screen. From 768 the sidebar takes 240 of the width, which leaves two
 * columns too narrow for a history row (the 768 mocks): they stand one under the other until 1024.
 */
export function useSideBySide(): boolean {
  const { width } = useWindowDimensions()
  return width >= SIDE_BY_SIDE_MIN_WIDTH
}
