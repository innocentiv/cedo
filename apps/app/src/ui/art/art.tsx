import { useId } from 'react'
import { Circle, G, Mask, Path, Rect } from 'react-native-svg'
import type { ArtNode } from './art-node.ts'

/** What draws each tag a source may hold (`scripts/design-assets.ts` refuses any other). */
const DRAWN = {
  path: Path,
  rect: Rect,
  circle: Circle,
  g: G,
  mask: Mask,
} as const satisfies Record<ArtNode['tag'], unknown>

/**
 * A compiled shape of the design's art, in `currentColor`: the colour of the `Svg` it is drawn in.
 *
 * Its masks' ids are made this drawing's own. A web page holds every drawing of an icon at once,
 * the screens a stack keeps behind the one shown among them, and a mask found by an id shared with
 * a hidden drawing is not drawn: the icon on screen would lose its tinted half.
 */
export function ArtShape({ node }: { readonly node: ArtNode }): React.JSX.Element {
  return <Shape node={node} own={useId().replaceAll(/[^a-zA-Z0-9]/gu, '')} />
}

function Shape({ node, own }: { readonly node: ArtNode; readonly own: string }): React.JSX.Element {
  const Drawn = DRAWN[node.tag]
  const props = Object.fromEntries(
    Object.entries(node.props).map(([name, value]) => [
      name,
      name === 'id'
        ? `${value}-${own}`
        : name === 'mask'
          ? value.replace(/\)$/u, `-${own})`)
          : value,
    ]),
  )
  return (
    <Drawn {...props}>
      {node.children?.map((child, at) => (
        // In the order drawn, which never changes: the art is compiled, not data.
        // oxlint-disable-next-line react/no-array-index-key
        <Shape key={at} node={child} own={own} />
      ))}
    </Drawn>
  )
}
