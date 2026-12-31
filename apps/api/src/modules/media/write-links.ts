import { type MediaCreateLink, parseMediaUrl } from '@cedo/contract'
import type { Transaction } from '../../db/client.ts'
import { media } from '../../db/schema.ts'
import { inChunks } from '../../lib/chunks.ts'
import { invalid } from '../../lib/error.ts'
import type { Caller } from '../../plugins/auth.ts'

/** A link to be stored under an id already chosen. */
export type ImportedLink = MediaCreateLink & { readonly id: string }

/** A backup's links, under ids already chosen, in an import's transaction (ADR-0036). */
export async function addLinks(
  tx: Transaction,
  caller: Caller,
  links: readonly ImportedLink[],
): Promise<void> {
  const rows = links.map(({ id, url, title }) => {
    const payload = parseMediaUrl(url)
    if (payload === null) throw invalid('That is not a usable URL')
    return { id, kind: 'video_link' as const, title, payload, createdBy: caller.userId }
  })
  await inChunks(rows, async (chunk) => await tx.insert(media).values(chunk))
}
