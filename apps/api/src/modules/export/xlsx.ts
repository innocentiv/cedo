import { msToDays } from '@cedo/contract'
import type { Cell, DateCell, Table } from './table.ts'
import { type ZipEntry, zipOf } from './zip.ts'

/**
 * Tables as an Excel workbook (ECMA-376), a sheet each: a bold header that stays in view, columns as
 * wide as what they hold, and cells that say what they are — a date a date, a number a number, and
 * text only ever text, so nothing in it runs. Written here rather than by a package: this is all of
 * the format an export uses, and the packages that write it are unmaintained or far larger (ADR-0036).
 */

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const SHEETS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const TYPES = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

/** The looks a cell can have, by their place in `cellXfs` below. */
const BOLD = 1
const MOMENT = 2
const DAY = 3

const STYLES =
  `${HEAD}<styleSheet xmlns="${SHEETS}">` +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/>' +
  '<numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd"/></numFmts>' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/>' +
  '<xf xfId="0" fontId="1" applyFont="1"/>' +
  '<xf xfId="0" numFmtId="164" applyNumberFormat="1"/>' +
  '<xf xfId="0" numFmtId="165" applyNumberFormat="1"/></cellXfs></styleSheet>'

/** What XML 1.0 cannot hold, even escaped: one such character makes the whole workbook unreadable. */
// oxlint-disable-next-line no-control-regex -- the control characters are the point.
const NOT_XML = /[\u{0}-\u{8}\u{B}\u{C}\u{E}-\u{1F}\u{FFFE}\u{FFFF}\p{Surrogate}]/gu

const escaped = (text: string): string =>
  text
    .replaceAll(NOT_XML, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/** Excel counts days from the end of 1899: the epoch is its day 25,569. */
const EPOCH_DAY = 25_569
const serialOf = ({ kind, date }: DateCell): number =>
  msToDays(Date.parse(kind === 'moment' ? `${date.replace(' ', 'T')}Z` : date)) + EPOCH_DAY

const text = (at: string, value: string, look = ''): string =>
  `<c r="${at}"${look} t="inlineStr"><is><t xml:space="preserve">${escaped(value)}</t></is></c>`

function cellAt(at: string, cell: Cell): string {
  if (cell === null) return ''
  if (typeof cell === 'number') return `<c r="${at}"><v>${String(cell)}</v></c>`
  if (typeof cell === 'string') return text(at, cell)
  const look = cell.kind === 'moment' ? MOMENT : DAY
  return `<c r="${at}" s="${String(look)}"><v>${String(serialOf(cell))}</v></c>`
}

/** A to Z: no export has more columns. */
const letter = (column: number): string => String.fromCodePoint(65 + column)

const rowOf = (row: number, cells: readonly string[]): string =>
  `<row r="${String(row)}">${cells.join('')}</row>`

const lengthOf = (cell: Cell): number =>
  cell === null ? 0 : typeof cell === 'object' ? cell.date.length : String(cell).length

/** As wide as its longest cell, in characters — within reason: a note is a paragraph. */
const widthOf = (table: Table, column: number): number =>
  table.rows.reduce(
    (width, row) => Math.min(60, Math.max(width, lengthOf(row[column] ?? null) + 2)),
    (table.columns[column] ?? '').length + 4,
  )

function sheetOf(table: Table): string {
  const widths = table.columns.map((_, i) => {
    const place = String(i + 1)
    return `<col min="${place}" max="${place}" width="${String(widthOf(table, i))}" customWidth="1"/>`
  })
  const header = table.columns.map((name, i) => text(`${letter(i)}1`, name, ` s="${String(BOLD)}"`))
  const rows = table.rows.map((row, r) =>
    rowOf(
      r + 2,
      row.map((cell, i) => cellAt(`${letter(i)}${String(r + 2)}`, cell)),
    ),
  )
  return (
    `${HEAD}<worksheet xmlns="${SHEETS}"><sheetViews><sheetView workbookViewId="0">` +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>' +
    `</sheetViews><cols>${widths.join('')}</cols>` +
    `<sheetData>${rowOf(1, header)}${rows.join('')}</sheetData></worksheet>`
  )
}

const link = (id: string, type: string, target: string): string =>
  `<Relationship Id="${id}" Type="${LINKS}/${type}" Target="${target}"/>`
const linksOf = (links: readonly string[]): string =>
  `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${links.join('')}</Relationships>`

const part = (name: string, type: string): string =>
  `<Override PartName="/xl/${name}" ContentType="${TYPES}.${type}+xml"/>`

export function xlsxOf(tables: readonly Table[]): Uint8Array<ArrayBuffer> {
  const sheets = tables.map((table, i) => ({ table, n: String(i + 1) }))
  const files: ZipEntry[] = [
    {
      name: '[Content_Types].xml',
      text:
        `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ` +
        'ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        part('workbook.xml', 'sheet.main') +
        part('styles.xml', 'styles') +
        `${sheets.map(({ n }) => part(`worksheets/sheet${n}.xml`, 'worksheet')).join('')}</Types>`,
    },
    { name: '_rels/.rels', text: linksOf([link('rId1', 'officeDocument', 'xl/workbook.xml')]) },
    {
      name: 'xl/workbook.xml',
      text:
        `${HEAD}<workbook xmlns="${SHEETS}" xmlns:r="${LINKS}"><sheets>` +
        sheets
          .map(
            ({ table, n }) =>
              `<sheet name="${escaped(table.name)}" sheetId="${n}" r:id="rId${n}"/>`,
          )
          .join('') +
        '</sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      text: linksOf([
        ...sheets.map(({ n }) => link(`rId${n}`, 'worksheet', `worksheets/sheet${n}.xml`)),
        link(`rId${String(sheets.length + 1)}`, 'styles', 'styles.xml'),
      ]),
    },
    { name: 'xl/styles.xml', text: STYLES },
    ...sheets.map(({ table, n }) => ({
      name: `xl/worksheets/sheet${n}.xml`,
      text: sheetOf(table),
    })),
  ]
  return zipOf(files)
}
