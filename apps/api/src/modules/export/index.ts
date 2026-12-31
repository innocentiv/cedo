import { Elysia } from 'elysia'
import { BackupQuery, ExportQuery } from '@cedo/contract'
import { authPlugin } from '../../plugins/auth.ts'
import { own } from '../coaching/training.ts'
import { type ExportedFile, exportAthleteFile, exportBackup, exportTrainingLog } from './service.ts'

/** Sent to be saved, and kept by nothing on the way: it is one person's own. */
const saved = ({ name, mime, bytes }: ExportedFile): Response =>
  new Response(bytes, {
    headers: {
      'content-type': mime,
      'content-disposition': `attachment; filename="${name}"`,
      'cache-control': 'private, no-store',
    },
  })

/**
 * A person's own data as a file to read elsewhere (ADR-0036). Always the caller's own: a coach reads
 * an athlete's training and takes none of it away. No MCP twin — see docs/07-mcp.md.
 */
export const exportRoutes = new Elysia({ prefix: '/export', tags: ['export'] })
  .use(authPlugin)
  .guard({ auth: true })
  .get(
    '/training-log',
    {
      query: ExportQuery,
      detail: { summary: 'Your training log as CSV or XLSX: every set of your finished sessions' },
    },
    async ({ caller, query }) => saved(await exportTrainingLog(own(caller), query)),
  )
  .get(
    '/athlete-file',
    {
      query: ExportQuery,
      detail: {
        summary: 'Your athlete’s file as CSV or XLSX: weigh-ins, notes, year of birth, equipment',
      },
    },
    async ({ caller, query }) => saved(await exportAthleteFile(own(caller), query)),
  )
  .get(
    '/backup',
    {
      query: BackupQuery,
      detail: { summary: 'Your training and workouts as one JSON file, to import again' },
    },
    async ({ caller, query }) => saved(await exportBackup(own(caller), query)),
  )
