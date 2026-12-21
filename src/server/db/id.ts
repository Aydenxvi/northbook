import { createId } from "@paralleldrive/cuid2";

/**
 * Prisma's `@default(cuid())` is evaluated by its query engine before
 * insert, not by the database — so now that IDs are generated at the app
 * layer with Kysely too, this is the same scheme the schema documents.
 */
export function newId(): string {
  return createId();
}
