import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLocalIdentityCookies, requestAuthApi } from './client';

describe('auth client logout handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = 'nf_jwt=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    document.cookie = 'nf_refresh=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  });

  it('clears both browser Identity cookies', () => {
    document.cookie = 'nf_jwt=access-token; path=/';
    document.cookie = 'nf_refresh=refresh-token; path=/';
    expect(document.cookie).toContain('nf_jwt=access-token');
    expect(document.cookie).toContain('nf_refresh=refresh-token');

    clearLocalIdentityCookies();

    expect(document.cookie).not.toContain('nf_jwt=');
    expect(document.cookie).not.toContain('nf_refresh=');
  });

  it('preserves explicit logout state returned with an API error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: 'service_unavailable', message: 'Révocation non confirmée.' },
            data: { localSignedOut: true, identityRevocation: 'not_confirmed' },
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(requestAuthApi('/api/auth/logout', { method: 'POST' })).rejects.toMatchObject({
      status: 503,
      data: { localSignedOut: true, identityRevocation: 'not_confirmed' },
    });
  });

  it('normalizes native 429 responses without exposing response details', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response('Too Many Requests', { status: 429 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ error: { message: 'account-specific detail' } }), {
            status: 429,
            headers: { 'Content-Type': 'application/json' },
          }),
        ),
    );

    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(requestAuthApi('/api/auth/recovery', { method: 'POST' })).rejects.toMatchObject({
        status: 429,
        code: 'rate_limited',
        message: 'Trop de requêtes. Réessayez plus tard.',
      });
    }
  });
});
