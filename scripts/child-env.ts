/**
 * What a script hands a `bun` it starts. Bun loaded `.env` into the script's own environment, so a
 * child handed all of it would take NODE_ENV=development for the shell's own, and a `bun test` would
 * keep it. Each child loads `.env` itself; it gets everything else.
 */
const { NODE_ENV: _loadedFromDotEnv, ...inherited } = process.env

export const childEnv: Readonly<Record<string, string | undefined>> = inherited
