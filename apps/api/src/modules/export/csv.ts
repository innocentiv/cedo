import type { Cell, Table } from './table.ts'

/**
 * A table as CSV (RFC 4180), for other programs: commas and decimal points, whatever the reader's
 * locale, and a byte order mark, without which Excel reads UTF-8 as something else.
 */

const BYTE_ORDER_MARK = '\u{FEFF}'
const LINE_END = '\r\n'

/**
 * Text a spreadsheet would run as a formula, by how it begins — half width and full. A name or a note
 * can be someone else's words: a shared workout's, a coach's. See OWASP, "CSV Injection".
 */
const FORMULA = /^[=+\-@\t\r\n＝＋－＠]/u
/**
 * And where a line can be cut inside the text: Excel splits a CSV by the system's list separator, in
 * much of Europe a semicolon, and quotes placed for commas do not hold there.
 */
const FORMULA_AFTER_A_CUT = /([;\t\r\n]"*)(?=[=+\-@＝＋－＠])/gu
const NEEDS_QUOTES = /[",\r\n]/u

/** Text is kept from running with an apostrophe; a number is never text, so −20 stays one. */
function safe(text: string): string {
  const inside = text.replaceAll(FORMULA_AFTER_A_CUT, "$1'")
  return FORMULA.test(text) ? `'${inside}` : inside
}

function written(cell: Cell): string {
  if (cell === null) return ''
  if (typeof cell === 'number') return String(cell)
  if (typeof cell === 'object') return cell.date
  const text = safe(cell)
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function csvOf(table: Table): Uint8Array<ArrayBuffer> {
  const lines = [table.columns, ...table.rows].map((row) =>
    row.map((cell) => written(cell)).join(','),
  )
  return new TextEncoder().encode(BYTE_ORDER_MARK + lines.join(LINE_END) + LINE_END)
}
