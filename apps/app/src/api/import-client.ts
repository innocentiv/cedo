import { type ImportRequest, ImportSummary } from '@cedo/contract'
import type { Verbs } from './client.ts'

/** A backup brought into the caller's account (ADR-0036), and what it would bring, first. */
export const imports = ({ POST }: Verbs) => ({
  preview: async (body: ImportRequest) => await POST('/import/preview', ImportSummary, body),
  run: async (body: ImportRequest) => await POST('/import', ImportSummary, body),
})
