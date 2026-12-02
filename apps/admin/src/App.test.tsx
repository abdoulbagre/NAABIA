import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('admin authentication gate', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/admin/');
  });

  it('renders the Admin workspace only after the server authorizes a role', async () => {
    window.history.replaceState(null, '', '/admin/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          data: {
            user: { id: 'identity-user', email: 'editor@naabia.test' },
            roles: ['editor'],
          },
        }),
      ),
    );

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Vue d’ensemble' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Déconnexion' })).toBeVisible();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('routes an anonymous visitor to the login page instead of rendering private UI', async () => {
    window.history.replaceState(null, '', '/admin/');
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(
            { error: { code: 'unauthenticated', message: 'Une authentification est requise.' } },
            401,
          ),
        ),
    );

    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Connectez-vous à l’administration' }),
    ).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Vue d’ensemble' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/admin/login');
    });
  });

  it('shows a permission denial for a signed-in identity without an Admin role', async () => {
    window.history.replaceState(null, '', '/admin/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: 'forbidden',
              message: 'Votre compte ne dispose pas des droits nécessaires.',
            },
          },
          403,
        ),
      ),
    );

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Accès non autorisé' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Vue d’ensemble' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
  });
});
