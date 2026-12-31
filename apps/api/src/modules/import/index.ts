import { Elysia } from 'elysia'
import { ImportRequest, ImportSummary } from '@cedo/contract'
import { authPlugin } from '../../plugins/auth.ts'
import { importBackup, previewImport } from './service.ts'

/**
 * A backup brought in (ADR-0036), and what it would bring, first. Always into the caller's own
 * account. No MCP twin — see docs/07-mcp.md.
 */
export const importRoutes = new Elysia({ prefix: '/import', tags: ['import'] })
  .use(authPlugin)
  .guard({ auth: true })
  .post(
    '/preview',
    {
      body: ImportRequest,
      response: ImportSummary,
      detail: { summary: 'What importing a backup would add. Changes nothing.' },
    },
    async ({ caller, body }) => await previewImport(caller, body),
  )
  .post(
    '/',
    {
      body: ImportRequest,
      response: ImportSummary,
      detail: { summary: 'Import a backup into your account. Only adds; all of it or none.' },
    },
    async ({ caller, body }) => await importBackup(caller, body),
  )
