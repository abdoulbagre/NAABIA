import { describe, expect, it } from 'vitest';
import {
  analyticsEventInsertSchema,
  categoryInsertSchema,
  productInsertSchema,
  productMediaInsertSchema,
  siteSettingInsertSchema,
} from './index';

describe('V1 validation schemas', () => {
  it('accepts a category with valid slug and non-negative display order', () => {
    expect(
      categoryInsertSchema.safeParse({
        name: 'Guides',
        slug: 'guides',
        displayOrder: 0,
      }).success,
    ).toBe(true);

    expect(
      categoryInsertSchema.safeParse({
        name: 'Guides',
        slug: 'Invalid Slug',
      }).success,
    ).toBe(false);
  });

  it('requires Chariow IDs and display price/currency to stay structurally consistent', () => {
    const baseProduct = {
      source: 'chariow',
      title: 'Journal',
      slug: 'journal',
    };

    expect(
      productInsertSchema.safeParse({
        ...baseProduct,
        sourceId: 'prd_123',
        displayPrice: '12.50',
        currency: 'USD',
      }).success,
    ).toBe(true);
    expect(
      productInsertSchema.safeParse({
        ...baseProduct,
        sourceId: 'invalid-id',
      }).success,
    ).toBe(false);
    expect(
      productInsertSchema.safeParse({
        ...baseProduct,
        sourceId: 'prd_123',
        displayPrice: '12.50',
      }).success,
    ).toBe(false);
  });

  it('validates media, analytics, and JSON site-setting inputs', () => {
    const productId = 'c0a80101-0000-4000-8000-000000000001';

    expect(
      productMediaInsertSchema.safeParse({
        productId,
        mediaUrl: 'https://example.test/cover.jpg',
        mediaType: 'image',
        isPrimary: true,
      }).success,
    ).toBe(true);
    expect(
      analyticsEventInsertSchema.safeParse({
        eventType: 'product_view',
        productId,
        eventData: { placement: 'catalogue' },
      }).success,
    ).toBe(true);
    expect(
      siteSettingInsertSchema.safeParse({
        key: 'catalogue-title',
        value: { fr: 'Catalogue' },
      }).success,
    ).toBe(true);
    expect(
      siteSettingInsertSchema.safeParse({
        key: 'catalogue-title',
        value: undefined,
      }).success,
    ).toBe(false);
  });
});
