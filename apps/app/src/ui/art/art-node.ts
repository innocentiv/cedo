/** The elements of an SVG source that `react-native-svg` draws, and so the art may hold. */
export const ART_TAGS = ['path', 'rect', 'circle', 'g', 'mask'] as const

/**
 * A shape of the design's art, as `scripts/design-assets.ts` compiles it from an SVG source: a tag
 * `react-native-svg` draws, the props it takes, and what it holds. Paint in `currentColor` takes the
 * colour of the text it sits with (ADR-0035).
 */
export interface ArtNode {
  readonly tag: (typeof ART_TAGS)[number]
  readonly props: Readonly<Record<string, string>>
  readonly children?: readonly ArtNode[]
}
