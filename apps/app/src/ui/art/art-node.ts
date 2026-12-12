/**
 * A shape of the design's art, as `scripts/design-assets.ts` compiles it from an SVG source: a tag
 * `react-native-svg` draws, the props it takes, and what it holds. Paint in `currentColor` takes the
 * colour of the text it sits with (ADR-0035).
 */
export interface ArtNode {
  readonly tag: 'path' | 'rect' | 'circle' | 'g' | 'mask'
  readonly props: Readonly<Record<string, string>>
  readonly children?: readonly ArtNode[]
}
