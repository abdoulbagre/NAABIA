import { AuthError } from '@netlify/identity';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleAdminCatalog } from '../../netlify/functions/admin-catalog.mts';
import { handleAuthLogin } from '../../netlify/functions/auth-login.mts';
import {
  handleAuthLogout,
  requestIdentityRevocation,
} from '../../netlify/functions/auth-logout.mts';
import { handleAuthRecovery } from '../../netlify/functions/auth-recovery.mts';
import { handleAuthSession } from '../../netlify/functions/auth-session.mts';
import {
  hasAdminPermission,
  requireAdminPermission,
  resolveAdminPrincipal,
} from '../../netlify/functions/_shared/admin-authorization.mts';
import { assertRequestOrigin } from '../../netlify/functions/_shared/auth-security.mts';
import { ApiError } from '../../netlify/functions/_shared/http';

const secureOrigin = 'https://naabia.test';

function jsonRequest(path: string, body: unknown, origin = secureOrigin): Request {
  return new Request(`${secureOrigin}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin,
    },
    body: JSON.stringify(body),
  });
}

describe('Netlify Identity handlers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects login attempts from missing or foreign origins', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    const missingOrigin = await handleAuthLogin(
      new Request(`${secureOrigin}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'admin@naabia.test', password: 'correct-password' }),
      }),
      { verifyOrigin: assertRequestOrigin, login },
    );
    const foreignOrigin = await handleAuthLogin(
      jsonRequest(
        '/api/auth/login',
        {
          email: 'admin@naabia.test',
          password: 'correct-password',
        },
        'https://untrusted.test',
      ),
      { verifyOrigin: assertRequestOrigin, login },
    );

    expect(missingOrigin.status).toBe(403);
    expect(foreignOrigin.status).toBe(403);
    expect(login).not.toHaveBeenCalled();
  });

  it('returns a generic authentication error for rejected credentials', async () => {
    const response = await handleAuthLogin(
      jsonRequest('/api/auth/login', {
        email: 'admin@naabia.test',
        password: 'wrong-password',
      }),
      {
        verifyOrigin: vi.fn(),
        login: async () => {
          throw new AuthError('Identity response details', 401);
        },
      },
    );

    expect(response.status).toBe(401);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({
      error: {
        code: 'unauthenticated',
        message: 'Adresse courriel ou mot de passe invalide.',
      },
    });
    expect(body).not.toContain('Identity response details');
  });

  it('passes repeated login attempts to the provider and keeps invalid-credential responses uniform', async () => {
    const login = vi.fn().mockRejectedValue(new AuthError('Invalid credentials', 401));
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        handleAuthLogin(
          jsonRequest('/api/auth/login', {
            email: 'admin@naabia.test',
            password: 'wrong-password',
          }),
          { verifyOrigin: vi.fn(), login },
        ),
      ),
    );
    const bodies = await Promise.all(responses.map((response) => response.text()));

    expect(responses.map((response) => response.status)).toEqual([401, 401, 401, 401]);
    expect(new Set(bodies).size).toBe(1);
    expect(login).toHaveBeenCalledTimes(4);
  });

  it('accepts a login without returning credentials or session tokens', async () => {
    const login = vi.fn().mockResolvedValue({ id: 'identity-user' });
    const response = await handleAuthLogin(
      jsonRequest('/api/auth/login', {
        email: 'admin@naabia.test',
        password: 'correct-password',
      }),
      { verifyOrigin: vi.fn(), login },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ data: { authenticated: true } });
    expect(login).toHaveBeenCalledWith('admin@naabia.test', 'correct-password');
  });

  it('requires HTTPS outside the local development loopback', async () => {
    const response = await handleAuthLogout(
      new Request('http://untrusted.test/api/auth/logout', { method: 'POST' }),
      {
        verifyOrigin: vi.fn(),
        getAccessToken: () => undefined,
        revokeIdentitySession: vi.fn(),
        clearCookies: vi.fn(),
      },
    );
    const adminResponse = await handleAdminCatalog(
      new Request('http://untrusted.test/api/admin/catalog'),
      {
        resolvePrincipal: vi.fn().mockResolvedValue(null),
        listCatalog: vi.fn(),
      },
    );

    expect(response.status).toBe(403);
    expect(adminResponse.status).toBe(403);
  });

  it('confirms logout only after Identity confirms revocation and clears both local cookies', async () => {
    const clearCookies = vi.fn();
    const revokeIdentitySession = vi.fn().mockResolvedValue(undefined);
    const response = await handleAuthLogout(
      new Request(`${secureOrigin}/api/auth/logout`, {
        method: 'POST',
        headers: { origin: secureOrigin },
      }),
      {
        verifyOrigin: vi.fn(),
        getAccessToken: () => 'private-access-token',
        revokeIdentitySession,
        clearCookies,
      },
    );

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({
      data: { localSignedOut: true, identityRevocation: 'confirmed' },
    });
    expect(revokeIdentitySession).toHaveBeenCalledWith('private-access-token');
    expect(clearCookies).toHaveBeenCalledOnce();
    expect(body).not.toContain('private-access-token');
  });

  it('requires a successful Identity HTTP status before confirming revocation', async () => {
    const fetchIdentity = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await expect(
      requestIdentityRevocation(
        'https://naabia.test/.netlify/identity',
        'identity-token',
        fetchIdentity,
      ),
    ).resolves.toBeUndefined();
    expect(fetchIdentity).toHaveBeenCalledWith(
      'https://naabia.test/.netlify/identity/logout',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer identity-token' },
        redirect: 'error',
      }),
    );

    await expect(
      requestIdentityRevocation(
        'https://naabia.test/.netlify/identity',
        'identity-token',
        vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
      ),
    ).rejects.toThrow('Netlify Identity did not confirm session revocation.');
  });

  it('surfaces Identity network failures to the logout handler', async () => {
    await expect(
      requestIdentityRevocation(
        'https://naabia.test/.netlify/identity',
        'identity-token',
        vi.fn().mockRejectedValue(new TypeError('network failure')),
      ),
    ).rejects.toThrow('network failure');
  });

  it('does not confirm revocation when Identity returns an HTTP failure', async () => {
    const clearCookies = vi.fn();
    const response = await handleAuthLogout(
      new Request(`${secureOrigin}/api/auth/logout`, {
        method: 'POST',
        headers: { origin: secureOrigin },
      }),
      {
        verifyOrigin: vi.fn(),
        getAccessToken: () => 'expired-access-token',
        revokeIdentitySession: vi.fn().mockRejectedValue(new Error('Identity returned 401')),
        clearCookies,
      },
    );

    expect(response.status).toBe(503);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({
      error: {
        code: 'service_unavailable',
        message:
          'La session locale est fermée, mais la révocation auprès de Netlify Identity n’a pas été confirmée.',
      },
      data: { localSignedOut: true, identityRevocation: 'not_confirmed' },
    });
    expect(clearCookies).toHaveBeenCalledOnce();
    expect(body).not.toContain('expired-access-token');
  });

  it('closes the local session and reports unconfirmed revocation after a network error', async () => {
    const clearCookies = vi.fn();
    const response = await handleAuthLogout(
      new Request(`${secureOrigin}/api/auth/logout`, {
        method: 'POST',
        headers: { origin: secureOrigin },
      }),
      {
        verifyOrigin: vi.fn(),
        getAccessToken: () => 'private-access-token',
        revokeIdentitySession: vi.fn().mockRejectedValue(new TypeError('network failure')),
        clearCookies,
      },
    );

    expect(response.status).toBe(503);
    expect((await response.json()).data).toEqual({
      localSignedOut: true,
      identityRevocation: 'not_confirmed',
    });
    expect(clearCookies).toHaveBeenCalledOnce();
  });

  it('allows local logout without a token but never claims remote revocation', async () => {
    const clearCookies = vi.fn();
    const revokeIdentitySession = vi.fn();
    const response = await handleAuthLogout(
      new Request(`${secureOrigin}/api/auth/logout`, {
        method: 'POST',
        headers: { origin: secureOrigin },
      }),
      {
        verifyOrigin: vi.fn(),
        getAccessToken: () => undefined,
        revokeIdentitySession,
        clearCookies,
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { localSignedOut: true, identityRevocation: 'not_attempted' },
    });
    expect(revokeIdentitySession).not.toHaveBeenCalled();
    expect(clearCookies).toHaveBeenCalledOnce();
  });

  it('keeps the successful recovery response generic and never returns the submitted email', async () => {
    const requestRecovery = vi.fn().mockResolvedValue(undefined);
    const response = await handleAuthRecovery(
      jsonRequest('/api/auth/recovery', { email: 'private@naabia.test' }),
      { verifyOrigin: vi.fn(), requestRecovery },
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).not.toContain('private@naabia.test');
    expect(body).toContain('Si ce compte peut récupérer son accès');
    expect(JSON.parse(body)).toEqual({
      data: {
        requestReceived: true,
        message: 'Si ce compte peut récupérer son accès, un message de récupération sera envoyé.',
      },
    });
    expect(requestRecovery).toHaveBeenCalledWith('private@naabia.test');
  });

  it('returns the same recovery response for missing accounts and provider or network failures', async () => {
    const safeErrorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const requestRecovery = async (recovery: () => Promise<void>): Promise<Response> =>
      handleAuthRecovery(jsonRequest('/api/auth/recovery', { email: 'private@naabia.test' }), {
        verifyOrigin: vi.fn(),
        requestRecovery: recovery,
      });

    const responses = await Promise.all([
      requestRecovery(async () => {}),
      requestRecovery(async () => {
        throw new AuthError('account not found', 404);
      }),
      requestRecovery(async () => {
        throw new AuthError('Identity limit reached', 429);
      }),
      requestRecovery(async () => {
        throw new TypeError('network failure');
      }),
    ]);

    const results = await Promise.all(
      responses.map(async (response) => ({
        status: response.status,
        body: await response.text(),
      })),
    );
    expect(results).toEqual(
      Array.from({ length: 4 }, () => ({
        status: 200,
        body: JSON.stringify({
          data: {
            requestReceived: true,
            message:
              'Si ce compte peut récupérer son accès, un message de récupération sera envoyé.',
          },
        }),
      })),
    );
    expect(safeErrorLog).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(safeErrorLog.mock.calls)).not.toContain('private@naabia.test');
    expect(JSON.stringify(safeErrorLog.mock.calls)).not.toContain('account not found');
  });

  it('returns 401 for anonymous and expired sessions, and 403 for a signed-in user without a role', async () => {
    const listCatalog = vi.fn().mockResolvedValue([]);
    const noSession = await handleAdminCatalog(new Request(`${secureOrigin}/api/admin/catalog`), {
      resolvePrincipal: async () => null,
      listCatalog,
    });
    const expiredSession = await handleAuthSession(
      new Request(`${secureOrigin}/api/auth/session`),
      {
        resolvePrincipal: async () => null,
      },
    );
    const noRole = await handleAdminCatalog(new Request(`${secureOrigin}/api/admin/catalog`), {
      resolvePrincipal: async () => ({ id: 'identity-user', roles: [] }),
      listCatalog,
    });

    expect(noSession.status).toBe(401);
    expect(expiredSession.status).toBe(401);
    expect(noRole.status).toBe(403);
    expect(listCatalog).not.toHaveBeenCalled();
  });

  it('checks current Identity roles and renews the session before authorization', async () => {
    const provider = {
      refreshSession: vi.fn().mockResolvedValue('renewed-token'),
      getSessionUser: vi.fn().mockResolvedValue({
        id: 'identity-user',
        email: 'admin@naabia.test',
        roles: ['super_admin'],
      }),
      getIdentityUser: vi.fn().mockResolvedValue({
        id: 'identity-user',
        email: 'admin@naabia.test',
        roles: ['editor'],
      }),
    };

    await expect(resolveAdminPrincipal(provider)).resolves.toEqual({
      id: 'identity-user',
      email: 'admin@naabia.test',
      roles: ['editor'],
    });
    expect(provider.refreshSession).toHaveBeenCalledOnce();
    expect(provider.getIdentityUser).toHaveBeenCalledWith('identity-user');
  });

  it('fails closed when the current Identity role lookup cannot be verified', async () => {
    const provider = {
      refreshSession: vi.fn().mockResolvedValue(null),
      getSessionUser: vi.fn().mockResolvedValue({ id: 'identity-user' }),
      getIdentityUser: vi.fn().mockRejectedValue(new AuthError('operator token unavailable', 401)),
    };

    await expect(resolveAdminPrincipal(provider)).rejects.toMatchObject({
      status: 503,
      code: 'service_unavailable',
    });
  });

  it('enforces least privilege for roles and serves a session only to an Admin role', async () => {
    expect(hasAdminPermission(['editor'], 'catalog:read')).toBe(true);
    expect(hasAdminPermission(['editor'], 'settings:write')).toBe(false);
    await expect(
      requireAdminPermission('settings:write', async () => ({
        id: 'identity-user',
        roles: ['editor'],
      })),
    ).rejects.toBeInstanceOf(ApiError);

    const response = await handleAuthSession(new Request(`${secureOrigin}/api/auth/session`), {
      resolvePrincipal: async () => ({
        id: 'identity-user',
        email: 'editor@naabia.test',
        roles: ['editor'],
      }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: {
        user: { id: 'identity-user', email: 'editor@naabia.test' },
        roles: ['editor'],
      },
    });
  });
});
