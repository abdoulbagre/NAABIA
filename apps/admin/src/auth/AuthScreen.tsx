import type { PropsWithChildren } from 'react';
import { AdminShell } from '@naabia/ui/AppShell';
import { Wordmark } from '@naabia/ui/components';

export function AuthScreen({ children }: PropsWithChildren) {
  return (
    <AdminShell>
      <main className="admin-login" id="main-content" tabIndex={-1}>
        <aside className="admin-login__brand">
          <Wordmark href="/" appearance="light" />
          <p className="admin-login__statement">
            Un espace à part pour gérer les ressources de NAABIA.
          </p>
          <a className="admin-login__storefront" href="/">
            Retour au Storefront
          </a>
        </aside>
        <section className="admin-login__content">{children}</section>
      </main>
    </AdminShell>
  );
}
