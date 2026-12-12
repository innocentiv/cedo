/**
 * A line of meta as one string, its pieces between " · ": how the MCP tools say what a screen lays
 * out as separate pieces (`Meta` in the app), so the AI reads the words it always has.
 */
export const joinMeta = (pieces: readonly string[]): string => pieces.join(' · ')
