import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { StorefrontShell } from '@naabia/ui/AppShell';
import { Icon } from '@naabia/ui/components';
import { CatalogueControls, CatalogueResults } from './catalogue';
import { ProductNotFound, ProductPage } from './ProductPage';
import { StorefrontFooter, StorefrontHeader } from './StorefrontChrome';
import { fetchPublicCatalog, type StorefrontCatalog } from './catalogue-api';

function getProductSlug(pathname: string) {
  const match = /^\/products\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;

  try {
    return decodeURIComponent(match[1]);
  } catch (error) {
    if (error instanceof URIError) return match[1];
    throw error;
  }
}

export function App() {
  const [catalogue, setCatalogue] = useState<StorefrontCatalog>({
    categories: [],
    products: [],
  });
  const [catalogueStatus, setCatalogueStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [catalogueRequest, setCatalogueRequest] = useState(0);
  const [catalogueError, setCatalogueError] = useState('');
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sort, setSort] = useState('relevance');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const reducedMotion = useReducedMotion() ?? false;
  const productSlug = getProductSlug(window.location.pathname);
  const { products, categories } = catalogue;
  const product = productSlug
    ? products.find((candidate) => candidate.slug === productSlug)
    : undefined;

  useEffect(() => {
    const controller = new AbortController();

    fetchPublicCatalog(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setCatalogue(data);
        setCatalogueStatus('ready');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setCatalogueError('Réessayez dans quelques instants.');
        setCatalogueStatus('error');
      });

    return () => controller.abort();
  }, [catalogueRequest]);

  function retryCatalogue() {
    setCatalogueStatus('loading');
    setCatalogueError('');
    setCatalogueRequest((request) => request + 1);
  }

  const normalizedQuery = submittedQuery.trim().toLocaleLowerCase('fr-FR');
  let visibleProducts = products.filter((item) => {
    const matchesQuery =
      !normalizedQuery ||
      [item.title, item.creator, item.category, item.format, item.productType]
        .filter(Boolean)
        .some((value) => value?.toLocaleLowerCase('fr-FR').includes(normalizedQuery));
    const matchesCategory = !selectedCategory || item.categoryId === selectedCategory;
    return matchesQuery && matchesCategory;
  });

  if (sort === 'price-asc' || sort === 'price-desc') {
    const direction = sort === 'price-asc' ? 1 : -1;
    visibleProducts = [...visibleProducts].sort((left, right) => {
      if (!left.price) return 1;
      if (!right.price) return -1;
      return direction * (left.price.amount - right.price.amount);
    });
  } else if (sort === 'recent') {
    visibleProducts = [...visibleProducts].sort((left, right) => {
      if (!left.createdAt) return 1;
      if (!right.createdAt) return -1;
      return Date.parse(right.createdAt) - Date.parse(left.createdAt);
    });
  }

  if (productSlug) {
    return (
      <StorefrontShell>
        <div className="storefront-app">
          <StorefrontHeader />
          {catalogueStatus === 'ready' ? (
            product ? (
              <ProductPage product={product} />
            ) : (
              <ProductNotFound />
            )
          ) : (
            <main id="main-content" tabIndex={-1}>
              <CatalogueResults
                products={[]}
                status={catalogueStatus}
                query=""
                errorMessage={catalogueError}
                onRetry={retryCatalogue}
              />
            </main>
          )}
          <StorefrontFooter />
        </div>
      </StorefrontShell>
    );
  }

  function focusSearch() {
    searchInputRef.current?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
    searchInputRef.current?.focus();
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedQuery(query.trim());
    document.getElementById('catalogue-results')?.focus();
  }

  return (
    <StorefrontShell>
      <div className="storefront-app" id="top">
        <StorefrontHeader current="catalogue" onSearchFocus={focusSearch} />

        <main id="main-content" tabIndex={-1}>
          <motion.section
            className="front-door"
            aria-labelledby="front-door-title"
            initial={reducedMotion ? false : { opacity: 1, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="front-door__inner">
              <div className="front-door__copy">
                <h1 id="front-door-title">
                  Livres, guides et ressources numériques pour apprendre, créer et agir.
                </h1>
                <p>
                  Un index de ressources contemporaines, à parcourir par sujet, format ou créateur.
                </p>
              </div>
              <aside className="front-door__index" aria-label="Repères du catalogue">
                <span className="front-door__index-title">L’index</span>
                <span className="front-door__index-line" aria-hidden="true" />
                <p>Les ressources publiées sont affichées dans le catalogue.</p>
                <a href="#catalogue" className="front-door__index-link">
                  Explorer le catalogue
                  <Icon name="chevron-right" size={17} />
                </a>
              </aside>
              <form className="catalogue-search" role="search" onSubmit={submitSearch}>
                <label className="visually-hidden" htmlFor="catalogue-search">
                  Rechercher un livre, un guide ou une ressource
                </label>
                <Icon name="search" size={20} />
                <input
                  ref={searchInputRef}
                  id="catalogue-search"
                  name="q"
                  type="search"
                  autoComplete="off"
                  placeholder="Rechercher un livre, un guide, une ressource…"
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                />
                <button className="button button--primary" type="submit">
                  Rechercher
                </button>
              </form>
            </div>
          </motion.section>

          <section className="catalogue-section" id="catalogue" aria-labelledby="catalogue-title">
            <div className="catalogue-section__inner">
              <aside className="catalogue-index" aria-label="Index des catégories">
                <h2 className="catalogue-index__heading">Par sujet</h2>
                {categories.length > 0 ? (
                  <nav aria-label="Catégories">
                    <ul>
                      {categories.map((category) => (
                        <li key={category.id}>
                          <button
                            className={
                              category.id === selectedCategory
                                ? 'catalogue-index__link catalogue-index__link--active'
                                : 'catalogue-index__link'
                            }
                            type="button"
                            aria-pressed={category.id === selectedCategory}
                            onClick={() =>
                              setSelectedCategory((current) =>
                                current === category.id ? '' : category.id,
                              )
                            }
                          >
                            {category.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ) : (
                  <p className="catalogue-index__empty">
                    Les catégories seront affichées lorsqu’elles seront disponibles.
                  </p>
                )}
              </aside>

              <div className="catalogue-section__content">
                <div className="catalogue-section__heading">
                  <div>
                    <h2 id="catalogue-title">Explorer le catalogue</h2>
                    <p>Des ressources numériques, sans détour.</p>
                  </div>
                  {products.length > 0 && (
                    <CatalogueControls
                      categories={categories}
                      selectedCategory={selectedCategory}
                      sort={sort}
                      onCategoryChange={setSelectedCategory}
                      onSortChange={setSort}
                    />
                  )}
                </div>
                <div className="catalogue-results" id="catalogue-results" tabIndex={-1}>
                  <CatalogueResults
                    products={visibleProducts}
                    status={catalogueStatus}
                    query={submittedQuery}
                    errorMessage={catalogueError}
                    onRetry={retryCatalogue}
                  />
                </div>
              </div>
            </div>
          </section>
        </main>

        <StorefrontFooter />
      </div>
    </StorefrontShell>
  );
}
