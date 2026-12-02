import { useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon, Wordmark } from '@naabia/ui/components';

interface StorefrontHeaderProps {
  current?: 'catalogue' | 'about';
  onSearchFocus?: () => void;
}

function NavigationLinks({
  current,
  onNavigate,
}: {
  current?: StorefrontHeaderProps['current'];
  onNavigate: () => void;
}) {
  return (
    <>
      <a
        className={
          current === 'catalogue'
            ? 'storefront-nav__link storefront-nav__link--active'
            : 'storefront-nav__link'
        }
        href="/#catalogue"
        aria-current={current === 'catalogue' ? 'location' : undefined}
        onClick={onNavigate}
      >
        Explorer
      </a>
      <a
        className={
          current === 'about'
            ? 'storefront-nav__link storefront-nav__link--active'
            : 'storefront-nav__link'
        }
        href="/#about"
        aria-current={current === 'about' ? 'location' : undefined}
        onClick={onNavigate}
      >
        À propos
      </a>
    </>
  );
}

export function StorefrontHeader({ current, onSearchFocus }: StorefrontHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const mobileNavId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion() ?? false;

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleNavigationKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      closeMenu();
      menuButtonRef.current?.focus();
    }
  }

  const searchAction = onSearchFocus ? (
    <button
      className="storefront-header__search"
      type="button"
      onClick={onSearchFocus}
      aria-label="Aller à la recherche"
    >
      <Icon name="search" size={19} />
      <span>Rechercher</span>
    </button>
  ) : (
    <a className="storefront-header__search" href="/#catalogue-search" aria-label="Rechercher">
      <Icon name="search" size={19} />
      <span>Rechercher</span>
    </a>
  );

  return (
    <header className="storefront-header">
      <div className="storefront-header__inner">
        <Wordmark href="/" appearance="light" />
        <nav className="storefront-nav storefront-nav--desktop" aria-label="Navigation principale">
          <NavigationLinks current={current} onNavigate={closeMenu} />
        </nav>
        {searchAction}
        <button
          ref={menuButtonRef}
          className="storefront-header__menu"
          type="button"
          aria-expanded={menuOpen}
          aria-controls={mobileNavId}
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.nav
            className="storefront-nav storefront-nav--mobile"
            id={mobileNavId}
            aria-label="Navigation principale"
            onKeyDown={handleNavigationKeyDown}
            initial={reducedMotion ? false : { opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <NavigationLinks current={current} onNavigate={closeMenu} />
            {onSearchFocus ? (
              <button
                className="storefront-nav__search"
                type="button"
                onClick={() => {
                  closeMenu();
                  onSearchFocus();
                }}
              >
                Rechercher
                <Icon name="search" size={18} />
              </button>
            ) : (
              <a className="storefront-nav__search" href="/#catalogue-search" onClick={closeMenu}>
                Rechercher
                <Icon name="search" size={18} />
              </a>
            )}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export function StorefrontFooter() {
  return (
    <footer className="storefront-footer" id="about">
      <div className="storefront-footer__inner">
        <div className="storefront-footer__brand">
          <Wordmark href="#top" appearance="light" />
          <p>Le savoir se partage, les idées circulent.</p>
        </div>
        <nav className="storefront-footer__links" aria-label="Liens de pied de page">
          <a href="/#catalogue">Explorer le catalogue</a>
          <a href="#top">Retour en haut</a>
        </nav>
        <p className="storefront-footer__note">
          Les informations de contact et mentions légales seront publiées ici.
        </p>
      </div>
    </footer>
  );
}
