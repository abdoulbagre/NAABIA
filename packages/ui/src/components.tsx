import type { PropsWithChildren, ReactNode } from 'react';

export type IconName = 'search' | 'menu' | 'close' | 'chevron-right' | 'filter' | 'arrow-up-right';

const iconPaths: Record<IconName, ReactNode> = {
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.4 15.4 4.1 4.1" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </>
  ),
  'chevron-right': <path d="m9 5 7 7-7 7" />,
  filter: (
    <>
      <path d="M4 6h16" />
      <path d="M7 12h10" />
      <path d="M10 18h4" />
    </>
  ),
  'arrow-up-right': (
    <>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </>
  ),
};

interface IconProps {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 20 }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}

interface WordmarkProps {
  href: string;
  appearance: 'light' | 'dark';
}

export function Wordmark({ href, appearance }: WordmarkProps) {
  return (
    <a
      className={`naabia-wordmark naabia-wordmark--${appearance}`}
      href={href}
      aria-label="NAABIA, accueil"
      translate="no"
    >
      <span>NAABIA</span>
      <span className="naabia-wordmark__register" aria-hidden="true" />
    </a>
  );
}

interface EmptyStateProps extends PropsWithChildren {
  title: string;
  description: string;
  className?: string;
}

export function EmptyState({ title, description, children, className = '' }: EmptyStateProps) {
  return (
    <div className={`empty-state ${className}`.trim()}>
      <span className="empty-state__mark" aria-hidden="true" />
      <div className="empty-state__copy">
        <h3 className="empty-state__title">{title}</h3>
        <p className="empty-state__description">{description}</p>
        {children}
      </div>
    </div>
  );
}
