import { describe, expect, test } from 'bun:test'
import { AREAS, MUSCLES } from '@cedo/contract'
import { AREA_GLYPHS } from '../src/ui/art/areas.generated.ts'
import { BODY_MUSCLES } from '../src/ui/art/body.generated.ts'
import { ICONS } from '../src/ui/art/icons.generated.ts'
import { artFile, generated, glyph } from './design-assets.ts'

/**
 * The design's art as the app draws it (ADR-0035): compiled from the SVG sources, never edited by
 * hand, and complete against the contract and the icons' manifest.
 */

describe('the compiled art', () => {
  test('is what the sources compile to now: run `bun run design:assets` after editing one', async () => {
    for (const [name, content] of Object.entries(await generated())) {
      expect(await Bun.file(artFile(name)).text(), name).toBe(content)
    }
  })

  test('draws every muscle of the contract on the body map, and nothing that is not one', () => {
    expect(Object.keys(BODY_MUSCLES).toSorted()).toEqual(MUSCLES.map((m) => m.slug).toSorted())
    for (const d of Object.values(BODY_MUSCLES)) expect(d).toStartWith('M')
  })

  test('has a glyph for every body area', () => {
    expect(Object.keys(AREA_GLYPHS).toSorted()).toEqual([...AREAS].toSorted())
  })

  test("names exactly the manifest's icons, each with its meaning", async () => {
    const manifest = (await Bun.file(
      new URL('../assets/design/icons/manifest.json', import.meta.url),
    ).json()) as { name: string; meaning: string }[]
    expect(Object.keys(ICONS)).toEqual(manifest.map((m) => m.name))
    for (const { meaning } of manifest) expect(meaning).not.toBe('')
  })
})

describe('a source the kit cannot draw', () => {
  const svg = (inner: string, box = '0 0 24 24') =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="currentColor">${inner}</svg>`

  test('compiles to one group with its paint, its shapes inside', () => {
    expect(glyph(svg('<path d="M4 12 H20" stroke-width="3"/>'), 'add')).toEqual({
      tag: 'g',
      props: { fill: 'currentColor' },
      children: [{ tag: 'path', props: { d: 'M4 12 H20', strokeWidth: '3' } }],
    })
  })

  test('is refused for an element react-native-svg does not draw from it', () => {
    expect(() => glyph(svg('<text>A</text>'), 'letter')).toThrow('<text> cannot be drawn')
  })

  test('is refused for an attribute it would drop', () => {
    expect(() => glyph(svg('<path class="m" d="M0 0"/>'), 'styled')).toThrow(
      '<path class> cannot be drawn',
    )
  })

  test('is refused off the 24-point grid', () => {
    expect(() => glyph(svg('<path d="M0 0"/>', '0 0 32 32'), 'big')).toThrow(
      'not on the 24-point grid',
    )
  })
})
