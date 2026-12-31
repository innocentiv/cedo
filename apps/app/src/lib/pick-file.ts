import { Platform } from 'react-native'

/** A file its person chose, not read yet: how large it is says whether to. */
export interface PickedFile {
  readonly bytes: number
  readonly text: () => Promise<string>
}

/** A browser's own chooser. One put away says so with `cancel`; an older browser says nothing. */
const pickInBrowser = async (type: string, extension: string): Promise<PickedFile | null> =>
  await new Promise((resolve) => {
    const input = document.createElement('input')
    const answer = (file: File | null | undefined) => {
      input.remove()
      resolve(file ? { bytes: file.size, text: async () => await file.text() } : null)
    }
    input.type = 'file'
    input.accept = `${extension},${type}`
    input.hidden = true
    input.addEventListener('change', () => {
      answer(input.files?.item(0))
    })
    input.addEventListener('cancel', () => {
      answer(null)
    })
    // In the page while it is open: iOS forgets one that is not.
    document.body.append(input)
    input.click()
  })

/** Natively, the system's: it hands over a copy, in the app's own cache. */
async function pickNatively(type: string): Promise<PickedFile | null> {
  // Here, not above: a native module is never reached on the web (docs/08-frontend.md).
  const { File: DeviceFile } = await import('expo-file-system')
  const picked = await DeviceFile.pickFileAsync({ mimeTypes: [type] })
  if (picked.canceled) return null
  const { result } = picked
  return { bytes: result.size, text: async () => await result.text() }
}

/**
 * One file from the device, or null when none was chosen. Called straight from a tap: a browser opens
 * its chooser from nothing else.
 */
export const pickFile = async (type: string, extension: string): Promise<PickedFile | null> =>
  Platform.OS === 'web' ? await pickInBrowser(type, extension) : await pickNatively(type)
