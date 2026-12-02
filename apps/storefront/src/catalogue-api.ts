import type { ChariowCatalogProduct } from '@naabia/shared';
import { chariowPublicCatalogResponseSchema } from '@naabia/validation';
import type { CatalogueCategory, CatalogueProduct } from './catalogue';

export interface StorefrontCatalog {
  categories: CatalogueCategory[];
  products: CatalogueProduct[];
}

function descriptionText(description: string): string {
  const parsed = new DOMParser().parseFromString(description, 'text/html');
  return parsed.body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

export function toCatalogueProduct(product: ChariowCatalogProduct): CatalogueProduct {
  return {
    source: 'chariow',
    productId: product.productId,
    slug: product.slug,
    title: product.title,
    ...(product.description ? { description: descriptionText(product.description) } : {}),
    ...(product.productType ? { productType: product.productType } : {}),
    ...(product.category
      ? {
          category: product.category.name,
          categoryId: product.category.slug,
        }
      : {}),
    ...(product.cover ? { cover: product.cover } : {}),
    ...(product.price
      ? {
          price: {
            amount: product.price.value,
            formatted: product.price.formatted,
            currency: product.price.currency,
          },
        }
      : {}),
    ...(product.previousPrice
      ? {
          previousPrice: {
            amount: product.previousPrice.value,
            formatted: product.previousPrice.formatted,
            currency: product.previousPrice.currency,
          },
        }
      : {}),
    ...(product.discountPercent !== undefined ? { discountPercent: product.discountPercent } : {}),
  };
}

export async function fetchPublicCatalog(signal?: AbortSignal): Promise<StorefrontCatalog> {
  const response = await fetch('/api/public-catalog', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error('Public catalogue request failed.');
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('Public catalogue response was invalid.');
  }

  const parsed = chariowPublicCatalogResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error('Public catalogue response did not match its contract.');
  }

  return {
    categories: parsed.data.data.categories.map((category) => ({
      id: category.slug,
      name: category.name,
    })),
    products: parsed.data.data.products.map(toCatalogueProduct),
  };
}
