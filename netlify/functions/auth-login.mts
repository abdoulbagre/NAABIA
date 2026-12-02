import type { Config } from '@netlify/functions';
import { AuthError, login } from '@netlify/identity';
import { identityLoginSchema } from '@naabia/validation';
import {
  ApiError,
  assertMethod,
  jsonResponse,
  parseJsonBody,
  safelyHandleApiRequest,
} from './_shared/http';
import { assertRequestOrigin, assertSecureTransport } from './_shared/auth-security.mjs';

export interface AuthLoginDependencies {
  verifyOrigin: (request: Request) => void;
  login: (email: string, password: string) => Promise<unknown>;
}

const defaultDependencies: AuthLoginDependencies = {
  verifyOrigin: assertRequestOrigin,
  login,
};

export async function handleAuthLogin(
  request: Request,
  dependencies: AuthLoginDependencies = defaultDependencies,
): Promise<Response> {
  return safelyHandleApiRequest(async () => {
    assertMethod(request, ['POST']);
    assertSecureTransport(request);
    dependencies.verifyOrigin(request);
    const credentials = await parseJsonBody(request, identityLoginSchema);

    try {
      await dependencies.login(credentials.email, credentials.password);
    } catch (error) {
      if (error instanceof AuthError && error.status === 429) {
        throw new ApiError(429, 'rate_limited', 'Trop de tentatives. Réessayez plus tard.');
      }
      if (error instanceof AuthError && error.status && error.status >= 500) {
        throw new ApiError(
          503,
          'service_unavailable',
          'Le service d’authentification est indisponible.',
          undefined,
          { cause: error },
        );
      }
      if (error instanceof AuthError) {
        throw new ApiError(401, 'unauthenticated', 'Adresse courriel ou mot de passe invalide.');
      }
      throw error;
    }

    return jsonResponse({ data: { authenticated: true } });
  });
}

export default async function authLogin(request: Request): Promise<Response> {
  return handleAuthLogin(request);
}

export const config: Config = {
  method: 'POST',
  path: '/api/auth/login',
  rateLimit: {
    windowLimit: 10,
    windowSize: 60,
    // Platform-only IP aggregation; the application does not persist client IPs.
    aggregateBy: ['ip', 'domain'],
  },
};
