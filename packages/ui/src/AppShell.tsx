import type { PropsWithChildren } from 'react';

type ShellProps = PropsWithChildren;

function SkipLink() {
  return (
    <a className="skip-link" href="#main-content">
      Aller au contenu principal
    </a>
  );
}

export function StorefrontShell({ children }: ShellProps) {
  return (
    <div className="storefront-shell">
      <SkipLink />
      {children}
    </div>
  );
}

export function AdminShell({ children }: ShellProps) {
  return (
    <div className="admin-shell">
      <SkipLink />
      {children}
    </div>
  );
}
