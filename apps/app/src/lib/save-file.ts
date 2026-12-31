import { Platform, Share } from 'react-native'
import type { ExportedFile } from '../api/exports.ts'

/** Long enough for any browser to have read a file it was handed. */
const HANDED_OVER_MS = 60_000

const webFile = ({ bytes, name, type }: ExportedFile): File => new File([bytes], name, { type })

/**
 * Whether saving this takes a tap of its own. cedo on an iPhone's home screen has no downloads, only
 * the share sheet — which iOS opens straight from a tap, never after waiting for a server.
 */
export const savesOnATap = (file: ExportedFile): boolean =>
  Platform.OS === 'web' &&
  'standalone' in navigator &&
  navigator.standalone === true &&
  'canShare' in navigator &&
  navigator.canShare({ files: [webFile(file)] })

/** Through the share sheet of an installed web app: false when it was put away with nothing done. */
async function share(file: ExportedFile): Promise<boolean> {
  try {
    await navigator.share({ files: [webFile(file)] })
    return true
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return false
    throw error
  }
}

/** As a browser saves any download. */
function download(file: ExportedFile): void {
  const url = URL.createObjectURL(webFile(file))
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, HANDED_OVER_MS)
}

/** Natively: written where the system can read it, offered in the share sheet, and not kept. */
async function shareNatively(file: ExportedFile): Promise<void> {
  // Here, not above: a native module is never reached on the web (docs/08-frontend.md).
  const { File: DeviceFile, Paths } = await import('expo-file-system')
  const written = new DeviceFile(Paths.cache, file.name)
  written.create({ overwrite: true })
  try {
    // Waited for: asynchronous since SDK 58, and the sheet would offer a file still empty.
    await written.write(new Uint8Array(file.bytes))
    await Share.share({ url: written.uri })
  } finally {
    written.delete()
  }
}

/** Saves a file to the device, wherever its person says. False when they thought better of it. */
export async function saveFile(file: ExportedFile): Promise<boolean> {
  if (savesOnATap(file)) return await share(file)
  if (Platform.OS === 'web') download(file)
  else await shareNatively(file)
  return true
}
