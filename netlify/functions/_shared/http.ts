import { z } from '@naabia/validation';
import type { ApiErrorCode, ApiErrorResponse } from '@naabia/shared';

const jsonHeaders = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
};

const MAX_JSON_BODY_BYTES = 16 * 1024;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly headers?: HeadersInit,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ApiError';
  }
}

export function jsonResponse<T>(data: T, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(jsonHeaders);
  new Headers(headers).forEach((value, key) => responseHeaders.set(key, value));

  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

export function apiErrorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  headers?: HeadersInit,
): Response {
  const body: ApiErrorResponse = { error: { code, message } };
  return jsonResponse(body, status, headers);
}

export function assertMethod(request: Request, allowed: readonly string[]): void {
  if (!allowed.includes(request.method)) {
    throw new ApiError(405, 'method_not_allowed', 'Cette méthode n’est pas autorisée.', {
      Allow: allowed.join(', '),
    });
  }
}

export function parseQuery<S extends z.ZodType>(request: Request, schema: S): z.output<S> {
  const values: Record<string, string> = Object.create(null) as Record<string, string>;
  const params = new URL(request.url).searchParams;

  for (const [key, value] of params) {
    if (Object.hasOwn(values, key)) {
      throw new ApiError(400, 'bad_request', 'Les paramètres de la requête sont invalides.');
    }

    values[key] = value;
  }

  const result = schema.safeParse(values);
  if (!result.success) {
    throw new ApiError(400, 'bad_request', 'Les paramètres de la requête sont invalides.');
  }

  return result.data;
}

export async function parseJsonBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw new ApiError(415, 'unsupported_media_type', 'Le corps doit être au format JSON.');
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    throw new ApiError(413, 'payload_too_large', 'Le corps de la requête est trop volumineux.');
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new ApiError(400, 'bad_request', 'Le corps JSON est invalide.');
  }

  const chunks: Uint8Array[] = [];
  let bodySize = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    bodySize += value.byteLength;
    if (bodySize > MAX_JSON_BODY_BYTES) {
      throw new ApiError(413, 'payload_too_large', 'Le corps de la requête est trop volumineux.');
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(bodySize);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let rawBody: string;
  try {
    rawBody = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ApiError(400, 'bad_request', 'Le corps JSON est invalide.');
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    throw new ApiError(400, 'bad_request', 'Le corps JSON est invalide.');
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ApiError(400, 'bad_request', 'Le corps ne respecte pas le format attendu.');
  }

  return result.data;
}

export async function safelyHandleApiRequest(
  operation: () => Promise<Response>,
): Promise<Response> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status >= 500) console.error(`API request failed: ${error.code}`);
      return apiErrorResponse(error.status, error.code, error.message, error.headers);
    }

    console.error('Unhandled API request failure.');
    return apiErrorResponse(500, 'internal_error', 'Une erreur inattendue est survenue.');
  }
}
