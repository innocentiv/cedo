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
