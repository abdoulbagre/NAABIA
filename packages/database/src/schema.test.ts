import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  analyticsEvents,
  categories,
  databaseRelations,
  productMedia,
  products,
  siteSettings,
} from './schema';

describe('database schema', () => {
  it('exports the five V1 tables and their relations', () => {
    expect([
      getTableConfig(categories).name,
      getTableConfig(products).name,
      getTableConfig(productMedia).name,
      getTableConfig(analyticsEvents).name,
      getTableConfig(siteSettings).name,
    ]).toEqual(['categories', 'products', 'product_media', 'analytics_events', 'site_settings']);

    expect(Object.keys(databaseRelations)).toEqual([
      'categories',
      'products',
      'productMedia',
      'analyticsEvents',
      'siteSettings',
    ]);
    expect(Object.keys(databaseRelations.categories.relations)).toEqual(['products']);
    expect(Object.keys(databaseRelations.products.relations)).toEqual([
      'category',
      'media',
      'analyticsEvents',
    ]);
    expect(Object.keys(databaseRelations.productMedia.relations)).toEqual(['product']);
    expect(Object.keys(databaseRelations.analyticsEvents.relations)).toEqual(['product']);
  });

  it('defines the requested uniqueness, indexes, and delete behavior', () => {
    const categoryConfig = getTableConfig(categories);
    const productConfig = getTableConfig(products);
    const mediaConfig = getTableConfig(productMedia);
    const eventConfig = getTableConfig(analyticsEvents);

    expect(categoryConfig.indexes.map(({ config }) => config.name)).toContain(
      'categories_slug_uidx',
    );
    expect(productConfig.indexes.map(({ config }) => config.name)).toContain(
      'products_source_source_id_uidx',
    );
    expect(productConfig.indexes.map(({ config }) => config.name)).toContain('products_slug_uidx');
    expect(productConfig.foreignKeys[0]?.onDelete).toBe('set null');
    expect(mediaConfig.foreignKeys[0]?.onDelete).toBe('cascade');
    expect(eventConfig.foreignKeys[0]?.onDelete).toBe('set null');
    expect(mediaConfig.indexes.map(({ config }) => config.name)).toContain(
      'product_media_one_primary_per_product_uidx',
    );
  });
});
