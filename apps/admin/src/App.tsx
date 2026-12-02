import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AdminShell } from '@naabia/ui/AppShell';
import { Icon, Wordmark } from '@naabia/ui/components';
import {
  AnalyticsChart,
  AdminDataStateView,
  MetricCollection,
  ProductTable,
  type ChartPoint,
  type MetricValue,
  type ProductRow,
} from './admin-components';
import { AuthScreen } from './auth/AuthScreen';
import { LoginPage } from './auth/LoginPage';
import { AuthApiError, clearLocalIdentityCookies, requestAuthApi } from './auth/client';

const sections = [
  { id: 'overview', label: 'Vue d’ensemble' },
  { id: 'catalogue', label: 'Produits' },
  { id: 'categories', label: 'Catégories' },
  { id: 'analytics', label: 'Statistiques' },
  { id: 'settings', label: 'Paramètres' },
] as const;

const metrics: MetricValue[] = [];
const productRows: ProductRow[] = [];
const analyticsPoints: ChartPoint[] = [];

interface AdminWorkspaceProps {
  onLogout: () => void;
}

function AdminWorkspace({ onLogout }: AdminWorkspaceProps) {
  const [activeSection, setActiveSection] = useState(
    () => window.location.hash.slice(1) || 'overview',
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion() ?? false;

  useEffect(() => {
    function updateActiveSection() {
      const sectionId = window.location.hash.slice(1);
      setActiveSection(
        sections.some((section) => section.id === sectionId) ? sectionId : 'overview',
      );
    }

    window.addEventListener('hashchange', updateActiveSection);
    return () => window.removeEventListener('hashchange', updateActiveSection);
  }, []);

  function closeMobileNavigation() {
    setMobileNavOpen(false);
  }

  function handleTopbarKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && mobileNavOpen) {
      event.preventDefault();
      closeMobileNavigation();
      menuButtonRef.current?.focus({ preventScroll: true });
    }
  }

  function navigationLinks() {
    return sections.map((section) => (
      <a
        className={
          activeSection === section.id
            ? 'admin-nav__link admin-nav__link--active'
            : 'admin-nav__link'
        }
        href={`#${section.id}`}
        aria-current={activeSection === section.id ? 'location' : undefined}
        key={section.id}
        onClick={closeMobileNavigation}
      >
        <span className="admin-nav__marker" aria-hidden="true" />
        {section.label}
      </a>
    ));
  }

  return (
    <AdminShell>
      <div className="admin-app">
        <aside className="admin-sidebar">
          <Wordmark href="/" appearance="light" />
          <p className="admin-sidebar__caption">Administration</p>
          <nav className="admin-nav" aria-label="Navigation d’administration">
            {navigationLinks()}
          </nav>
          <a className="admin-sidebar__storefront" href="/">
            Voir le Storefront
            <Icon name="arrow-up-right" size={17} />
          </a>
        </aside>

        <div className="admin-workspace">
          <header className="admin-topbar" onKeyDown={handleTopbarKeyDown}>
            <button
              ref={menuButtonRef}
              className="admin-topbar__menu"
              type="button"
              aria-expanded={mobileNavOpen}
              aria-controls={mobileNavId}
              aria-label={mobileNavOpen ? 'Fermer la navigation' : 'Ouvrir la navigation'}
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              <Icon name={mobileNavOpen ? 'close' : 'menu'} />
            </button>
            <p className="admin-breadcrumb">
              <span>Administration</span>
              <Icon name="chevron-right" size={15} />
              <strong>{sections.find((section) => section.id === activeSection)?.label}</strong>
            </p>
            <button className="admin-topbar__logout" type="button" onClick={onLogout}>
              Déconnexion
            </button>
            <a className="admin-topbar__storefront" href="/">
              <span>Voir le Storefront</span>
              <Icon name="arrow-up-right" size={16} />
            </a>
            <AnimatePresence initial={false}>
              {mobileNavOpen && (
                <motion.nav
                  className="admin-mobile-nav"
                  id={mobileNavId}
                  aria-label="Navigation d’administration"
                  initial={reducedMotion ? false : { opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -5 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {navigationLinks()}
                </motion.nav>
              )}
            </AnimatePresence>
          </header>

          <motion.main
            className="admin-main"
            id="main-content"
            tabIndex={-1}
            aria-labelledby="admin-title"
            initial={reducedMotion ? false : { opacity: 1, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="admin-main__inner">
              <div className="admin-page-heading">
                <div>
                  <h1 id="admin-title">Vue d’ensemble</h1>
                  <p>Les outils de gestion NAABIA, dans un espace encore en préparation.</p>
                </div>
              </div>

              <section className="admin-section" id="overview" aria-labelledby="overview-title">
                <div className="admin-section__heading">
                  <div>
                    <h2 id="overview-title">Activité</h2>
                    <p>Indicateurs disponibles lorsque des données réelles seront connectées.</p>
                  </div>
                </div>
                <MetricCollection metrics={metrics} />
              </section>

              <section className="admin-section" id="catalogue" aria-labelledby="catalogue-title">
                <div className="admin-section__heading">
                  <div>
                    <h2 id="catalogue-title">Produits</h2>
                    <p>Le catalogue est vide pour le moment.</p>
                  </div>
                </div>
                <ProductTable rows={productRows} />
              </section>

              <section className="admin-section" id="categories" aria-labelledby="categories-title">
                <div className="admin-section__heading">
                  <div>
                    <h2 id="categories-title">Catégories</h2>
                    <p>Les catégories apparaîtront ici lorsqu’elles seront disponibles.</p>
                  </div>
                </div>
                <AdminDataStateView
                  state={{ status: 'empty' }}
                  title="Aucune catégorie disponible"
                  description="Aucune catégorie n’est configurée dans cet espace."
                />
              </section>

              <section className="admin-section" id="analytics" aria-labelledby="analytics-title">
                <div className="admin-section__heading">
                  <div>
                    <h2 id="analytics-title">Statistiques</h2>
                    <p>Les graphiques n’affichent que des données effectivement reçues.</p>
                  </div>
                </div>
                <AnalyticsChart
                  points={analyticsPoints}
                  title="Activité du catalogue"
                  description="Aucune donnée d’activité n’est disponible."
                />
              </section>

              <section className="admin-section" id="settings" aria-labelledby="settings-title">
                <div className="admin-section__heading">
                  <div>
                    <h2 id="settings-title">Paramètres</h2>
                    <p>La sauvegarde des paramètres n’est pas encore connectée.</p>
                  </div>
                </div>
                <form
                  className="admin-settings"
                  aria-describedby="settings-note"
                  onSubmit={(event) => event.preventDefault()}
                >
                  <label className="admin-field" htmlFor="site-name">
                    <span>Nom du site</span>
                    <input id="site-name" name="site-name" value="NAABIA" readOnly />
                  </label>
                  <p className="admin-settings__note" id="settings-note">
                    Ce champ est en lecture seule tant que la configuration n’est pas connectée.
                  </p>
                  <button className="button button--primary" type="button" disabled>
                    Enregistrer
                  </button>
                </form>
              </section>
            </div>
          </motion.main>
        </div>
      </div>
    </AdminShell>
  );
}

type AdminSessionStatus = 'loading' | 'anonymous' | 'authorized' | 'forbidden' | 'unavailable';

type AdminSession =
  | { status: 'loading' }
  | { status: 'anonymous'; expired: boolean }
  | {
      status: 'authorized';
      user: { id: string; email: string | null };
      roles: string[];
    }
  | { status: 'forbidden' }
  | { status: 'unavailable'; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAdminSessionData(
  value: unknown,
): value is { user: { id: string; email: string | null }; roles: string[] } {
  if (!isRecord(value) || !isRecord(value.user)) return false;
  return (
    typeof value.user.id === 'string' &&
    (typeof value.user.email === 'string' || value.user.email === null) &&
    Array.isArray(value.roles) &&
    value.roles.every((role) => typeof role === 'string')
  );
}

function isAdminLoginPath(pathname: string): boolean {
  return pathname === '/admin/login' || pathname === '/admin/login/';
}

function isLogoutResultData(value: unknown): value is {
  localSignedOut: true;
  identityRevocation: 'confirmed' | 'not_attempted' | 'not_confirmed';
} {
  if (!isRecord(value)) return false;
  return (
    value.localSignedOut === true &&
    (value.identityRevocation === 'confirmed' ||
      value.identityRevocation === 'not_attempted' ||
      value.identityRevocation === 'not_confirmed')
  );
}

interface AccessDeniedScreenProps {
  onLogout: () => void;
}

function AccessDeniedScreen({ onLogout }: AccessDeniedScreenProps) {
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

export function App() {
  const [session, setSession] = useState<AdminSession>(() =>
    isAdminLoginPath(window.location.pathname) && window.location.hash.length > 1
      ? { status: 'anonymous', expired: false }
      : { status: 'loading' },
  );
  const isLoginPath = isAdminLoginPath(window.location.pathname);
  const [logoutPending, setLogoutPending] = useState(false);
  const sessionStatusRef = useRef<AdminSessionStatus>(session.status);
  const sessionRequestRef = useRef<Promise<AdminSessionStatus> | null>(null);

  const updateSession = useCallback((next: AdminSession) => {
    sessionStatusRef.current = next.status;
    setSession(next);
  }, []);

  const loadSession = useCallback((): Promise<AdminSessionStatus> => {
    if (sessionRequestRef.current) return sessionRequestRef.current;

    const request = (async (): Promise<AdminSessionStatus> => {
      const previousStatus = sessionStatusRef.current;
      try {
        const data = await requestAuthApi('/api/auth/session');
        if (!isAdminSessionData(data)) {
          updateSession({
            status: 'unavailable',
            message: 'Le service d’authentification a renvoyé une réponse invalide.',
          });
          return 'unavailable';
        }

        updateSession({ status: 'authorized', ...data });
        return 'authorized';
      } catch (error) {
        if (error instanceof AuthApiError && error.status === 401) {
          const expired = previousStatus === 'authorized';
          if (!isAdminLoginPath(window.location.pathname)) {
            const reason = expired ? 'expired' : 'required';
            window.history.replaceState(null, '', `/admin/login?reason=${reason}`);
          }
          updateSession({ status: 'anonymous', expired });
          return 'anonymous';
        }
        if (error instanceof AuthApiError && error.status === 403) {
          updateSession({ status: 'forbidden' });
          return 'forbidden';
        }

        updateSession({
          status: 'unavailable',
          message:
            error instanceof AuthApiError
              ? error.message
              : 'Connexion au service impossible. Vérifiez votre connexion, puis réessayez.',
        });
        return 'unavailable';
      }
    })().finally(() => {
      sessionRequestRef.current = null;
    });

    sessionRequestRef.current = request;
    return request;
  }, [updateSession]);

  useEffect(() => {
    if (isLoginPath && window.location.hash.length > 1) return;
    void loadSession();
  }, [isLoginPath, loadSession]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && sessionStatusRef.current === 'authorized') {
        void loadSession();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadSession]);

  useEffect(() => {
    document.title = isLoginPath ? 'NAABIA — Connexion Admin' : 'NAABIA — Administration';
  }, [isLoginPath]);

  useEffect(() => {
    if (isLoginPath && session.status === 'authorized') {
      window.location.replace('/admin/');
    }
  }, [isLoginPath, session.status]);

  const checkAuthenticatedSession = useCallback(async () => {
    const result = await loadSession();
    return result === 'authorized'
      ? 'authorized'
      : result === 'forbidden'
        ? 'forbidden'
        : 'unavailable';
  }, [loadSession]);

  async function signOut() {
    setLogoutPending(true);
    updateSession({ status: 'anonymous', expired: false });
    try {
      const result = await requestAuthApi('/api/auth/logout', { method: 'POST' });
      if (!isLogoutResultData(result)) {
        throw new AuthApiError(
          200,
          'invalid_response',
          'Le service d’authentification a renvoyé une réponse invalide.',
        );
      }

      const reason =
        result.identityRevocation === 'confirmed' ? 'signed-out' : 'revocation-unconfirmed';
      window.location.assign(`/admin/login?reason=${reason}`);
    } catch (error) {
      clearLocalIdentityCookies();
      const result = error instanceof AuthApiError ? error.data : undefined;
      const reason =
        isLogoutResultData(result) && result.identityRevocation === 'not_confirmed'
          ? 'revocation-unconfirmed'
          : 'logout-unconfirmed';
      window.location.assign(`/admin/login?reason=${reason}`);
    } finally {
      setLogoutPending(false);
    }
  }

  if (logoutPending) {
    return (
      <AuthScreen>
        <p className="admin-auth-status" role="status" aria-live="polite">
          Fermeture de votre session…
        </p>
      </AuthScreen>
    );
  }

  if (isLoginPath) {
    if (session.status === 'forbidden') {
      return <AccessDeniedScreen onLogout={signOut} />;
    }
    return (
      <LoginPage
        checkingSession={session.status === 'loading'}
        onAuthenticated={checkAuthenticatedSession}
        onLogout={signOut}
      />
    );
  }

  if (session.status === 'forbidden') {
    return <AccessDeniedScreen onLogout={signOut} />;
  }
  if (session.status === 'unavailable') {
    return (
      <AuthScreen>
        <h1 className="admin-auth-title">L’administration est momentanément indisponible</h1>
        <p className="admin-auth-description">{session.message}</p>
        <button className="admin-auth-button" type="button" onClick={() => void loadSession()}>
          Réessayer
        </button>
        <a className="admin-auth-link" href="/admin/login">
          Aller à la connexion
        </a>
      </AuthScreen>
    );
  }
  if (session.status !== 'authorized') {
    return (
      <AuthScreen>
        <p className="admin-auth-status" role="status" aria-live="polite">
          Vérification de votre session…
        </p>
      </AuthScreen>
    );
  }

  return <AdminWorkspace onLogout={signOut} />;
}
