/** Where a session is trained: it has the app to itself, with no dock or sidebar (#24). */
export const onWorkout = (pathname: string): boolean => pathname.startsWith('/today/session/')

/** The screens the dock is on: the top of each tab. A pushed screen has its back instead. */
const TOP_LEVEL = new Set(['/today', '/workouts', '/exercises', '/progress', '/athletes'])

/** Whether a phone shows its dock here. */
export const docked = (pathname: string): boolean => TOP_LEVEL.has(pathname)
