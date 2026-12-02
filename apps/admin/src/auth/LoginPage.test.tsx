import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { acceptInvite, handleAuthCallback, updateUser } from '@netlify/identity';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

vi.mock('@netlify/identity', () => ({
  acceptInvite: vi.fn(),
  handleAuthCallback: vi.fn(),
  updateUser: vi.fn(),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Admin login and account recovery', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/admin/login');
  });

  it('labels credentials, allows password visibility, and reports rejected login', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: 'unauthenticated',
              message: 'Adresse courriel ou mot de passe invalide.',
            },
          },
          401,
        ),
      ),
    );

    render(
      <LoginPage
        checkingSession={false}
        onAuthenticated={vi.fn().mockResolvedValue('authorized')}
        onLogout={vi.fn()}
      />,
    );

    const emailInput = screen.getByRole('textbox', { name: 'Adresse courriel' });
    const passwordInput = screen.getByLabelText('Mot de passe');
    expect(emailInput).toHaveAttribute('autocomplete', 'username');
    expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');

    await user.type(emailInput, 'editor@naabia.test');
    await user.type(passwordInput, 'bad-password');
    await user.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
    expect(passwordInput).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Adresse courriel ou mot de passe invalide.',
    );
  });

  it('sends recovery requests without disclosing whether an account exists', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        data: {
          accepted: true,
          message: 'Si ce compte peut récupérer son accès, un message de récupération sera envoyé.',
        },
      }),
    );
    vi.stubGlobal('fetch', fetch);

    render(
      <LoginPage
        checkingSession={false}
        onAuthenticated={vi.fn().mockResolvedValue('authorized')}
        onLogout={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Mot de passe oublié ?' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Adresse courriel' }),
      'person@naabia.test',
    );
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Si ce compte peut récupérer son accès',
    );
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/recovery',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'person@naabia.test' }),
      }),
    );
  });

  it('accepts invitation callbacks and sets the invited user password', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/admin/login#invite_token=invite-token&type=invite');
    vi.mocked(handleAuthCallback).mockResolvedValue({
      type: 'invite',
      token: 'invite-token',
      user: null,
    });
    vi.mocked(acceptInvite).mockResolvedValue({ id: 'identity-user' });

    render(
      <LoginPage
        checkingSession={false}
        onAuthenticated={vi.fn().mockResolvedValue('authorized')}
        onLogout={vi.fn()}
      />,
    );

    await user.type(await screen.findByLabelText('Nouveau mot de passe'), 'long-enough-password');
    await user.type(screen.getByLabelText('Confirmez le mot de passe'), 'long-enough-password');
    await user.click(screen.getByRole('button', { name: 'Enregistrer le mot de passe' }));

    expect(acceptInvite).toHaveBeenCalledWith('invite-token', 'long-enough-password');
  });

  it('processes recovery callbacks before updating the password', async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, '', '/admin/login#recovery_token=recovery-token');
    vi.mocked(handleAuthCallback).mockResolvedValue({
      type: 'recovery',
      user: { id: 'identity-user' },
    });
    vi.mocked(updateUser).mockResolvedValue({ id: 'identity-user' });

    render(
      <LoginPage
        checkingSession={false}
        onAuthenticated={vi.fn().mockResolvedValue('authorized')}
        onLogout={vi.fn()}
      />,
    );

    await user.type(await screen.findByLabelText('Nouveau mot de passe'), 'updated-password');
    await user.type(screen.getByLabelText('Confirmez le mot de passe'), 'updated-password');
    await user.click(screen.getByRole('button', { name: 'Enregistrer le mot de passe' }));

    expect(updateUser).toHaveBeenCalledWith({ password: 'updated-password' });
  });
});
