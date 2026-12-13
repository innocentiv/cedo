# 0034 — Space belongs to the parent, and only the kit styles

**Status:** Accepted (2026-12-12).

## Context

The redesign (ADR-0033) is drawn from one kit: a few parts, each with one look. A kit drifts the way
a codebase does, one exception at a time. Before it, a screen could pass `style` to a `Stack`, a
part could pull itself past its box with a negative margin to line a glyph up with text (four rows
did, and every icon button), a card's rows bled into its padding, and `Stack` took any of six gaps,
so the same separation was drawn three ways. Each was reasonable where it was written. Together they
were a layout nobody could predict from the tree, and a look that differed from screen to screen.

## Decision

**Space belongs to the parent, and only the kit styles.**

- **A part has no outer margin.** The `Stack` holding parts sets the gap between them, and a
  container's padding is its own.
- **A screen chooses one of four gaps** (`gap` in `src/ui/tokens.ts`), named for what they
  separate: `tight` (2) a title and its meta line, `label` (8) a label and what it labels or an
  icon and its text, `group` (12) the items of one group, `section` (24) the sections of a screen.
  Inside a part the kit keeps its own measurements (`space`).
- **Padding belongs to four containers**: the screen, the card, the sheet and the dock — and the
  sidebar, the dock's place on a wider screen (amended with the shell, phase 5). A row pads
  itself above and below, never at the sides, so its text keeps the container's edge; a card that
  holds a list (`Card list`) pads its sides and lets its rows run edge to edge.
- **Three layers, one rule each.** `src/ui/` is the kit, and the only code that styles:
  `StyleSheet`, `View` and `Text` come from `react-native` there and nowhere else, and its props
  speak in the kit's words (`kind`, `size`, `area`), never a screen's. `src/ui/<area>/` holds the
  parts of one area of the app, made of kit parts. `src/lib/` and `app/` hold the parts that read
  the API, and the routes. A screen that needs a layout the kit lacks gets a prop or a new part,
  drawn on `/kit` first — never a `style`.
- **Colour keeps one meaning each** (ADR-0033): written in the tokens and nowhere else, and an
  area's colour read only by the tile, the mix and the session's area block.
- **`test/ui-style.test.ts` holds it**, reading the app's source as `unit-conversions.test.ts`
  does: a colour outside the tokens, `StyleSheet`/`View`/`Text` outside the kit, a `StyleSheet` in
  an area's parts, a margin in the kit, a negative value in a style, an area's colour anywhere else,
  a `style` handed to a kit part. It matches the whole file, comments blanked, so an import written
  over several lines is still seen.
  What breaks a rule on purpose is listed in the test with its reason, and an entry nothing breaks
  any more fails, so the list only shrinks.

## Rejected

- **Margin props on parts** (`marginTop="lg"`). Every part would answer for the space around it,
  which is the parent's to know; the same part would sit differently on every screen.
- **Spacer parts** (`<Spacer size="md" />`). A gap by another name, scattered through the tree
  where one `Stack` says it once.
- **A `style` prop for screens**, as an escape hatch. It was one: the hatch is how the old kit
  drifted. A need the kit does not meet is a change to the kit.
- **Lint rules alone.** `no-restricted-imports` can refuse `View` outside the kit, but not a
  negative margin, an area's colour read where it should not be, or a `style` handed to a part.

## Consequences

- A part looks the same wherever it is put, and a screen is a tree of containers with gaps.
- The allowlist starts with what the redesign has not reached yet — the shell and the return bar
  (both gone with phase 5), the session's day list, the filters' overlapping lines, the area parts that still style themselves —
  each named with the phase that removes it, and two on purpose: a row open beside its list, raised
  past its text as the mocks draw it, and the brand mark centred on a title's capitals. The plan
  wanted it to start empty; it starts with what the phases after this one redraw, so nothing is
  restyled twice.
- `Stack` takes no `style`. Inside the kit a part that needs a box of its own draws a `View`.
- `CLAUDE.md` carries it as invariant 9.
