import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChariowClient } from '../../netlify/functions/_shared/chariow-client';

function providerProduct(overrides: Record<string, unknown> = {}) {
  return {
    id: 'prd_abc123',
    name: 'Guide pratique',
    slug: 'guide-pratique',
    description: '<p>Une description.</p>',
    type: 'ebook',
    status: 'published',
    category: { value: 'guides', label: 'Guides' },
    pictures: { cover: 'https://cdn.example.test/guide.jpg' },
    rating: { total_ratings: 14, thumbs_up_percentage: 96 },
    pricing: {
      price: { value: 15, formatted: '15,00 €', currency: 'EUR' },
      current_price: { value: 12, formatted: '12,00 €', currency: 'EUR' },
      price_off: '20%',
    },
    ...overrides,
  };
}

function providerPage(
  products: unknown[],
  pagination: { next_cursor: string | null; has_more_pages: boolean } = {
    next_cursor: null,
    has_more_pages: false,
  },
) {
  return new Response(JSON.stringify({ data: products, pagination }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Chariow catalogue client', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uses the server bearer key and preserves the published Chariow ID and public price data', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        providerPage([
          providerProduct(),
          providerProduct({ id: 'prd_draft1', status: 'draft', slug: 'draft' }),
        ]),
      );
    const result = await createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl,
    }).listCatalog();

    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, options] = fetchImpl.mock.calls[0];
    expect(new URL(String(url)).href).toBe('https://api.chariow.com/v1/products?per_page=100');
    expect(new Headers(options?.headers).get('authorization')).toBe('Bearer server-only-key');
    expect(result).toEqual({
      categories: [{ slug: 'guides', name: 'Guides' }],
      products: [
        {
          source: 'chariow',
          productId: 'prd_abc123',
          slug: 'guide-pratique',
          title: 'Guide pratique',
          description: '<p>Une description.</p>',
          productType: 'ebook',
          category: { slug: 'guides', name: 'Guides' },
          cover: {
            src: 'https://cdn.example.test/guide.jpg',
            alt: 'Guide pratique',
          },
          price: { value: 12, formatted: '12,00 €', currency: 'EUR' },
          previousPrice: { value: 15, formatted: '15,00 €', currency: 'EUR' },
          discountPercent: 20,
        },
      ],
    });
  });

  it('follows the documented cursor and excludes non-published products', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        providerPage([providerProduct()], {
          next_cursor: 'cursor-2',
          has_more_pages: true,
        }),
      )
      .mockResolvedValueOnce(
        providerPage([
          providerProduct({ id: 'prd_unpublished', status: 'suspended', slug: 'suspended' }),
        ]),
      );
    const result = await createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl,
    }).listCatalog();

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(new URL(String(fetchImpl.mock.calls[1][0])).searchParams.get('cursor')).toBe('cursor-2');
    expect(result.products).toHaveLength(1);
    expect(result.products[0]).toMatchObject({ productId: 'prd_abc123' });
  });

  it('does not expose provider errors or accept a missing credential', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const unauthorized = createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl: vi
        .fn()
        .mockResolvedValue(new Response('private provider details', { status: 401 })),
    });
    const rateLimited = createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl: vi.fn().mockResolvedValue(
        new Response('private provider details', {
          status: 429,
          headers: { 'Retry-After': '30' },
        }),
      ),
    });

    await expect(unauthorized.listCatalog()).rejects.toMatchObject({
      status: 503,
      code: 'service_unavailable',
      message: 'Le catalogue est temporairement indisponible.',
    });
    await expect(rateLimited.listCatalog()).rejects.toMatchObject({
      status: 429,
      code: 'rate_limited',
      message: 'Le catalogue est momentanément limité. Réessayez plus tard.',
      headers: { 'Retry-After': '30' },
    });
    expect(() => createChariowClient({ apiKey: ' ' })).toThrowError(
      expect.objectContaining({ status: 503 }),
    );
  });

  it('returns a controlled error for network failures and invalid provider responses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const networkFailure = createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl: vi.fn().mockRejectedValue(new Error('private network detail')),
    });
    const invalidPayload = createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl: vi.fn().mockResolvedValue(providerPage([{ unexpected: true }])),
    });
    const invalidJson = createChariowClient({
      apiKey: 'server-only-key',
      fetchImpl: vi.fn().mockResolvedValue(new Response('not json', { status: 200 })),
    });

    await expect(networkFailure.listCatalog()).rejects.toMatchObject({
      status: 503,
      code: 'service_unavailable',
    });
    await expect(invalidPayload.listCatalog()).rejects.toMatchObject({
      status: 503,
      code: 'service_unavailable',
    });
    await expect(invalidJson.listCatalog()).rejects.toMatchObject({
      status: 503,
      code: 'service_unavailable',
    });
  });
});
