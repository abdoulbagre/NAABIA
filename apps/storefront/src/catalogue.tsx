import { useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { EmptyState, Icon } from '@naabia/ui/components';
import { formatPrice } from './formatPrice';

export interface ProductPriceValue {
  amount: number;
  currency: string;
  formatted?: string;
}

export interface CatalogueProduct {
  source?: 'internal' | 'chariow';
  productId?: string;
  slug: string;
  title: string;
  description?: string;
  createdAt?: string;
  creator?: string;
  category?: string;
  categoryId?: string;
  format?: string;
  productType?: string;
  language?: string;
  cover?: {
    src: string;
    alt: string;
    width?: number;
    height?: number;
  };
  price?: ProductPriceValue;
  previousPrice?: ProductPriceValue;
  discountPercent?: number;
  purchase?: {
    href: string;
    label: string;
    external?: boolean;
  };
  trustNotes?: string[];
}

export interface CatalogueCategory {
  id: string;
  name: string;
}

export type CatalogueStatus = 'loading' | 'error' | 'ready';

export function ProductPrice({
  price,
  previousPrice,
  discountPercent,
}: Pick<CatalogueProduct, 'price' | 'previousPrice' | 'discountPercent'>) {
  if (!price) return null;

  const canShowPreviousPrice =
    previousPrice &&
    previousPrice.currency === price.currency &&
    previousPrice.amount > price.amount;
  const canShowDiscount =
    canShowPreviousPrice &&
    discountPercent !== undefined &&
    discountPercent > 0 &&
    discountPercent < 100;

  return (
    <div className="product-price">
      {canShowPreviousPrice && (
        <span className="product-price__previous">
          <span className="visually-hidden">Prix précédent : </span>
          <s>{formatPrice(previousPrice)}</s>
        </span>
      )}
      <span className="product-price__current">{formatPrice(price)}</span>
      {canShowDiscount && <span className="product-price__discount">−{discountPercent} %</span>}
    </div>
  );
}

interface ProductCardProps {
  product: CatalogueProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <motion.article
      className="product-card"
      whileHover={reducedMotion ? undefined : { y: -3 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
    >
      <a className="product-card__link" href={`/products/${encodeURIComponent(product.slug)}`}>
        <div className="product-card__cover">
          {product.cover ? (
            <img
              src={product.cover.src}
              alt={product.cover.alt}
              width={product.cover.width}
              height={product.cover.height}
              loading="lazy"
            />
          ) : (
            <span className="product-card__cover-missing">Visuel non disponible</span>
          )}
        </div>
        {product.category && <p className="product-card__category">{product.category}</p>}
        <h3 className="product-card__title">{product.title}</h3>
        {product.creator && <p className="product-card__creator">{product.creator}</p>}
        {(product.format || product.productType) && (
          <p className="product-card__format">{product.format ?? product.productType}</p>
        )}
        <ProductPrice
          price={product.price}
          previousPrice={product.previousPrice}
          discountPercent={product.discountPercent}
        />
      </a>
    </motion.article>
  );
}

interface CatalogueControlsProps {
  categories: readonly CatalogueCategory[];
  selectedCategory: string;
  sort: string;
  onCategoryChange: (categoryId: string) => void;
  onSortChange: (sort: string) => void;
}

export function CatalogueControls({
  categories,
  selectedCategory,
  sort,
  onCategoryChange,
  onSortChange,
}: CatalogueControlsProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  const categoryId = useId();
  const sortId = useId();
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <div className="catalogue-controls">
      <button
        className="catalogue-controls__toggle"
        type="button"
        aria-expanded={filtersOpen}
        aria-controls={filtersId}
        onClick={() => setFiltersOpen((open) => !open)}
      >
        <Icon name="filter" size={18} />
        <span>{filtersOpen ? 'Masquer les filtres' : 'Filtrer les ressources'}</span>
      </button>
      <AnimatePresence initial={false}>
        {filtersOpen && (
          <motion.div
            className="catalogue-controls__panel"
            id={filtersId}
            initial={reducedMotion ? false : { opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {categories.length > 0 && (
              <label className="field" htmlFor={categoryId}>
                <span>Catégorie</span>
                <select
                  id={categoryId}
                  name="category"
                  value={selectedCategory}
                  onChange={(event) => onCategoryChange(event.currentTarget.value)}
                >
                  <option value="">Toutes les catégories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field" htmlFor={sortId}>
              <span>Trier par</span>
              <select
                id={sortId}
                name="sort"
                value={sort}
                onChange={(event) => onSortChange(event.currentTarget.value)}
              >
                <option value="relevance">Pertinence</option>
                <option value="recent">Plus récents</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
              </select>
            </label>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface CatalogueResultsProps {
  products: CatalogueProduct[];
  status: CatalogueStatus;
  query: string;
  errorMessage?: string;
  onRetry?: () => void;
}

export function CatalogueResults({
  products,
  status,
  query,
  errorMessage,
  onRetry,
}: CatalogueResultsProps) {
  if (status === 'loading') {
    return (
      <p className="catalogue-status" role="status">
        Chargement du catalogue…
      </p>
    );
  }

  if (status === 'error') {
    return (
      <div className="catalogue-error" role="alert">
        <h3>Le catalogue est indisponible</h3>
        <p>{errorMessage ?? 'Réessayez dans quelques instants.'}</p>
        {onRetry && (
          <button className="text-action" type="button" onClick={onRetry}>
            Réessayer
          </button>
        )}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div role="status" aria-live="polite">
        <EmptyState
          className="catalogue-empty"
          title={query ? 'Aucune ressource trouvée' : 'Le catalogue se prépare'}
          description={
            query
              ? `Aucune ressource ne correspond à « ${query} ».`
              : 'Aucune ressource publiée n’est disponible pour le moment.'
          }
        />
      </div>
    );
  }

  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product.productId ?? product.slug} product={product} />
      ))}
    </div>
  );
}
