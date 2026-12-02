interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
  data?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export class AuthApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly data?: unknown,
  ) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export async function requestAuthApi(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<unknown> {
  const method = options.method ?? 'GET';
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 429) {
    throw new AuthApiError(429, 'rate_limited', 'Trop de requêtes. Réessayez plus tard.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AuthApiError(
      response.status,
      'invalid_response',
      'Le service d’authentification a renvoyé une réponse invalide.',
    );
  }

  if (!response.ok) {
    const errorBody: ApiErrorBody = isRecord(payload) ? payload : {};
    const details = isRecord(errorBody.error) ? errorBody.error : undefined;
    throw new AuthApiError(
      response.status,
      typeof details?.code === 'string' ? details.code : 'request_failed',
      typeof details?.message === 'string'
        ? details.message
        : 'La demande n’a pas pu être traitée.',
      errorBody.data,
    );
  }

  if (!isRecord(payload) || !('data' in payload)) {
    throw new AuthApiError(
      response.status,
      'invalid_response',
      'Le service d’authentification a renvoyé une réponse invalide.',
    );
  }

  return payload.data;
}

export function clearLocalIdentityCookies(): void {
  document.cookie = 'nf_jwt=; path=/; secure; samesite=lax; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  document.cookie =
    'nf_refresh=; path=/; secure; samesite=lax; expires=Thu, 01 Jan 1970 00:00:00 GMT';
}
