import type { ChariowCatalogProduct, ChariowPrice, PublicCatalogData } from '@naabia/shared';
import { chariowProductsPageSchema, type ChariowApiProduct } from '@naabia/validation';
import { ApiError } from './http';

const CHARIOW_API_BASE_URL = 'https://api.chariow.com/v1';
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const REQUEST_TIMEOUT_MS = 8_000;
const TOTAL_TIMEOUT_MS = 45_000;

export interface ChariowClientOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
}

function serviceUnavailable(): ApiError {
  return new ApiError(503, 'service_unavailable', 'Le catalogue est temporairement indisponible.');
}

function toPrice(price: ChariowPrice | null | undefined): ChariowPrice | undefined {
  return price ?? undefined;
}

function parseDiscountPercent(value: string | null | undefined): number | undefined {
  if (!value) return undefined;

  const match = /^(\d{1,2}|100)%$/.exec(value);
  if (!match) return undefined;

  const percent = Number(match[1]);
  return percent > 0 && percent < 100 ? percent : undefined;
}

function toPublicProduct(product: ChariowApiProduct): ChariowCatalogProduct {
  const currentPrice = toPrice(product.pricing?.current_price);
  const basePrice = toPrice(product.pricing?.price);
  const coverUrl = product.pictures?.cover ?? product.pictures?.thumbnail;
  const discountPercent =
    currentPrice !== undefined && basePrice !== undefined
      ? parseDiscountPercent(product.pricing?.price_off)
      : undefined;
  const hasPreviousPrice =
    currentPrice !== undefined &&
    basePrice !== undefined &&
    basePrice.value > currentPrice.value &&
    basePrice.currency === currentPrice.currency;

  return {
    source: 'chariow',
    productId: product.id,
    slug: product.slug,
    title: product.name,
    ...(product.description == null ? {} : { description: product.description }),
    ...(product.type == null ? {} : { productType: product.type }),
    ...(product.category == null
      ? {}
      : { category: { slug: product.category.value, name: product.category.label } }),
    ...(coverUrl ? { cover: { src: coverUrl, alt: product.name } } : {}),
    ...(currentPrice ? { price: currentPrice } : {}),
    ...(hasPreviousPrice ? { previousPrice: basePrice } : {}),
    ...(hasPreviousPrice && discountPercent !== undefined ? { discountPercent } : {}),
  };
}

function getRetryAfter(response: Response): string | undefined {
  const value = response.headers.get('retry-after');
  if (!value || !/^\d{1,4}$/.test(value)) return undefined;

  const seconds = Number(value);
  return seconds <= 3600 ? String(seconds) : undefined;
}

function getContentTypeClass(response: Response): 'json' | 'other' | 'missing' {
  const contentType = response.headers.get('content-type');
  if (!contentType) return 'missing';
  return contentType.toLowerCase().includes('json') ? 'json' : 'other';
}

function getValueType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function responseError(response: Response): ApiError {
  const retryAfter = getRetryAfter(response);
  console.error('Chariow product request failed.', {
    status: response.status,
    contentType: getContentTypeClass(response),
    ...(retryAfter ? { retryAfter } : {}),
  });

  if (response.status === 429) {
    return new ApiError(
      429,
      'rate_limited',
      'Le catalogue est momentanément limité. Réessayez plus tard.',
      retryAfter ? { 'Retry-After': retryAfter } : undefined,
    );
  }

  return serviceUnavailable();
}

export function createChariowClient({ apiKey, fetchImpl = fetch }: ChariowClientOptions): {
  listCatalog: () => Promise<PublicCatalogData>;
} {
  if (!apiKey || apiKey.trim().length === 0) {
    throw serviceUnavailable();
  }

  return {
    async listCatalog() {
      const deadline = Date.now() + TOTAL_TIMEOUT_MS;
      const products: ChariowApiProduct[] = [];
      const seenCursors = new Set<string>();
      let cursor: string | null = null;
      let pageCount = 0;
      let hasMorePages = true;

      while (hasMorePages) {
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0 || pageCount >= MAX_PAGES) {
          console.error('Chariow product pagination exceeded its request budget.', {
            pageCount,
            reason: remainingMs <= 0 ? 'total_timeout' : 'page_limit',
          });
          throw serviceUnavailable();
        }

        const url = new URL('products', `${CHARIOW_API_BASE_URL}/`);
        url.searchParams.set('per_page', String(PAGE_SIZE));
        if (cursor) url.searchParams.set('cursor', cursor);

        let response: Response;
        try {
          console.info('Chariow product request started.', { page: pageCount + 1 });
          response = await fetchImpl(url, {
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            redirect: 'error',
            signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, remainingMs)),
          });
        } catch (error) {
          const reason =
            error instanceof Error && error.name === 'TimeoutError'
              ? 'timeout'
              : error instanceof TypeError
                ? 'network'
                : 'unexpected';
          console.error('Chariow product fetch failed.', {
            page: pageCount + 1,
            reason,
            ...(reason === 'unexpected' ? { errorType: 'other_error' } : {}),
          });
          throw serviceUnavailable();
        }

        console.info('Chariow product response received.', {
          page: pageCount + 1,
          status: response.status,
          contentType: getContentTypeClass(response),
        });

        if (!response.ok) {
          throw responseError(response);
        }

        let body: unknown;
        try {
          body = await response.json();
        } catch {
          console.error('Chariow product response JSON parsing failed.', {
            page: pageCount + 1,
          });
          throw serviceUnavailable();
        }

        const isRecord = (value: unknown): value is Record<string, unknown> =>
          typeof value === 'object' && value !== null && !Array.isArray(value);
        const structureIssue = !isRecord(body)
          ? 'root_not_object'
          : !Array.isArray(body.data)
            ? 'data_not_array'
            : !isRecord(body.pagination)
              ? 'pagination_not_object'
              : undefined;
        if (structureIssue) {
          console.error('Chariow product response structure was invalid.', {
            page: pageCount + 1,
            reason: structureIssue,
          });
          throw serviceUnavailable();
        }

        // Zod includes the raw input only so the diagnostic can derive its type; it is never logged.
        const parsedPage = chariowProductsPageSchema.safeParse(body, { reportInput: true });
        if (!parsedPage.success) {
          const issues = parsedPage.error.issues.map((issue) => ({
            path: issue.path.map((segment) =>
              typeof segment === 'symbol' ? segment.toString() : segment,
            ),
            code: issue.code,
            expected: 'expected' in issue ? issue.expected : undefined,
            received: getValueType(issue.input),
          }));
          console.error('Chariow product response failed schema validation.', {
            page: pageCount + 1,
            issueCount: parsedPage.error.issues.length,
            issueCodes: [...new Set(parsedPage.error.issues.map((issue) => issue.code))],
            issues,
          });
          throw serviceUnavailable();
        }

        products.push(...parsedPage.data.data);
        pageCount += 1;

        if (!parsedPage.data.pagination.has_more_pages) {
          hasMorePages = false;
          continue;
        }

        const nextCursor = parsedPage.data.pagination.next_cursor;
        if (!nextCursor || seenCursors.has(nextCursor)) {
          console.error('Chariow product pagination returned an invalid cursor.', {
            page: pageCount,
            reason: !nextCursor ? 'missing_cursor' : 'repeated_cursor',
          });
          throw serviceUnavailable();
        }

        seenCursors.add(nextCursor);
        cursor = nextCursor;
      }

      const publishedProducts = products
        .filter((product) => product.status === 'published')
        .map(toPublicProduct);
      const categories = new Map<string, { slug: string; name: string }>();

      for (const product of publishedProducts) {
        if (product.category) {
          categories.set(product.category.slug, product.category);
        }
      }

      return {
        categories: [...categories.values()],
        products: publishedProducts,
      };
    },
  };
}
