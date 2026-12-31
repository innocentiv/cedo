import { type WeightUnit, gToKgShown, gToLbShown } from '@cedo/contract'

/**
 * A table as an export writes it (ADR-0036), whatever the file: named columns, and rows of typed
 * cells. A date is its own kind of cell, so a spreadsheet can sort and chart by it.
 */

/** A moment, `2026-10-12 18:04`, or a day, `2026-10-12`, as the reader's own clock says it. */
export interface DateCell {
  readonly date: string
}

/** Null is a cell with nothing in it: not said, or not measured. */
export type Cell = string | number | DateCell | null

export interface Table {
  /** What a spreadsheet calls its sheet. */
  readonly name: string
  readonly columns: readonly string[]
  readonly rows: readonly (readonly Cell[])[]
}

/**
 * Moments as a clock in `timeZone` reads them. Swedish, because it writes a date as ISO 8601 does.
 * One formatter for a whole table: making one costs far more than using it.
 */
export function clockIn(timeZone: string): (at: Date) => DateCell {
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  return (at) => ({ date: clock.format(at) })
}

/** The day a moment falls on, as `clockIn` says it. */
export const dayOf = (moment: DateCell): string => moment.date.slice(0, 10)

/** A weight as a number in the reader's unit, to the hundredth, as a field shows it. */
export function weightIn(grams: number | null, unit: WeightUnit): number | null {
  if (grams === null) return null
  return unit === 'kg' ? gToKgShown(grams) : gToLbShown(grams)
}
