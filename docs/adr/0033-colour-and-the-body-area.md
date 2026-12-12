# 0033 — Colour says one thing each, and an exercise is shown by its body area

**Status:** Accepted (2026-12-12). Replaces the plate colours of `docs/08-frontend.md`, "The look",
which no ADR recorded.

## Context

The app worked, and looked plain: text on dark, colour only for state. Its colours were the plates
of a barbell, each with one meaning: yellow to act now, blue for rest, green for a personal best,
white for a warm-up, red to be careful. Nothing told one exercise from another at a glance, and a
day of training was a list of names.

The redesign was settled on a design canvas, screen by screen, with the owner: 36 phone screens, 29
desktop screens and a kit of icons, area glyphs and a body map (`docs/design/README.md`). It gives
colour a new job, and changes what some colours mean.

## Decision

**Every colour keeps one meaning, and an exercise is shown by its body area: a coloured tile, read
off its muscles' loads.**

- **Yellow** is the one main action on a screen: the primary button, the set being logged, the tab
  you are on, the start button. The tab you are on was chalk before; it is yellow now, because it
  is where you act.
- **Area colour** says which of six areas an exercise trains: legs, hips and hamstrings, back,
  chest and shoulders, arms, core. It fills an area tile, a segment of a mix bar or a legend dot,
  and nothing else: never text, a button or a border. The one exception is the block at the top of
  the running session, filled with the current exercise's area colour, with ink on it.
- **Chalk brightness** is an amount of work: the body map's muscles, effort bars.
- **Green** is a personal best, always with the trophy, and **red** is destructive or an error.
- **Rest and warm-up lose their colours.** The rest is an outlined control with a chalk progress
  bar; a warm-up is marked by its icon.
- **An exercise's area is derived in the contract** (`area.ts`): every muscle counts in one area,
  and the exercise's area is the one its loads add up to most in. A tie goes to the area of the
  heaviest muscle among the tied areas, then to a fixed order. Never stored, never chosen.
- **What a day, a session or a period worked** is its working sets per muscle (each exercise's
  sets at each muscle's share), from which the contract reads both its **body map** (each muscle
  against the busiest) and its **area mix** (whole percentages adding up to 100).
- **Icons** are one solid set, each name with one meaning, drawn in the colour of the text beside
  them.
- **On a phone, the dock** holds the five tabs (Athletes only for a coach) and the start button;
  Settings moves to a button in Today's header. From 768 up, the sidebar holds the same, with
  Settings at its foot.
- **Controls are flat**: radius 12, 48 high, one line border or a yellow fill. The logger's
  controls are 48 too; the old rule of 56 where a set is logged goes, on the owner's condition that
  the phone shows it is no worse.

## Rejected

- **Storing an area per exercise.** A column drifts from the loads it should follow, and an exercise
  edited to work its back more would keep a stale tile. It would also need its own migration, form
  field and MCP field for something the loads already say.
- **Colouring the body map by area.** It would give one colour two meanings, which area and how
  much, and the map would compete with the tiles. The map is chalk; the tiles carry the area.
- **Keeping the plate colours beside area colours.** Blue for rest and a blue area would mean two
  things at once. Rest is drawn with chalk instead.
- **Choosing areas by the muscle picker's regions.** Upper body, core and lower body are too coarse
  to tell a squat from a deadlift, which is the point of the tile.

## Consequences

- The app reaches this design over the phases of `docs/ux/2026-12-design-refresh-plan.md`, on one
  branch merged at the end. Until then `docs/08-frontend.md`, "The look", describes the app as it
  is; it is rewritten with the phase that restyles the kit.
- Screens that show an area or a body map for a session need its working sets per muscle from the
  API, which a set's exercise and a session summary do not carry yet.
- A test holds every muscle to one area, so a muscle added to `MUSCLES` fails until it is given
  one.
