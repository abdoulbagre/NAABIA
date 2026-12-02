import type { Config } from '@netlify/functions';
import { requestPasswordRecovery } from '@netlify/identity';
import { identityRecoverySchema } from '@naabia/validation';
import { assertMethod, jsonResponse, parseJsonBody, safelyHandleApiRequest } from './_shared/http';
import { assertRequestOrigin, assertSecureTransport } from './_shared/auth-security.mjs';

export interface AuthRecoveryDependencies {
  verifyOrigin: (request: Request) => void;
  requestRecovery: (email: string) => Promise<void>;
}

const defaultDependencies: AuthRecoveryDependencies = {
  verifyOrigin: assertRequestOrigin,
  requestRecovery: requestPasswordRecovery,
};

export async function handleAuthRecovery(
  request: Request,
  dependencies: AuthRecoveryDependencies = defaultDependencies,
): Promise<Response> {
  return safelyHandleApiRequest(async () => {
    assertMethod(request, ['POST']);
    assertSecureTransport(request);
    dependencies.verifyOrigin(request);
    const { email } = await parseJsonBody(request, identityRecoverySchema);

    try {
      await dependencies.requestRecovery(email);
    } catch {
      console.error('Identity password recovery request failed.');
    }
    return jsonResponse({
      data: {
        requestReceived: true,
        message: 'Si ce compte peut récupérer son accès, un message de récupération sera envoyé.',
      },
    });
  });
}

export default async function authRecovery(request: Request): Promise<Response> {
  return handleAuthRecovery(request);
}

export const config: Config = {
  method: 'POST',
  path: '/api/auth/recovery',
  rateLimit: {
    windowLimit: 3,
    windowSize: 60,
    // Platform-only IP aggregation; the application does not persist client IPs.
    aggregateBy: ['ip', 'domain'],
  },
};
