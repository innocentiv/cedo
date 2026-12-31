import {
  type AthleteNote,
  type WeightUnit,
  equipmentName,
  noteAuthor,
  ownedLines,
} from '@cedo/contract'
import type { AthleteFile } from './read-athlete-file.ts'
import {
  type Cell,
  type DateCell,
  type ReaderTerms,
  type Table,
  dayCell,
  weightIn,
} from './table.ts'

/**
 * The athlete's file (GLOSSARY.md) as an export says it (ADR-0036): in a workbook, a sheet for each
 * thing kept; in a CSV, which holds one table, all of them with their kind first. Oldest first, as
 * the training log is.
 */

/** The reader is who a note's author is told to: `You`. */
interface Reader extends ReaderTerms {
  readonly readerId: string
}

/** What they train with, a line an item — and nothing, from someone who has not said. */
const equipmentLines = ({ equipment }: AthleteFile, unit: WeightUnit): string[] =>
  equipment.described
    ? ownedLines(equipment, unit, {
        unsaid: '',
        nothing: 'No equipment at all',
        name: equipmentName,
      })
    : []

const written = (note: AthleteNote, clock: ReaderTerms['clock']): DateCell =>
  clock(new Date(note.writtenAt))

export function athleteFileSheets(file: AthleteFile, { readerId, unit, clock }: Reader): Table[] {
  return [
    {
      name: 'Weigh-ins',
      columns: ['Date', `Bodyweight (${unit})`, 'Taken by'],
      rows: file.weighIns
        .toReversed()
        .map((w) => [dayCell(w.day), weightIn(w.weightG, unit), noteAuthor(w, readerId)]),
    },
    {
      name: 'Notes',
      columns: ['Written', 'Edited', 'Written by', 'Note'],
      rows: file.notes
        .toReversed()
        .map((note) => [
          written(note, clock),
          note.editedAt === null ? null : clock(new Date(note.editedAt)),
          noteAuthor(note, readerId),
          note.text,
        ]),
    },
    {
      name: 'Other details',
      columns: ['What', 'Value'],
      rows: [
        ...(file.birthYear === null ? [] : [['Year of birth', file.birthYear]]),
        ...equipmentLines(file, unit).map((line) => ['Equipment', line]),
      ],
    },
  ]
}

export function athleteFileTable(file: AthleteFile, { readerId, unit, clock }: Reader): Table {
  const rows: Cell[][] = [
    ...file.weighIns
      .toReversed()
      .map((w) => [
        'Weigh-in',
        dayCell(w.day),
        weightIn(w.weightG, unit),
        null,
        noteAuthor(w, readerId),
      ]),
    ...file.notes
      .toReversed()
      .map((note) => ['Note', written(note, clock), null, note.text, noteAuthor(note, readerId)]),
    ...(file.birthYear === null
      ? []
      : [['Year of birth', null, null, String(file.birthYear), null]]),
    ...equipmentLines(file, unit).map((line) => ['Equipment', null, null, line, null]),
  ]
  return {
    name: 'Athlete’s file',
    columns: ['Kind', 'Date', `Bodyweight (${unit})`, 'Details', 'By'],
    rows,
  }
}
