import { damaged } from '@cedo/contract'
import type { z } from 'zod'
import { invalid } from '../../lib/error.ts'

/** Held to the input schema of the same thing, sent on its own. */
export function checked<S extends z.ZodType>(schema: S, value: unknown, at: readonly string[]) {
  const read = schema.safeParse(value)
  if (read.success) return read.data
  const [issue] = read.error.issues
  throw invalid(damaged([...at, ...(issue?.path ?? [])], issue?.message ?? ''))
}

/** The first with each key, of those `there` does not have: a file may say one thing twice. */
export function fresh<T, K>(items: readonly T[], there: ReadonlySet<K>, key: (item: T) => K): T[] {
  const seen = new Set(there)
  return items.filter((item) => {
    const its = key(item)
    if (seen.has(its)) return false
    seen.add(its)
    return true
  })
}
