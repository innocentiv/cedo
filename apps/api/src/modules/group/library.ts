import { type SQL, and, eq } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { DEFAULT_GROUP_SLUG } from '@cedo/contract'
import { groups } from '../../db/schema.ts'

/** `groups` joined on a row's owner, to one group only: the library, or null when it is not its. */
export const ownedByLibrary = (ownerGroupId: AnyPgColumn): SQL | undefined =>
  and(eq(groups.id, ownerGroupId), eq(groups.slug, DEFAULT_GROUP_SLUG))
