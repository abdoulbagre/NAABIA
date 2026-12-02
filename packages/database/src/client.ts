import { drizzle } from 'drizzle-orm/netlify-db';
import { databaseRelations, databaseSchema } from './schema.ts';

export function createDatabase() {
  return drizzle({ schema: databaseSchema, relations: databaseRelations });
}
