import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { acceptInvite, handleAuthCallback, updateUser } from '@netlify/identity';
import {
  identityLoginSchema,
  identityNewPasswordSchema,
  identityRecoverySchema,
} from '@naabia/validation';
import { useForm } from 'react-hook-form';
import { AuthScreen } from './AuthScreen';
import { AuthApiError, requestAuthApi } from './client';

interface LoginPageProps {
  checkingSession: boolean;
  onAuthenticated: () => Promise<'authorized' | 'forbidden' | 'unavailable'>;
  onLogout: () => void;
}

type LoginValues = { email: string; password: string };
type RecoveryValues = { email: string };
type PasswordValues = { password: string; confirmation: string };
type LoginView = 'login' | 'recovery' | 'invite' | 'password-reset' | 'forbidden';

function getLoginNotice(): string | null {
  const reason = new URLSearchParams(window.location.search).get('reason');
  if (reason === 'expired') return 'Votre session a expiré. Connectez-vous de nouveau.';
  if (reason === 'required') return 'Connectez-vous pour accéder à l’administration.';
  if (reason === 'signed-out') {
    return 'Vous êtes déconnecté. Netlify Identity a confirmé la révocation de votre session.';
  }
  if (reason === 'revocation-unconfirmed') {
    return 'L’accès Admin a été fermé et la session locale supprimée, mais la révocation auprès de Netlify Identity n’a pas été confirmée.';
  }
  if (reason === 'logout-unconfirmed') {
    return 'L’accès Admin a été fermé et les cookies Identity locaux ont été supprimés, mais le serveur n’a pas confirmé le résultat de la révocation.';
  }
  return null;
}

function requestErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) return error.message;
  return 'Connexion au service impossible. Vérifiez votre connexion, puis réessayez.';
}

export function LoginPage({ checkingSession, onAuthenticated, onLogout }: LoginPageProps) {
  const [view, setView] = useState<LoginView>('login');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [recoverySent, setRecoverySent] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [callbackPending, setCallbackPending] = useState(() => window.location.hash.length > 1);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [loginNotice] = useState(getLoginNotice);
  const callbackStarted = useRef(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(identityLoginSchema),
    mode: 'onBlur',
  });
  const recoveryForm = useForm<RecoveryValues>({
    resolver: zodResolver(identityRecoverySchema),
    mode: 'onBlur',
  });
  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(identityNewPasswordSchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    if (callbackStarted.current || window.location.hash.length < 2) return;
    callbackStarted.current = true;

    void handleAuthCallback()
      .then(async (result) => {
        if (!result) return;
        if (result.type === 'invite') {
          if (!result.token) {
            setErrorMessage(
              'Ce lien d’invitation est incomplet. Demandez une nouvelle invitation.',
            );
            return;
          }
          setInviteToken(result.token);
          setView('invite');
          return;
        }
        if (result.type === 'recovery') {
          setView('password-reset');
          return;
        }

        const status = await onAuthenticated();
        if (status === 'forbidden') {
          setView('forbidden');
        } else if (status === 'unavailable') {
          setErrorMessage('Votre session ne peut pas être vérifiée pour le moment.');
        }
      })
      .catch(() => {
        setErrorMessage('Ce lien a expiré ou n’est plus valide. Demandez un nouveau lien.');
      })
      .finally(() => {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
        setCallbackPending(false);
      });
  }, [onAuthenticated]);

  async function submitLogin(values: LoginValues) {
    if (checkingSession) return;
    setErrorMessage(null);
    try {
      await requestAuthApi('/api/auth/login', { method: 'POST', body: values });
      const status = await onAuthenticated();
      if (status === 'forbidden') {
        setView('forbidden');
      } else if (status === 'unavailable') {
        setErrorMessage('Votre session ne peut pas être vérifiée pour le moment.');
      }
    } catch (error) {
      setErrorMessage(requestErrorMessage(error));
    }
  }

  async function submitRecovery(values: RecoveryValues) {
    setErrorMessage(null);
    try {
      await requestAuthApi('/api/auth/recovery', { method: 'POST', body: values });
      setRecoverySent(true);
    } catch (error) {
      setErrorMessage(requestErrorMessage(error));
    }
  }

  async function submitNewPassword(values: PasswordValues) {
    setErrorMessage(null);
    try {
      if (view === 'invite') {
        if (!inviteToken) {
          setErrorMessage('Le lien d’invitation est incomplet. Demandez une nouvelle invitation.');
          return;
        }
        await acceptInvite(inviteToken, values.password);
      } else {
        await updateUser({ password: values.password });
      }

      const status = await onAuthenticated();
      if (status === 'forbidden') {
        setView('forbidden');
      } else if (status === 'unavailable') {
        setErrorMessage('Votre session ne peut pas être vérifiée pour le moment.');
      }
    } catch {
      setErrorMessage(
        'Le mot de passe n’a pas pu être enregistré. Vérifiez le lien et réessayez, ou demandez un nouveau lien.',
      );
    }
  }

  if (callbackPending) {
    return (
      <AuthScreen>
        <p className="admin-auth-status" role="status" aria-live="polite">
          Vérification du lien…
        </p>
      </AuthScreen>
    );
  }

  if (view === 'forbidden') {
    return (
      <AuthScreen>
        <h1 className="admin-auth-title">Accès non autorisé</h1>
        <p className="admin-auth-description">
          Votre compte est connecté, mais aucun rôle Admin ne lui est attribué. Contactez un
          administrateur NAABIA pour demander l’accès.
        </p>
        <button
          className="admin-auth-button admin-auth-button--secondary"
          type="button"
          onClick={onLogout}
        >
          Se déconnecter
        </button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      {view === 'login' && (
        <div className="admin-auth-panel">
          <h1 className="admin-auth-title">Connectez-vous à l’administration</h1>
          <p className="admin-auth-description">
            Utilisez l’adresse courriel associée à votre invitation NAABIA.
          </p>
          {loginNotice && (
            <p className="admin-auth-notice" role="status">
              {loginNotice}
            </p>
          )}
          {errorMessage && (
            <p className="admin-auth-error" role="alert">
              {errorMessage}
            </p>
          )}
          <form
            className="admin-auth-form"
            aria-busy={loginForm.formState.isSubmitting}
            onSubmit={loginForm.handleSubmit(submitLogin)}
          >
            <label className="admin-auth-field" htmlFor="admin-login-email">
              <span>Adresse courriel</span>
              <input
                {...loginForm.register('email')}
                id="admin-login-email"
                type="email"
                name="email"
                required
                autoComplete="username"
                spellCheck={false}
                aria-invalid={Boolean(loginForm.formState.errors.email)}
                aria-describedby={
                  loginForm.formState.errors.email ? 'admin-login-email-error' : undefined
                }
              />
              {loginForm.formState.errors.email && (
                <span className="admin-auth-field__error" id="admin-login-email-error">
                  {loginForm.formState.errors.email.message}
                </span>
              )}
            </label>
            <div className="admin-auth-field">
              <label htmlFor="admin-login-password">Mot de passe</label>
              <span className="admin-auth-password">
                <input
                  {...loginForm.register('password')}
                  id="admin-login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  name="password"
                  required
                  autoComplete="current-password"
                  aria-invalid={Boolean(loginForm.formState.errors.password)}
                  aria-describedby={
                    loginForm.formState.errors.password ? 'admin-login-password-error' : undefined
                  }
                />
                <button
                  className="admin-auth-password__toggle"
                  type="button"
                  aria-label={
                    showLoginPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                  }
                  aria-pressed={showLoginPassword}
                  onClick={() => setShowLoginPassword((visible) => !visible)}
                >
                  {showLoginPassword ? 'Masquer' : 'Afficher'}
                </button>
              </span>
              {loginForm.formState.errors.password && (
                <span className="admin-auth-field__error" id="admin-login-password-error">
                  {loginForm.formState.errors.password.message}
                </span>
              )}
            </div>
            <button
              className="admin-auth-button"
              type="submit"
              disabled={checkingSession || loginForm.formState.isSubmitting}
            >
              {checkingSession
                ? 'Vérification…'
                : loginForm.formState.isSubmitting
                  ? 'Connexion…'
                  : 'Se connecter'}
            </button>
          </form>
          <button
            className="admin-auth-link"
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setRecoverySent(false);
              setView('recovery');
            }}
          >
            Mot de passe oublié ?
          </button>
        </div>
      )}

      {view === 'recovery' && (
        <div className="admin-auth-panel">
          <h1 className="admin-auth-title">Récupérer l’accès</h1>
          <p className="admin-auth-description">
            Indiquez l’adresse courriel associée à votre compte.
          </p>
          {recoverySent ? (
            <div className="admin-auth-result" role="status" aria-live="polite">
              <p>
                Si ce compte peut récupérer son accès, un message de récupération sera envoyé.
                Consultez votre boîte de réception et suivez le lien reçu.
              </p>
              <button
                className="admin-auth-link"
                type="button"
                onClick={() => {
                  setView('login');
                  setRecoverySent(false);
                }}
              >
                Retour à la connexion
              </button>
            </div>
          ) : (
            <>
              {errorMessage && (
                <p className="admin-auth-error" role="alert">
                  {errorMessage}
                </p>
              )}
              <form
                className="admin-auth-form"
                aria-busy={recoveryForm.formState.isSubmitting}
                onSubmit={recoveryForm.handleSubmit(submitRecovery)}
              >
                <label className="admin-auth-field" htmlFor="admin-recovery-email">
                  <span>Adresse courriel</span>
                  <input
                    {...recoveryForm.register('email')}
                    id="admin-recovery-email"
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    spellCheck={false}
                    aria-invalid={Boolean(recoveryForm.formState.errors.email)}
                    aria-describedby={
                      recoveryForm.formState.errors.email ? 'admin-recovery-email-error' : undefined
                    }
                  />
                  {recoveryForm.formState.errors.email && (
                    <span className="admin-auth-field__error" id="admin-recovery-email-error">
                      {recoveryForm.formState.errors.email.message}
                    </span>
                  )}
                </label>
                <button
                  className="admin-auth-button"
                  type="submit"
                  disabled={recoveryForm.formState.isSubmitting}
                >
                  {recoveryForm.formState.isSubmitting ? 'Envoi en cours…' : 'Envoyer le lien'}
                </button>
              </form>
            </>
          )}
          {!recoverySent && (
            <button
              className="admin-auth-link"
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setView('login');
              }}
            >
              Retour à la connexion
            </button>
          )}
        </div>
      )}

      {(view === 'invite' || view === 'password-reset') && (
        <div className="admin-auth-panel">
          <h1 className="admin-auth-title">
            {view === 'invite'
              ? 'Choisissez votre mot de passe'
              : 'Définissez un nouveau mot de passe'}
          </h1>
          <p className="admin-auth-description">
            {view === 'invite'
              ? 'Choisissez un mot de passe pour activer votre compte invité.'
              : 'Choisissez un nouveau mot de passe pour votre compte.'}
          </p>
          {errorMessage && (
            <p className="admin-auth-error" role="alert">
              {errorMessage}
            </p>
          )}
          <form
            className="admin-auth-form"
            aria-busy={passwordForm.formState.isSubmitting}
            onSubmit={passwordForm.handleSubmit(submitNewPassword)}
          >
            <div className="admin-auth-field">
              <label htmlFor="admin-new-password">Nouveau mot de passe</label>
              <span className="admin-auth-password">
                <input
                  {...passwordForm.register('password')}
                  id="admin-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  name="password"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(passwordForm.formState.errors.password)}
                  aria-describedby={
                    passwordForm.formState.errors.password
                      ? 'admin-new-password-error'
                      : 'admin-password-guidance'
                  }
                />
                <button
                  className="admin-auth-password__toggle"
                  type="button"
                  aria-label={
                    showNewPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                  }
                  aria-pressed={showNewPassword}
                  onClick={() => setShowNewPassword((visible) => !visible)}
                >
                  {showNewPassword ? 'Masquer' : 'Afficher'}
                </button>
              </span>
              {passwordForm.formState.errors.password ? (
                <span className="admin-auth-field__error" id="admin-new-password-error">
                  {passwordForm.formState.errors.password.message}
                </span>
              ) : (
                <span className="admin-auth-field__hint" id="admin-password-guidance">
                  Utilisez au moins 8 caractères.
                </span>
              )}
            </div>
            <label className="admin-auth-field" htmlFor="admin-password-confirmation">
              <span>Confirmez le mot de passe</span>
              <input
                {...passwordForm.register('confirmation')}
                id="admin-password-confirmation"
                type="password"
                name="confirmation"
                required
                autoComplete="new-password"
                aria-invalid={Boolean(passwordForm.formState.errors.confirmation)}
                aria-describedby={
                  passwordForm.formState.errors.confirmation
                    ? 'admin-password-confirmation-error'
                    : undefined
                }
              />
              {passwordForm.formState.errors.confirmation && (
                <span className="admin-auth-field__error" id="admin-password-confirmation-error">
                  {passwordForm.formState.errors.confirmation.message}
                </span>
              )}
            </label>
            <button
              className="admin-auth-button"
              type="submit"
              disabled={passwordForm.formState.isSubmitting}
            >
              {passwordForm.formState.isSubmitting
                ? 'Enregistrement…'
                : 'Enregistrer le mot de passe'}
            </button>
          </form>
          <button
            className="admin-auth-link"
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setView('login');
            }}
          >
            Retour à la connexion
          </button>
        </div>
      )}
    </AuthScreen>
  );
}
