import type { Config } from '@netlify/functions';
import type { PublicCatalogData } from '@naabia/shared';
import { publicCatalogQuerySchema } from '@naabia/validation';
import {
  ApiError,
  assertMethod,
  jsonResponse,
  parseQuery,
  safelyHandleApiRequest,
} from './_shared/http';
import { createChariowClient } from './_shared/chariow-client';

export interface PublicCatalogDependencies {
  listCatalog: () => Promise<PublicCatalogData>;
}

export const config: Config = { method: ['GET'] };

export async function handlePublicCatalog(
  request: Request,
  dependencies?: PublicCatalogDependencies,
): Promise<Response> {
  return safelyHandleApiRequest(async () => {
    assertMethod(request, ['GET']);
    parseQuery(request, publicCatalogQuerySchema);

    const listCatalog =
      dependencies?.listCatalog ??
      (() => {
        const apiKey = Netlify.env.get('CHARIOW_API_KEY');
        if (!apiKey || apiKey.trim().length === 0) {
          throw new ApiError(
            503,
            'service_unavailable',
            'Le catalogue est temporairement indisponible.',
          );
        }

        return createChariowClient({ apiKey }).listCatalog();
      });
    const data = await listCatalog();
    return jsonResponse({ data }, 200, {
      'Netlify-CDN-Cache-Control': 'public, durable, max-age=60, stale-while-revalidate=120',
    });
  });
}

export default async function publicCatalog(request: Request): Promise<Response> {
  return handlePublicCatalog(request);
}
