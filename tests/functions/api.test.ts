import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAdminCatalog } from '../../netlify/functions/admin-catalog.mts';
import { handlePublicCatalog } from '../../netlify/functions/public-catalog.mts';
import { toPublicCatalogProduct } from '../../netlify/functions/_shared/catalog-repository';

describe('catalog API handlers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('serves the public catalogue from its injected provider', async () => {
    const listCatalog = vi.fn().mockResolvedValue({ categories: [], products: [] });
    const response = await handlePublicCatalog(
      new Request('https://naabia.test/api/public-catalog'),
      { listCatalog },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(await response.json()).toEqual({ data: { categories: [], products: [] } });
    expect(listCatalog).toHaveBeenCalledOnce();
  });

  it('rejects unsupported methods and unexpected public query parameters', async () => {
    const listCatalog = vi.fn().mockResolvedValue({ categories: [], products: [] });
    const postResponse = await handlePublicCatalog(
      new Request('https://naabia.test/api/public-catalog', { method: 'POST' }),
      { listCatalog },
    );
    const queryResponse = await handlePublicCatalog(
      new Request('https://naabia.test/api/public-catalog?source=chariow'),
      { listCatalog },
    );

    expect(postResponse.status).toBe(405);
    expect(postResponse.headers.get('allow')).toBe('GET');
    expect(queryResponse.status).toBe(400);
    expect(listCatalog).not.toHaveBeenCalled();
  });

  it('returns 401 without identity and 403 without a recognized Admin role', async () => {
    const request = new Request('https://naabia.test/api/admin/catalog');
    const listCatalog = vi.fn().mockResolvedValue([]);
    const unauthenticated = await handleAdminCatalog(request, {
      resolvePrincipal: async () => null,
      listCatalog,
    });
    const authenticated = await handleAdminCatalog(request, {
      resolvePrincipal: async () => ({ id: 'identity-user', roles: [] }),
      listCatalog,
    });

    expect(unauthenticated.status).toBe(401);
    expect(authenticated.status).toBe(403);
    expect(listCatalog).not.toHaveBeenCalled();
  });

  it('validates Admin filters after authorization and rejects write methods', async () => {
    const dependencies = {
      resolvePrincipal: async () => ({ id: 'verified-user', roles: ['admin'] }),
      listCatalog: vi.fn().mockResolvedValue([]),
    };
    const invalidFilter = await handleAdminCatalog(
      new Request('https://naabia.test/api/admin/catalog?status=unknown'),
      dependencies,
    );
    const writeRequest = await handleAdminCatalog(
      new Request('https://naabia.test/api/admin/catalog', { method: 'DELETE' }),
      dependencies,
    );

    expect(invalidFilter.status).toBe(400);
    expect(writeRequest.status).toBe(405);
    expect(dependencies.listCatalog).not.toHaveBeenCalled();
  });

  it('serves an Admin catalogue only after the injected authorization policy allows it', async () => {
    const listCatalog = vi.fn().mockResolvedValue([]);
    const response = await handleAdminCatalog(
      new Request('https://naabia.test/api/admin/catalog?source=internal&status=active'),
      {
        resolvePrincipal: async () => ({ id: 'verified-user', roles: ['editor'] }),
        listCatalog,
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { products: [] } });
    expect(listCatalog).toHaveBeenCalledWith({ source: 'internal', status: 'active' });
  });

  it('returns controlled server errors without exposing database error text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await handlePublicCatalog(
      new Request('https://naabia.test/api/public-catalog'),
      { listCatalog: async () => Promise.reject(new Error('SELECT secret_column FROM products')) },
    );

    const responseText = await response.text();

    expect(response.status).toBe(500);
    expect(responseText).not.toContain('secret_column');
    expect(JSON.parse(responseText)).toEqual({
      error: {
        code: 'internal_error',
        message: 'Une erreur inattendue est survenue.',
      },
    });
  });

  it('returns a controlled unavailable response when the server key is missing', async () => {
    vi.stubGlobal('Netlify', { env: { get: vi.fn(() => undefined) } });

    const response = await handlePublicCatalog(
      new Request('https://naabia.test/api/public-catalog'),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: {
        code: 'service_unavailable',
        message: 'Le catalogue est temporairement indisponible.',
      },
    });
  });

  it('projects only public catalogue fields from a database-shaped record', () => {
    const databaseRow = {
      slug: 'guide-numerique',
      title: 'Guide numérique',
      description: 'Une description.',
      creator: 'NAABIA',
      format: 'PDF',
      displayPrice: '12.5000',
      currency: 'EUR',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      categorySlug: 'guides',
      categoryName: 'Guides',
      coverUrl: 'https://cdn.example.test/cover.jpg',
      coverAltText: null,
      id: 'internal-id',
      source: 'chariow',
      sourceId: 'prd_private-id',
    };
    const product = toPublicCatalogProduct(databaseRow);

    expect(product).toEqual({
      slug: 'guide-numerique',
      title: 'Guide numérique',
      createdAt: '2026-01-01T00:00:00.000Z',
      description: 'Une description.',
      creator: 'NAABIA',
      format: 'PDF',
      category: { slug: 'guides', name: 'Guides' },
      cover: {
        src: 'https://cdn.example.test/cover.jpg',
        alt: 'Guide numérique',
      },
      price: { amount: '12.5000', currency: 'EUR' },
    });
    expect(product).not.toHaveProperty('id');
    expect(product).not.toHaveProperty('source');
    expect(product).not.toHaveProperty('sourceId');
  });
});
