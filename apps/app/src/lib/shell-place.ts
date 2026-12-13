/**
 * Whether the session running has the app to itself here (#24): its own page, with no dock or
 * sidebar. A finished session is read beside the sidebar, as any page is. Until Today has said
 * which session runs (`undefined`), any session's page, so the sidebar never shows and then goes.
 */
export const ownsTheApp = (pathname: string, running: string | null | undefined): boolean =>
  pathname.startsWith('/today/session/') &&
  (running === undefined || (running !== null && pathname.startsWith(running)))

/** The screens the dock is on: the top of each tab. A pushed screen has its back instead. */
const TOP_LEVEL = new Set(['/today', '/workouts', '/exercises', '/progress', '/athletes'])

/** Whether a phone shows its dock here. */
export const docked = (pathname: string): boolean => TOP_LEVEL.has(pathname)
