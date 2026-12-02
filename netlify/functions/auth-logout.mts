import { getContext } from '@netlify/functions';
import { getIdentityConfig } from '@netlify/identity';
import { assertMethod, jsonResponse, safelyHandleApiRequest } from './_shared/http';
import { assertRequestOrigin, assertSecureTransport } from './_shared/auth-security.mjs';

type IdentityRevocation = 'confirmed' | 'not_attempted' | 'not_confirmed';

export interface AuthLogoutDependencies {
  verifyOrigin: (request: Request) => void;
  getAccessToken: () => string | undefined;
  revokeIdentitySession: (accessToken: string) => Promise<void>;
  clearCookies: () => void;
}

export async function requestIdentityRevocation(
  identityUrl: string,
  accessToken: string,
  fetchIdentity: typeof fetch = fetch,
): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetchIdentity(`${identityUrl}/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Netlify Identity did not confirm session revocation.');
  } finally {
    clearTimeout(timeout);
  }
}

const defaultDependencies: AuthLogoutDependencies = {
  verifyOrigin: assertRequestOrigin,
  getAccessToken: () => getContext().cookies.get('nf_jwt'),
  revokeIdentitySession: async (accessToken) => {
    const identity = getIdentityConfig();
    if (!identity) throw new Error('Netlify Identity is not configured for this request.');
    await requestIdentityRevocation(identity.url, accessToken);
  },
  clearCookies: () => {
    const cookies = getContext().cookies;
    cookies.delete('nf_jwt');
    cookies.delete('nf_refresh');
  },
};

export async function handleAuthLogout(
  request: Request,
  dependencies: AuthLogoutDependencies = defaultDependencies,
): Promise<Response> {
  return safelyHandleApiRequest(async () => {
    assertMethod(request, ['POST']);
    assertSecureTransport(request);
    dependencies.verifyOrigin(request);

    const accessToken = dependencies.getAccessToken();
    if (!accessToken) {
      dependencies.clearCookies();
      return jsonResponse({
        data: {
          localSignedOut: true,
          identityRevocation: 'not_attempted' satisfies IdentityRevocation,
        },
      });
    }

    let identityRevocation: IdentityRevocation;
    try {
      await dependencies.revokeIdentitySession(accessToken);
      identityRevocation = 'confirmed';
    } catch {
      identityRevocation = 'not_confirmed';
    } finally {
      dependencies.clearCookies();
    }

    if (identityRevocation === 'confirmed') {
      return jsonResponse({ data: { localSignedOut: true, identityRevocation } });
    }

    return jsonResponse(
      {
        error: {
          code: 'service_unavailable',
          message:
            'La session locale est fermée, mais la révocation auprès de Netlify Identity n’a pas été confirmée.',
        },
        data: { localSignedOut: true, identityRevocation },
      },
      503,
    );
  });
}

export default async function authLogout(request: Request): Promise<Response> {
  return handleAuthLogout(request);
}
