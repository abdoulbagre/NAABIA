import { motion, useReducedMotion } from 'motion/react';
import { Icon } from '@naabia/ui/components';
import { ProductPrice, type CatalogueProduct } from './catalogue';

interface ProductPageProps {
  product: CatalogueProduct;
}

export function ProductPage({ product }: ProductPageProps) {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <motion.main
      className="product-page"
      id="main-content"
      tabIndex={-1}
      initial={reducedMotion ? false : { opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
    >
      <a className="product-page__back" href="/#catalogue">
        <Icon name="chevron-right" size={17} />
        Retour au catalogue
      </a>
      <article className="product-detail">
        {product.cover && (
          <div className="product-detail__cover">
            <img
              src={product.cover.src}
              alt={product.cover.alt}
              width={product.cover.width}
              height={product.cover.height}
              fetchPriority="high"
            />
          </div>
        )}
        <div className="product-detail__information">
          {product.category && <p className="product-detail__category">{product.category}</p>}
          <h1>{product.title}</h1>
          {product.creator && <p className="product-detail__creator">{product.creator}</p>}
          {product.description && (
            <p className="product-detail__description">{product.description}</p>
          )}
          <ProductPrice
            price={product.price}
            previousPrice={product.previousPrice}
            discountPercent={product.discountPercent}
          />
          {(product.format || product.productType || product.language) && (
            <dl className="product-detail__metadata">
              {product.productType && (
                <div>
                  <dt>Type</dt>
                  <dd>{product.productType}</dd>
                </div>
              )}
              {product.format && (
                <div>
                  <dt>Format</dt>
                  <dd>{product.format}</dd>
                </div>
              )}
              {product.language && (
                <div>
                  <dt>Langue</dt>
                  <dd>{product.language}</dd>
                </div>
              )}
            </dl>
          )}
          {product.purchase && (
            <a
              className="button button--primary product-detail__purchase"
              href={product.purchase.href}
              target={product.purchase.external ? '_blank' : undefined}
              rel={product.purchase.external ? 'noreferrer' : undefined}
            >
              {product.purchase.label}
              {product.purchase.external && <Icon name="arrow-up-right" size={17} />}
            </a>
          )}
          {product.purchase?.external && (
            <p className="product-detail__external-note">
              Le parcours d’achat s’ouvrira sur un autre site.
            </p>
          )}
          {product.trustNotes && product.trustNotes.length > 0 && (
            <ul className="product-detail__trust">
              {product.trustNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      </article>
    </motion.main>
  );
}

export function ProductNotFound() {
  return (
    <main className="product-not-found" id="main-content" tabIndex={-1}>
      <p className="product-not-found__code">Ressource introuvable</p>
      <h1>Cette page produit n’est pas disponible.</h1>
      <a className="button button--primary" href="/#catalogue">
        Retour au catalogue
      </a>
    </main>
  );
}
