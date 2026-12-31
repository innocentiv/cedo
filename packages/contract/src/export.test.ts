import { describe, expect, test } from 'bun:test'
import { ExportQuery, exportFileName } from './export.ts'

describe('an export', () => {
  test('is asked for in a format, and in a time zone the device names', () => {
    expect(ExportQuery.parse({ format: 'csv', timeZone: 'Europe/Rome' })).toEqual({
      format: 'csv',
      timeZone: 'Europe/Rome',
    })
    expect(ExportQuery.parse({ format: 'xlsx' }).timeZone).toBe('UTC')
  })

  test('is refused in another format, a zone that is none, and with anything else', () => {
    for (const query of [
      { format: 'pdf' },
      { format: 'csv', timeZone: 'Mars/Olympus_Mons' },
      { format: 'csv', timeZone: '' },
      { format: 'csv', athlete: 'someone' },
    ])
      expect(ExportQuery.safeParse(query).success).toBe(false)
  })

  test('is a file named for what it is, and the day it was made', () => {
    expect(exportFileName('training-log', 'csv', '2026-10-12')).toBe(
      'cedo-training-log-2026-10-12.csv',
    )
  })
})
