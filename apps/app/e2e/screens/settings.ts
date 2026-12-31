import type { BackupContents, ExportFormat, ExportKind, SignUp } from '@cedo/contract'
import type { Page } from '../harness.ts'
import { nav } from './nav.ts'

/** Settings: the weight unit, access tokens, your data as files, and the curator's sign-up switch. */

/** A file the page handed to the browser to save, or to the phone's share sheet. */
interface SavedFile {
  readonly by: 'download' | 'share'
  readonly name: string
  readonly type: string
  /** Its first four bytes, as hex: an XLSX is a zip, `504b0304`. */
  readonly start: string
  readonly text: string
}

/**
 * What the page saves, kept where a journey can read it: the WebView has no downloads folder and no
 * share sheet. Only the browser's own ends are replaced; the file is the one the app made.
 */
const CATCH_SAVED = `(() => {
  window.savedFiles = []
  window.keepFile = async (by, name, blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const start = [...bytes.slice(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('')
    window.savedFiles.push({ by, name, type: blob.type, start, text: new TextDecoder().decode(bytes) })
  }
  const made = new Map()
  const createObjectURL = URL.createObjectURL.bind(URL)
  URL.createObjectURL = (blob) => { const url = createObjectURL(blob); made.set(url, blob); return url }
  HTMLAnchorElement.prototype.click = function () { void window.keepFile('download', this.download, made.get(this.href)) }
})()`

/**
 * And as cedo on an iPhone's home screen, which shares a file only straight from a tap: `window.event`
 * is the tap while its handler runs, and gone after anything it waited for.
 */
const ON_A_HOME_SCREEN = `(() => {
  const own = (name, value) => Object.defineProperty(navigator, name, { value, configurable: true })
  own('standalone', true)
  own('canShare', () => true)
  own('share', async ({ files }) => {
    if (window.event?.type !== 'click') throw new DOMException('Not from a tap', 'NotAllowedError')
    if (window.putAwayNext) { window.putAwayNext = false; throw new DOMException('Put away', 'AbortError') }
    await window.keepFile('share', files[0].name, files[0])
  })
})()`

/** A card of "Your data": an export, or the backup. */
type FileCard = ExportKind | 'backup'

/**
 * The next file chooser answers with this file. A WebView has none to drive, and answers one with
 * `cancel` at once, so the input is handed its file in place of opening it.
 */
const pickNext = (name: string, text: string): string => `(() => {
  const { click } = HTMLInputElement.prototype
  HTMLInputElement.prototype.click = function () {
    if (this.type !== 'file') { click.call(this); return }
    HTMLInputElement.prototype.click = click
    const picked = new DataTransfer()
    picked.items.add(new File([${JSON.stringify(text)}], ${JSON.stringify(name)}, { type: 'application/json' }))
    Object.defineProperty(this, 'files', { value: picked.files })
    this.dispatchEvent(new Event('change'))
  }
})()`

/** The lines of a card's part, or none when it is not shown. */
const linesOf = async (page: Page, testID: string): Promise<readonly string[]> =>
  (await page.evaluate(
    `(document.querySelector('[data-testid="${testID}"]')?.innerText ?? '').split('\\n').map((s) => s.trim()).filter(Boolean)`,
  )) as readonly string[]

export const settings = (page: Page) => ({
  /** From "Your data" to the import. */
  openImport: async (): Promise<void> => {
    await page.click('[data-testid="import-backup"]')
    await page.waitFor('import-screen')
  },
  /** Chooses a file to import; answers with why it was refused, or null once it is previewed. */
  chooseBackup: async (text: string, name = 'cedo-backup.json'): Promise<string | null> => {
    await page.evaluate(pickNext(name, text))
    await page.click('[data-testid="import-choose"]')
    // The one before it goes as this one is read, so what is shown next is this one's.
    await page.until(
      async () => (await page.exists('import-preview')) || (await page.exists('import-error')),
      (answered) => answered,
    )
    return (await page.exists('import-error')) ? await page.text('import-error') : null
  },
  /** What the card says an import would add, or added, and what is here already. */
  importSays: async () => ({
    adds: await linesOf(page, 'import-adds'),
    keeps: await linesOf(page, 'import-keeps'),
    warning: await page.exists('import-warning'),
    nothing: await page.exists('import-nothing'),
  }),
  /** Everything or the workouts alone, and waits for what that would add. */
  importOnly: async (contents: BackupContents, adds: readonly string[]): Promise<void> => {
    await page.click(`[data-testid="import-choice-${contents}"]`)
    await page.until(
      async () => (await linesOf(page, 'import-adds')).join(),
      (said) => said === adds.join(),
    )
  },
  cancelImport: async (): Promise<void> => {
    await page.click('[data-testid="import-cancel"]')
    await page.until(
      async () => await page.exists('import-preview'),
      (shown) => !shown,
    )
  },
  confirmImport: async (): Promise<void> => {
    await page.click('[data-testid="import-confirm"]')
    await page.waitFor('import-done')
  },
  /** From the Settings tab to "Your data", its saved files caught — as a home-screen app's, if told. */
  openData: async ({ onAHomeScreen = false } = {}): Promise<void> => {
    await nav(page).tab('settings')
    await page.waitFor('settings-screen')
    await page.click('[data-testid="your-data"]')
    await page.waitFor('data-screen')
    await page.evaluate(CATCH_SAVED)
    if (onAHomeScreen) await page.evaluate(ON_A_HOME_SCREEN)
  },
  chooseExportFormat: async (kind: ExportKind, format: ExportFormat): Promise<void> => {
    await page.click(`[data-testid="export-${kind}-choice-${format}"]`)
  },
  chooseBackupContents: async (contents: BackupContents): Promise<void> => {
    await page.click(`[data-testid="export-backup-choice-${contents}"]`)
  },
  tapExport: async (kind: FileCard): Promise<void> => {
    await page.click(`[data-testid="export-${kind}"]`)
  },
  /** Waits until an export's button says this. */
  exportSays: async (kind: FileCard, label: string): Promise<void> => {
    await page.until(
      async () => await page.text(`export-${kind}`),
      (said) => said === label,
    )
  },
  /** The next share sheet is put away with nothing chosen. */
  putAwayNextShare: async (): Promise<void> => {
    await page.evaluate('window.putAwayNext = true')
  },
  shareWasPutAway: async (): Promise<boolean> =>
    (await page.evaluate('window.putAwayNext === false')) === true,
  /** Every file saved so far, once there are this many. */
  savedFiles: async (count: number): Promise<readonly SavedFile[]> =>
    (await page.until(
      async () => await page.evaluate('window.savedFiles'),
      (files) => Array.isArray(files) && files.length === count,
    )) as readonly SavedFile[],

  /** Whether Settings offers the sign-up switch (#71), which only the curator is shown. */
  offersSignUpSwitch: async (): Promise<boolean> => {
    await page.goto('/settings')
    await page.waitFor('settings-screen')
    return await page.exists('settings-sign-up')
  },
  /** Opens or closes sign-up from Settings, and waits until the instance says so. */
  setSignUp: async (signUp: SignUp): Promise<void> => {
    await page.goto('/settings')
    await page.waitFor(`sign-up-${signUp}`)
    await page.click(`[data-testid="sign-up-${signUp}"]`)
    const mine = await page.client()
    await page.until(
      async () => (await mine.instance.get()).signUp,
      (saved) => saved === signUp,
    )
  },
  /** Signs out from Settings, and lands on the login screen. */
  signOut: async (): Promise<void> => {
    await nav(page).tab('settings')
    await page.waitFor('settings-screen')
    await page.click('[data-testid="sign-out"]')
    await page.waitFor('login-screen')
  },
  /** Chooses a unit from the Settings tab, and waits until the account has saved it. */
  chooseUnit: async (unit: 'kg' | 'lb'): Promise<void> => {
    await nav(page).tab('settings')
    await page.waitFor('settings-screen')
    await page.click(`[data-testid="weight-unit-${unit}"]`)
    const mine = await page.client()
    await page.until(
      async () => (await mine.auth.me()).user.weightUnit,
      (saved) => saved === unit,
    )
  },
  /** Creates a token; returns the secret, shown this once. */
  createToken: async (name: string): Promise<string | null> => {
    await page.goto('/settings/tokens')
    await page.waitFor('tokens-screen')
    await page.fill('token-name', name)
    await page.click('[data-testid="create-token"]')
    await page.waitFor('token-secret')
    return await page.text('token-secret')
  },
  /**
   * From the Settings tab to "Connect your AI", creates the token there, and returns what the
   * screen shows to paste — with the page's own origin, which the address must be under.
   */
  connectAi: async (): Promise<{
    readonly origin: string
    readonly address: string | null
    readonly claudeCode: string | null
    readonly json: string | null
  }> => {
    await nav(page).tab('settings')
    await page.waitFor('settings-screen')
    await page.click('[data-testid="connect-ai"]')
    await page.waitFor('connect-screen')
    await page.click('[data-testid="connect-create-token"]')
    await page.waitFor('connect-token-created')
    return {
      origin: String(await page.evaluate('location.origin')),
      address: await page.text('mcp-address'),
      claudeCode: await page.text('snippet-claude-code'),
      json: await page.text('snippet-json'),
    }
  },
  /** From the Settings tab to the tokens screen, as someone would. */
  openTokens: async (): Promise<void> => {
    await nav(page).tab('settings')
    await page.waitFor('settings-screen')
    await page.click('[data-testid="manage-tokens"]')
    await page.waitFor('tokens-screen')
  },
  tokenListText: async (): Promise<string> => {
    await page.waitFor('token-list')
    return (await page.text('token-list')) ?? ''
  },
  /** Revokes the token named `name`, asked twice, and waits until it is listed no more. */
  revokeToken: async (name: string): Promise<void> => {
    const row = await page.evaluate(
      `[...document.querySelectorAll('[data-testid^="token-row-"]')].find((e) => e.innerText.split('\\n')[0].trim() === ${JSON.stringify(name)})?.dataset.testid ?? null`,
    )
    if (typeof row !== 'string') throw new Error(`No token named ${name} is listed`)
    const revoke = row.replace('token-row-', 'token-revoke-')
    await page.click(`[data-testid="${revoke}"]`)
    await page.click(`[data-testid="${revoke}-confirm"]`)
    await page.until(
      async () => await page.exists(row),
      (listed) => !listed,
    )
  },
})
