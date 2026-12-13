/**
 * The type the kit sets with (ADR-0033): its family, and every size a text takes. Apart from
 * `tokens.ts`, which says it again, so the scale reads as one list.
 */

/**
 * Two widths of one family. Barlow Condensed is the stamped numeral of a plate and a gym clock —
 * weights, reps, times, titles — with tabular figures so a number does not shift as it changes;
 * Barlow carries everything read as a sentence. Bundled (`app/_layout.tsx`), never fetched.
 */
export const font = {
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semibold: 'Barlow_600SemiBold',
  numeral: 'BarlowCondensed_600SemiBold',
  numeralBold: 'BarlowCondensed_700Bold',
  /**
   * What is pasted somewhere else — a token, an address, a client's configuration — where Barlow
   * Condensed ran `--` into a dash. Menlo is on every Apple device the app runs on, web and native;
   * elsewhere the browser's own face stands in. Not bundled: nothing here is read at a glance.
   */
  code: 'Menlo',
} as const

/**
 * Barlow Condensed's vertical metrics, per em, from the font itself (hhea; OS/2 cap height): where
 * its capitals sit inside a line box, so something drawn beside a title can centre on the letters
 * rather than on a box that keeps room for descenders below them (#61).
 */
export const NUMERAL_METRICS = { ascent: 1, descent: 0.2, capHeight: 0.7 } as const

const tabular = ['tabular-nums'] as const

export const type = {
  /** The next set's numbers, as large as the screen allows. */
  display: { fontSize: 46, lineHeight: 48, fontFamily: font.numeralBold, fontVariant: tabular },
  /** A number that is read at a glance: a rest, a set in a list. */
  number: { fontSize: 28, lineHeight: 32, fontFamily: font.numeral, fontVariant: tabular },
  /** The product's name, under its mark where you come in (#61). */
  wordmark: { fontSize: 44, lineHeight: 44, fontFamily: font.numeralBold },
  /** A top-level screen's title. */
  title: { fontSize: 34, lineHeight: 38, fontFamily: font.numeralBold },
  /** The day to train, or the one running: the largest words on Today. */
  dayTitle: { fontSize: 40, lineHeight: 44, fontFamily: font.numeralBold },
  /** A pushed screen's title, and a sheet's. */
  titleCompact: { fontSize: 26, lineHeight: 30, fontFamily: font.numeralBold },
  /** A section of a screen. */
  heading: { fontSize: 20, lineHeight: 26, fontFamily: font.semibold },
  body: { fontSize: 16, lineHeight: 22, fontFamily: font.regular },
  /** A button's words. */
  button: { fontSize: 16, lineHeight: 20, fontFamily: font.semibold },
  /** A row's title, a compact button's words: the line read first. */
  label: { fontSize: 15, lineHeight: 20, fontFamily: font.semibold },
  /** A row's title: what the row is, a step above the meta under it. */
  rowTitle: { fontSize: 16, lineHeight: 21, fontFamily: font.semibold },
  /** A row's meta pieces, a line under a heading: read after the title, muted. */
  meta: { fontSize: 14, lineHeight: 20, fontFamily: font.regular },
  /** What a field or a group of things is: over it, muted. */
  fieldLabel: { fontSize: 14, lineHeight: 18, fontFamily: font.semibold },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: font.medium },
  mono: { fontSize: 17, lineHeight: 22, fontFamily: font.numeral, fontVariant: tabular },
  /** Something to copy exactly: a token, an address, a client's configuration (`font.code`). */
  code: { fontSize: 13, lineHeight: 19, fontFamily: font.code },
  /** A number typed in a field: a set's target, a count, an increment. */
  field: { fontSize: 22, lineHeight: 26, fontFamily: font.numeralBold, fontVariant: tabular },
  /** A tab of the dock, under its glyph. */
  tab: { fontSize: 11, lineHeight: 13, fontFamily: font.semibold },
  /** A tab of the sidebar, beside its glyph. */
  sideTab: { fontSize: 16, lineHeight: 20, fontFamily: font.semibold },
  /** A running clock on its own: how long the session in progress has run, on Today's card. */
  timer: { fontSize: 22, lineHeight: 24, fontFamily: font.numeralBold, fontVariant: tabular },
  /**
   * A number read at a glance in a row's face: a set's mark on the workout, its number in a 32 disc;
   * a weigh-in's weight, a day's count of times, a muscle's sets, where a trend starts.
   */
  mark: { fontSize: 16, lineHeight: 20, fontFamily: font.numeralBold, fontVariant: tabular },
  /** A day of the week's strip, `M 7`, over its mark. */
  dayMark: { fontSize: 12, lineHeight: 14, fontFamily: font.semibold },
  /**
   * A number said beside its words, a step larger than a row's: a running clock — the sidebar's
   * Resume — where a trend is now, a form's load total.
   */
  clock: { fontSize: 18, lineHeight: 22, fontFamily: font.numeralBold, fontVariant: tabular },
  /** An initial standing for someone: the account at the sidebar's foot. */
  initial: { fontSize: 18, lineHeight: 22, fontFamily: font.numeralBold },
} as const

export type TypeVariant = keyof typeof type
