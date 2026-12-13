# Changing the design

The design is [docs/design/README.md](../design/README.md), its decisions ADR-0033 (colour and the
body area), ADR-0034 (space belongs to the parent) and ADR-0035 (design assets compiled from SVG).
Only `apps/app/src/ui/` styles; `test/ui-style.test.ts` holds it. Every change below ends the same
way: `bun run check`, then the screens it touches read in `bun run gallery`, phone and desktop.

## Add an icon

An icon has one meaning. If a screen needs a meaning the set lacks, draw it; never borrow an icon
that means something else, even where a mock does.

1. Draw `apps/app/assets/design/icons/<name>.svg` in the set's style: a 24 viewBox,
   `fill="currentColor"`, solid shapes, a tinted part at `opacity=".35"`, cut-outs as masks. Read it
   at 16, 20 and 24 beside its neighbours on the dark ground before keeping it.
2. Give it its meaning in `manifest.json`: what it means, then what it depicts.
3. `bun run design:assets` writes `apps/app/src/ui/art/icons.generated.ts`;
   `apps/app/scripts/design-assets.test.ts` fails while the two differ. `/kit` shows it with the
   set, by name.

## Add or change an area

An area is derived, never stored: `AREA_OF_MUSCLE` in `packages/contract/src/area.ts` puts every
muscle in one, and a test fails for a muscle without one. Its glyph is
`apps/app/assets/design/areas/<area>.svg`, compiled by `bun run design:assets`; its colour is
`art.area` in `apps/app/src/ui/tokens.ts`, and fills only a tile, a mix's segment and the session's
block. Its name is `AREA_LABELS`. Moving a muscle changes the area of every exercise it leads:
read the library in the gallery after.

## Change a token

Colours, space, radii and type are written only in `tokens.ts` and `type-scale.ts`. Change the
value there, never a copy of it in a part; a colour keeps the one meaning the README gives it. A gap
is one of four (`tight`, `label`, `group`, `section`): a space between two of them is a decision
nobody made, so choose one.

## Add a kit part, or a prop

1. Build it in the folder of what it is (`art/`, `layout/`, `controls/`, `rows/`, or an area of
   the app's), with no outer margin: the `Stack` holding it sets the gap.
2. Draw it on `/kit` (`apps/app/app/kit.tsx`, or the `src/ui/kit-*.tsx` it belongs with) in each
   look it has, before a screen uses it, and export it from `src/ui/index.ts`.
3. Give it a row in the README's "The kit in code" and in `docs/08-frontend.md`'s vocabulary.

## Draw a new screen

1. Mock it first, in the mocks' world: a standalone page in `docs/design/mocks/` (and
   `mocks/desktop/` where the wide layout differs), built only of the kit's parts, for the owner to
   approve.
2. Build it out of the kit, following [add-screen.md](add-screen.md).
3. Add its states to `apps/app/e2e/gallery.ts`, and read them beside the mock.
