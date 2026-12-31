import type { ImportRequest } from '@cedo/contract'
import { useMutation } from '@tanstack/react-query'
import { api } from './http.ts'
import { useWriteTo } from './write-to.ts'

/**
 * An import (ADR-0036), and its preview. The preview changes nothing, so it is asked now or not at all,
 * as an export is; the import is of everything a backup carries, so it refreshes every read of any.
 */
export function useImports() {
  const { mutateAsync: preview } = useMutation({
    mutationFn: async (request: ImportRequest) => await api.imports.preview(request),
    networkMode: 'always',
    retry: false,
    gcTime: 0,
  })
  const { mutateAsync: run } = useWriteTo(
    ['exercise', 'workout', 'session', 'target', 'equipment', 'note', 'weighIn'],
    async (request: ImportRequest) => await api.imports.run(request),
  )
  return { preview, run }
}
