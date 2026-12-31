import { crc32, inflateRawSync } from 'node:zlib'

/**
 * The files of a zip, by name, found as any reader finds them — from the end, through the directory —
 * each checked against its checksum. For what an export wrote (modules/export/zip.ts).
 */
export function unzip(bytes: Uint8Array): Map<string, string> {
  const zip = Buffer.from(bytes)
  const end = zip.lastIndexOf('PK\u{5}\u{6}')
  if (end === -1) throw new Error('Not a zip: nothing says where its directory is')
  const files = new Map<string, string>()
  let at = zip.readUInt32LE(end + 16)
  for (let left = zip.readUInt16LE(end + 10); left > 0; left -= 1) {
    const nameLength = zip.readUInt16LE(at + 28)
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength)
    const local = zip.readUInt32LE(at + 42)
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const raw = inflateRawSync(zip.subarray(start, start + zip.readUInt32LE(at + 20)))
    if (crc32(raw) !== zip.readUInt32LE(at + 16)) throw new Error(`${name}: wrong checksum`)
    files.set(name, raw.toString('utf8'))
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
  return files
}
