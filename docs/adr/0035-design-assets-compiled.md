# 0035 — Design assets are SVG files compiled to path data

**Status:** Accepted (2026-12-12).

## Context

The redesign (ADR-0033) brings art the app never had: a set of 53 icons, six area glyphs and a body
map of 34 muscles in 88 segments, front and back. Each was drawn and approved as an SVG file, now in
`apps/app/assets/design/`. The app draws with `react-native-svg`, on the web and on the iPhone, and
the iPhone app runs offline from what it was built with.

`react-native-svg` cannot read everything the files use. The body map styles its segments with a
`<style>` block and class names, which it ignores, and names each segment's muscle in a
`data-muscle` attribute, which means nothing to it. The glyphs' tinted halves are cut by masks,
which it draws, but whose ids a web page shares between every drawing of the same icon.

## Decision

**The SVG files are the sources, and a script compiles them to path data that the kit draws.**

- `apps/app/scripts/design-assets.ts` (`bun run design:assets`) reads the three folders and writes
  `apps/app/src/ui/art/*.generated.ts`: each icon and area glyph as a small tree of the elements
  `react-native-svg` draws (one list of them, `ART_TAGS`, which the script, the type and the
  renderer share), and the body map as its skin, its lines, and each muscle's segments, each as one
  path (below). The output is committed.
- **The script refuses what it cannot draw faithfully**: an element or attribute it does not know, a
  glyph off the 24-point grid, an icon without a meaning in `manifest.json` or a meaning without an
  icon, a segment naming no muscle of the contract, a side `map.json` and the drawing disagree on.
  A refused file is a failed run, not a shape quietly missing a part.
- **A test holds the committed files to their sources** (`design-assets.test.ts`): they must be
  exactly what the script would write now, so an SVG edited without running it fails the gate. It
  also holds the art to the contract: every muscle on the body map, a glyph for every area, and the
  icons exactly the manifest's.
- **One renderer draws every compiled shape** (`src/ui/art/art.tsx`), in `currentColor`, which is
  the colour the part gives its `Svg`. It makes each mask's id its drawing's own: a web page keeps
  the screens behind the one shown, and a mask found by an id shared with a hidden drawing is not
  drawn.
- **`Icon` is typed by the generated names**, so a misspelt or retired icon fails `tsc`.
- The generated files are left out of the formatter and the linter, which would otherwise rewrite
  what the test compares byte for byte.

## Rejected

- **`react-native-svg-transformer`**, importing the files as components. It needs a Metro transform
  and a dependency, and still cannot draw the body map's classes or name its muscles on native.
- **An icon font.** A download for one set of shapes, no tinted halves, and a missing glyph falls
  back to whatever the device has.
- **Loading the SVGs at run time.** The offline shell and the iPhone app would have to carry and parse
  them, and a file's error would show only when a screen drew it.
- **Hand-copying path data into components**, as the old icons were. The approved drawing and the
  code drift apart with the first edit, and nothing notices.

## Consequences

- Changing the art is: edit the SVG (or the manifest), run `bun run design:assets`, commit both.
- Nothing new is installed: `react-native-svg` was already here, and Hermes runs nothing new.
- **The body map is compiled to as few paths as it can be drawn with**: its skin as one path, its
  lines as one, and each muscle's segments as one. A map draws the skin, every muscle not worked as
  one path, each worked muscle in its own chalk, and the lines: about ten paths for a small map,
  where the drawing has 120. Measured on the simulator (iPhone 17, iOS 27.2, a development build),
  25 small maps, a library page's worth, took 465 ms to render drawn path by path, and 53 ms drawn
  this way; with the rest of `/kit` they were laid out at 780 ms and 224 ms.
