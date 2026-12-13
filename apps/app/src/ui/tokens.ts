/**
 * The entire visual vocabulary: every colour, size and space the kit draws with (docs/design/
 * README.md, ADR-0033). Dark only, deliberately: a gym, usually in poor light. Chalk on a rubber floor, and each colour one meaning (ADR-0033): yellow is the one main action on
 * a screen, an area's colour which body area an exercise trains (`art`), chalk's brightness an
 * amount of work, green a personal best, red what cannot be taken back or went wrong. Everything
 * else is neutral. The mark (`brand`, #61) is a yellow plate that is the product's name, drawn only
 * where the name is — never as a control, so it is not taken for the next thing to do.
 */

/** The plates the colours were taken from, as stamped. Read through `color`, never directly. */
const plate = {
  red: '#e0393e',
  blue: '#2f6fd6',
  yellow: '#f2b90f',
  green: '#2fbf6c',
  white: '#ece8e1',
} as const

/** The rubber floor everything stands on. */
const floor = '#1b1c1e'

export const color = {
  /** The floor; a card on it; what is pressed, raised, or open beside its list. */
  bg: floor,
  surface: '#25262a',
  surfaceRaised: '#303136',
  /** The dock's bar on a phone: floating over the page, a shade off the card under it. */
  dock: '#2a2b30',
  /** Every line: a border, the rule between rows. */
  border: '#3a3b40',
  /** Over the screen behind a sheet: dimmed, still there. */
  scrim: 'rgba(0, 0, 0, 0.55)',

  /** Chalk, and two dustings of it. */
  text: plate.white,
  textMuted: '#a9a49b',
  textFaint: '#77736c',

  /**
   * Yellow — the one main action on a screen: the primary button, the set being logged, the tab you
   * are on, the start button. Never a selection, never a decoration: what is chosen is chalk.
   */
  accent: plate.yellow,
  /** What is written on yellow: the floor's colour, for contrast in a dim room. */
  accentText: '#1b1c1e',

  /** Green — a personal best, always with its trophy, and nothing else. */
  best: plate.green,

  /** Red — careful: something went wrong, or a change cannot be taken back. */
  danger: plate.red,
} as const

/**
 * The mark's own colours (#61), and nothing else's: a yellow plate, the wedge of shadow that opens
 * it into a c, and its steel insert. Yellow here is the product's name, not a state — which is why
 * it is spelled apart from `color.accent`, though it is the same plate.
 */
export const brand = {
  plate: plate.yellow,
  /** The plate in shadow: its yellow, a quarter of the light gone. */
  shadow: '#a87f0a',
  insert: plate.white,
  /** Through the hub, and the raised rim's line: the floor showing through. */
  floor: color.bg,
} as const

/**
 * The design's art (ADR-0033). An area's colour only fills its tile, a mix's segment or a legend's
 * dot — never text, a button or a border. The body map is lit in chalk, never an area's colour.
 */
export const art = {
  /** What is drawn on an area's colour, as text is on yellow: the floor's colour. */
  ink: color.accentText,
  /** On an area's colour: a line round a button, and a set still to do — ink, let through. */
  inkLine: 'rgba(27, 28, 30, 0.32)',
  inkWash: 'rgba(27, 28, 30, 0.16)',
  /** An exercise with no area's tile: the raised ground, nothing on it. */
  noArea: color.surfaceRaised,
  area: {
    legs: '#ff6b3d',
    hips: '#2ec4b6',
    back: '#a98bff',
    chest: '#4ea8ff',
    arms: '#ff7eb8',
    core: '#9bd55a',
  },
  /** As `assets/design/body/body.svg` draws it: skin, a muscle not worked, the seams between them. */
  body: {
    skin: color.surfaceRaised,
    unlit: '#3e3f45',
    seam: color.surface,
    seamWidth: 1.2,
    /** Chalk, from the least work to the most. */
    chalk: ['#6f6b64', '#ece8e1'],
  },
  /**
   * An area's tile: its glyph and its corner, each a share of the tile's side; and its sides, where
   * it is drawn — an exercise's page, beside a card, every exercise row, a chip or a dense table.
   */
  tile: { glyph: 0.6, corner: 0.27, size: { page: 96, card: 48, row: 40, chip: 32 } },
  /** The body map's sides: the hero of a screen, beside a card, a row's thumbnail. */
  map: { size: { hero: 190, card: 96, row: 48 } },
  /** A mix of areas: a bar of segments, each with its corners, a little apart. */
  mix: { thickness: 8, gap: 3, corner: 4, dot: 8, dotCorner: 2, stackGap: 2 },
} as const

/**
 * The gaps a screen or an area's part may put between things, named for what they separate: a
 * title and its meta line; a label and what it labels, an icon and its text; the items of one group;
 * the sections of a screen. Space belongs to the parent (ADR-0034): a part has no outer margin, and
 * the `Stack` holding it sets the gap.
 */
export const gap = { tight: 2, label: 8, group: 12, section: 24 } as const

/**
 * The kit's own measurements, inside its parts: a four-point scale. A screen chooses a `gap`, never
 * one of these. Anything between two steps is a design decision nobody made on purpose.
 */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const

/** Corners: a small picture or bar; every control; a card, a sheet. */
export const radius = { sm: 6, control: 12, card: 20, pill: 999 } as const

/** Lines: a hairline divides, a bold one marks — the next set, a superset. */
export const stroke = { hairline: 1, bold: 2 } as const

export { NUMERAL_METRICS, type TypeVariant, font, type } from './type-scale.ts'

/**
 * One breakpoint. Phones and tablets differ in whether a list and a detail fit side by side, and
 * that is the only layout question this app has. More breakpoints would be more states to verify.
 */
export const TABLET_MIN_WIDTH = 768

/** From here a screen's two columns stand side by side; below it, with the sidebar, one under the other. */
export const SIDE_BY_SIDE_MIN_WIDTH = 1024

/** Touch targets. 44 is the smallest reliably hittable control with a thumb, mid-set. */
export const CONTROL_HEIGHT = 48

/**
 * Whether a choice's options fit one line as segments (`Choice`): the widest line counted on — a
 * phone's content width, with room — a caption character's width, and a segment's own padding.
 */
export const SEGMENT_FIT = { lineWidth: 320, charWidth: 8, padding: 20 } as const

/** A row of a list: a thumb's height, and room for a name over a line of detail. */
export const ROW_HEIGHT = 56

/** A row's own space above and below its text: it pads nothing at the sides (ADR-0034). */
export const ROW_PADDING = 10

/** A row boxed on its own — a step of the session's day, a set logged — padded all round. */
export const ROW_BOX = { radius: 14, side: 12 } as const

/** A set's line in a finished session: the width its name takes, so every effort starts level. */
export const SET_ROW = { label: 88 } as const

/**
 * A segmented choice (`Segmented`): a bar a step shorter than a field, its segments inset in it,
 * the chosen one a chalk pill with corners that follow the bar's.
 */
export const SEGMENTED = { height: 44, inset: 3, gap: 2, radius: 9 } as const

/** Between a chip's check and its label. */
export const CHIP_GAP = 6

/** How a control fades: pressed, where it has no ground to raise; and shown but not to be used. */
export const fade = { pressed: 0.8, inert: 0.45 } as const

/**
 * A glyph (`icon.tsx`), drawn on a 24-point grid: 24 in headers, buttons and the dock, 20 inline
 * with body text and in menus, 16 in meta lines and chips.
 */
export const ICON_SIZES = { regular: 24, inline: 20, small: 16 } as const

/** An icon-only button: a square a thumb hits, its glyph centred in it. */
export const ICON_BUTTON = 44

/** A sheet's grab handle, at its top on a phone. */
export const SHEET_GRAB = { width: 36, height: 4 } as const

/**
 * The phone's dock (docs/design/README.md, "Navigation"): a bar of tabs inset in its own line, and
 * the start button beside it, larger, as round as the bar. Clear of the page above it by `top`.
 */
export const DOCK = { top: 12, side: 12, inset: 5, radius: 22, start: 64 } as const
/** A tab of the dock: its height, its corners inset in the bar's, and between glyph and word. */
export const DOCK_TAB = { height: 52, radius: 17, gap: 3 } as const

/** The sidebar on a wider screen: its width, its padding, and a tab's own height. */
export const SIDEBAR = { width: 240, vertical: 20, side: 16, tabHeight: 44 } as const

/** Someone's initial, in a circle: the account at the sidebar's foot. */
export const AVATAR = 40

/** A compact button and a chip: beside other content in a row, a step shorter than a control. */
export const COMPACT_HEIGHT = 36

/**
 * An exercise's picture in a row of a list (#27), at the 16:9 a video is: big enough to tell one
 * movement from another (#52) — at 64 a YouTube frame with its title burned in was a smudge — and
 * bigger on a desktop, where the row has the room. A video's thumbnail is 480 wide: sharp at both.
 */
export const ROW_THUMB_WIDTH = { phone: 96, tablet: 160 } as const

/** A `Meter`'s bar: a line, read at a glance beside the number it draws. */
export const METER_HEIGHT = 4

/** A day of the week's strip: its mark, its corner, the ring round today and what it holds. */
export const WEEK_DAY = { height: 40, radius: 10, gap: 6, inset: 2 } as const

/** One set's mark on the workout: a disc, a warm-up's the same, its icon in place of a number. */
export const SET_MARK = 32

/**
 * The session's block of the exercise in focus, in its area's colour: at the top of a phone, under
 * the status bar, its lower corners round; on a desktop atop the main column, every corner round.
 */
export const AREA_BLOCK = { radius: 24, top: 12, side: 16, bottom: 20 } as const

/** One of the next set's numbers, in its well under − and +: its corner, and its inset. */
export const STEPPER = { radius: 14, inset: 10 } as const

/** The rest's bar along the foot of its control: how much of the rest is still to run. */
export const REST_BAR = 3

/**
 * How wide content is allowed to get. Beyond this a line of text or a form field is harder to read,
 * not easier — a tablet gets more margin, not wider inputs.
 */
export const CONTENT_MAX_WIDTH = 720

/**
 * A screen of two columns side by side (`Columns`) — the workout on a desktop: wider in all, each
 * column still narrower than one column alone.
 */
export const WIDE_CONTENT_MAX_WIDTH = 1120

/** The mark (#61): large where you come in, every detail of the plate showing; beside a title. */
export const BRAND_MARK_SIZE = { door: 128, heading: 36 } as const

/** The way in — signing in, registering: one narrow column, on a phone and a desktop alike. */
export const DOOR_MAX_WIDTH = 400

/** How far the dock sits down into the home indicator's inset, as a native bar does (#61). */
export const HOME_INDICATOR_OVERLAP = 12
