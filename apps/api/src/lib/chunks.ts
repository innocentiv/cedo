/** Rows an insert writes at once: Postgres binds at most 65,535 values to a statement. */
const ROWS = 1000

/** Writes rows in as many statements as they need, in order: a whole history is tens of thousands. */
export async function inChunks<T>(
  rows: readonly T[],
  write: (chunk: T[]) => Promise<unknown>,
): Promise<void> {
  for (let at = 0; at < rows.length; at += ROWS) {
    // One after another: they share a transaction, and so one connection.
    // oxlint-disable-next-line no-await-in-loop
    await write(rows.slice(at, at + ROWS))
  }
}
