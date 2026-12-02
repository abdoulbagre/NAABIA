import { and, asc, eq } from 'drizzle-orm';
import { createDatabase } from '@naabia/database';
import { categories, productMedia, products } from '@naabia/database/schema';
import type {
  ProductSource,
  ProductStatus,
  PublicCatalogData,
  PublicCatalogProduct,
} from '@naabia/shared';
import type { AdminCatalogQuery } from '@naabia/validation';
import { ApiError } from './http';

export interface AdminCatalogProduct {
  id: string;
  source: ProductSource;
  sourceId: string;
  title: string;
  slug: string;
  description: string | null;
  creator: string | null;
  format: string | null;
  status: ProductStatus;
  categoryId: string | null;
  categoryName: string | null;
  displayPrice: string | null;
  currency: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PublicCatalogRow {
  slug: string;
  title: string;
  description: string | null;
  creator: string | null;
  format: string | null;
  displayPrice: string | null;
  currency: string | null;
  createdAt: Date;
  categorySlug: string | null;
  categoryName: string | null;
  coverUrl: string | null;
  coverAltText: string | null;
}

export function toPublicCatalogProduct(row: PublicCatalogRow): PublicCatalogProduct {
  return {
    slug: row.slug,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    ...(row.description === null ? {} : { description: row.description }),
    ...(row.creator === null ? {} : { creator: row.creator }),
    ...(row.format === null ? {} : { format: row.format }),
    ...(row.categorySlug === null || row.categoryName === null
      ? {}
      : { category: { slug: row.categorySlug, name: row.categoryName } }),
    ...(row.coverUrl === null
      ? {}
      : { cover: { src: row.coverUrl, alt: row.coverAltText ?? row.title } }),
    ...(row.displayPrice === null || row.currency === null
      ? {}
      : { price: { amount: row.displayPrice, currency: row.currency } }),
  };
}

export async function listPublicCatalog(): Promise<PublicCatalogData> {
  try {
    const db = createDatabase();
    const [categoryRows, productRows] = await Promise.all([
      db
        .select({ slug: categories.slug, name: categories.name })
        .from(categories)
        .where(eq(categories.status, 'active'))
        .orderBy(asc(categories.displayOrder), asc(categories.name)),
      db
        .select({
          slug: products.slug,
          title: products.title,
          description: products.description,
          creator: products.creator,
          format: products.format,
          displayPrice: products.displayPrice,
          currency: products.currency,
          createdAt: products.createdAt,
          categorySlug: categories.slug,
          categoryName: categories.name,
          coverUrl: productMedia.mediaUrl,
          coverAltText: productMedia.altText,
        })
        .from(products)
        .leftJoin(
          categories,
          and(eq(products.categoryId, categories.id), eq(categories.status, 'active')),
        )
        .leftJoin(
          productMedia,
          and(
            eq(productMedia.productId, products.id),
            eq(productMedia.isPrimary, true),
            eq(productMedia.mediaType, 'image'),
          ),
        )
        .where(eq(products.status, 'active'))
        .orderBy(asc(products.displayOrder), asc(products.title)),
    ]);

    return {
      categories: categoryRows,
      products: productRows.map(toPublicCatalogProduct),
    };
  } catch (cause) {
    throw new ApiError(
      503,
      'service_unavailable',
      'Le catalogue est temporairement indisponible.',
      undefined,
      { cause },
    );
  }
}

export async function listAdminCatalog(filters: AdminCatalogQuery): Promise<AdminCatalogProduct[]> {
  try {
    const db = createDatabase();
    const conditions = [
      filters.source ? eq(products.source, filters.source) : undefined,
      filters.status ? eq(products.status, filters.status) : undefined,
    ].filter((condition) => condition !== undefined);

    const rows = await db
      .select({
        id: products.id,
        source: products.source,
        sourceId: products.sourceId,
        title: products.title,
        slug: products.slug,
        description: products.description,
        creator: products.creator,
        format: products.format,
        status: products.status,
        categoryId: products.categoryId,
        categoryName: categories.name,
        displayPrice: products.displayPrice,
        currency: products.currency,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(asc(products.displayOrder), asc(products.title));

    return rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));
  } catch (cause) {
    throw new ApiError(
      503,
      'service_unavailable',
      'Le catalogue Admin est temporairement indisponible.',
      undefined,
      { cause },
    );
  }
}
