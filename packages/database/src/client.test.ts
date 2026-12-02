import { describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/netlify-db';
import { databaseRelations, databaseSchema } from './schema';

describe('Netlify Drizzle adapter', () => {
  it('creates a mock client without requiring a database connection', () => {
    const db = drizzle.mock({
      schema: databaseSchema,
      relations: databaseRelations,
    });

    expect(db).toBeDefined();
    expect(typeof db.select).toBe('function');
  });
});
