import { crc32, deflateRawSync } from 'node:zlib'

/**
 * Files in one zip archive, as an .xlsx is (PKWARE's APPNOTE, 4.3): each with its header, then the
 * directory that lists them, then where the directory is. Under 4 GB and 65,535 files, which is all
 * an export needs and all this writes.
 */

export interface ZipEntry {
  readonly name: string
  readonly text: string
}

/** 2.0: the first version that deflates. */
const VERSION = 20
const UTF8_NAMES = 0x08_00
const DEFLATED = 8
/** 1 January 1980, the first day a zip can say: one table always makes the same bytes. */
const FIRST_DAY = 0x00_21

/** What a file's own header and its line in the directory both say, from the version on. */
function described(name: Buffer, raw: Buffer, deflated: Buffer): Buffer {
  const fields = Buffer.alloc(26)
  fields.writeUInt16LE(VERSION, 0)
  fields.writeUInt16LE(UTF8_NAMES, 2)
  fields.writeUInt16LE(DEFLATED, 4)
  fields.writeUInt16LE(FIRST_DAY, 8)
  fields.writeUInt32LE(crc32(raw), 10)
  fields.writeUInt32LE(deflated.length, 14)
  fields.writeUInt32LE(raw.length, 18)
  fields.writeUInt16LE(name.length, 22)
  return fields
}

const uint32 = (value: number): Buffer => {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value)
  return bytes
}

/** A line of the directory: the version that made it, what the file says of itself, and where it is. */
function listed(fields: Buffer, name: Buffer, offset: number): Buffer {
  const madeBy = Buffer.from([VERSION, 0])
  // No comment, one disk, no attributes: ten bytes of nothing.
  return Buffer.concat([
    uint32(0x02_01_4b_50),
    madeBy,
    fields,
    Buffer.alloc(10),
    uint32(offset),
    name,
  ])
}

function directoryEnd(count: number, size: number, offset: number): Buffer {
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06_05_4b_50, 0)
  end.writeUInt16LE(count, 8)
  end.writeUInt16LE(count, 10)
  end.writeUInt32LE(size, 12)
  end.writeUInt32LE(offset, 16)
  return end
}

export function zipOf(entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> {
  const files: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name)
    const raw = Buffer.from(entry.text)
    const deflated = deflateRawSync(raw)
    const fields = described(name, raw, deflated)
    const file = Buffer.concat([uint32(0x04_03_4b_50), fields, name, deflated])
    directory.push(listed(fields, name, offset))
    files.push(file)
    offset += file.length
  }
  const list = Buffer.concat(directory)
  return Buffer.concat([...files, list, directoryEnd(entries.length, list.length, offset)])
}
