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

function getErrorType(error: unknown): 'type_error' | 'timeout_error' | 'other_error' | 'non_error' {
  if (!(error instanceof Error)) return 'non_error';
  if (error.name === 'TypeError') return 'type_error';
  if (error.name === 'TimeoutError') return 'timeout_error';
  return 'other_error';
}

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
        let apiKey: string | undefined;
        try {
          apiKey = Netlify.env.get('CHARIOW_API_KEY');
        } catch (error) {
          console.error('Failed to read Chariow API credential.', {
            errorType: getErrorType(error),
          });
          throw error;
        }

        if (!apiKey || apiKey.trim().length === 0) {
          console.error('Chariow API credential is unavailable.', {
            variable: 'CHARIOW_API_KEY',
            state: apiKey === undefined ? 'missing' : 'empty',
          });
          throw new ApiError(
            503,
            'service_unavailable',
            'Le catalogue est temporairement indisponible.',
          );
        }

        return (async () => {
          try {
            return await createChariowClient({ apiKey }).listCatalog();
          } catch (error) {
            if (!(error instanceof ApiError)) {
              console.error('Unexpected Chariow catalogue exception.', {
                errorType: getErrorType(error),
              });
            }
            throw error;
          }
        })();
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
