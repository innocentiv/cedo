import { describe, expect, test } from 'bun:test'
import { unzip } from '../../test/unzip.ts'
import { csvOf } from './csv.ts'
import { type Cell, type Table, clockIn, dayCell, dayOf, weightIn } from './table.ts'
import { xlsxOf } from './xlsx.ts'

/** The files an export writes, whatever is in them: CSV and XLSX, from one table (ADR-0036). */

const table = (...rows: Cell[][]): Table => ({ name: 'Sets', columns: ['What', 'Much'], rows })

/** Decoded with its byte order mark kept, which `TextDecoder` drops unless told. */
const csv = (...rows: Cell[][]): string =>
  new TextDecoder('utf-8', { ignoreBOM: true }).decode(csvOf(table(...rows)))
const sheet = (...rows: Cell[][]): string =>
  unzip(xlsxOf([table(...rows)])).get('xl/worksheets/sheet1.xml') ?? ''

describe('a table as CSV', () => {
  test('starts with a byte order mark, and ends every line as RFC 4180 does', () => {
    expect(csv(['Squat', 62.5])).toBe('\u{FEFF}What,Much\r\nSquat,62.5\r\n')
  })

  test('quotes what would break a line or a cell, and leaves nothing for what was not said', () => {
    expect(csv(['Low "bar", wide', null], ['two\nlines', dayCell('2026-10-12')])).toBe(
      '\u{FEFF}What,Much\r\n"Low ""bar"", wide",\r\n"two\nlines",2026-10-12\r\n',
    )
  })

  test('never lets text run as a formula, and keeps a number below zero a number', () => {
    for (const text of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx', '＝1+1'])
      expect(csv([text, -20])).toContain(`\r\n'${text},-20\r\n`)
    expect(csv(['=HYPERLINK("http://example.com","x")', 1])).toContain(
      '"\'=HYPERLINK(""http://example.com"",""x"")",1',
    )
    // Where the list separator is a semicolon, Excel cuts a line there, whatever is quoted.
    expect(csv(['Squat;=1+1;', 1])).toContain("\r\nSquat;'=1+1;,1")
    expect(csv(['x;"=1+1;y', 1])).toContain('\r\n"x;""\'=1+1;y",1')
    expect(csv(['Good\n=1+1\r\n@x', 1])).toContain('"Good\n\'=1+1\r\n\'@x",1')
    expect(csv(['5 x 5 = 25', 1])).toContain('\r\n5 x 5 = 25,1')
  })
})

describe('a table as XLSX', () => {
  test('is a workbook with every part it names', () => {
    const files = unzip(xlsxOf([table(), { ...table(), name: 'Notes & more' }]))
    expect([...files.keys()]).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
    ])
    expect(files.get('xl/workbook.xml')).toContain(
      '<sheet name="Notes &amp; more" sheetId="2" r:id="rId2"/>',
    )
  })

  test('says what each cell is: a number, a moment, a day, or text that never runs', () => {
    const cells = sheet(
      ['=1+1', 62.5],
      [{ kind: 'moment', date: '2025-12-09 18:00' }, dayCell('2025-12-09')],
    )
    expect(cells).toContain(
      '<c r="A2" t="inlineStr"><is><t xml:space="preserve">=1+1</t></is></c><c r="B2"><v>62.5</v></c>',
    )
    // Excel's own numbers for that moment and that day.
    expect(cells).toContain('<c r="A3" s="2"><v>46000.75</v></c><c r="B3" s="3"><v>46000</v></c>')
    expect(cells).not.toContain('<f>')
  })

  test('holds any text: markup escaped, and what XML cannot hold left out', () => {
    expect(sheet(['<b> & "è" \u{1}\u{B}🏋', null])).toContain(
      '<t xml:space="preserve">&lt;b&gt; &amp; &quot;è&quot; 🏋</t></is></c></row>',
    )
  })
})

describe('a cell', () => {
  test('says a moment as the reader’s clock does, whichever day that is', () => {
    const at = new Date('2026-10-12T22:30:00Z')
    expect(clockIn('UTC')(at)).toEqual({ kind: 'moment', date: '2026-10-12 22:30' })
    expect(clockIn('Europe/Rome')(at)).toEqual({ kind: 'moment', date: '2026-10-13 00:30' })
    expect(dayOf(clockIn('Europe/Rome')(at))).toBe('2026-10-13')
  })

  test('says a weight in the reader’s unit, and none as none', () => {
    expect(weightIn(62_500, 'kg')).toBe(62.5)
    expect(weightIn(61_235, 'lb')).toBe(135)
    expect(weightIn(null, 'kg')).toBeNull()
  })
})
