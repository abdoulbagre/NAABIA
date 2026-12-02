import { useId } from 'react';
import { EmptyState } from '@naabia/ui/components';

export interface MetricValue {
  label: string;
  value: string;
  detail?: string;
}

export type AdminDataState =
  | { status: 'loading' }
  | { status: 'error'; message: string; onRetry?: () => void }
  | { status: 'empty' };

export function AdminDataStateView({
  state,
  title,
  description,
}: {
  state: AdminDataState;
  title: string;
  description: string;
}) {
  if (state.status === 'loading') {
    return (
      <p className="admin-data-loading" role="status">
        Chargement des données…
      </p>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="admin-data-error" role="alert">
        <h3>{title}</h3>
        <p>{state.message}</p>
        {state.onRetry && (
          <button className="admin-data-error__retry" type="button" onClick={state.onRetry}>
            Réessayer
          </button>
        )}
      </div>
    );
  }

  return <EmptyState title={title} description={description} />;
}

export function MetricCollection({ metrics }: { metrics: MetricValue[] }) {
  if (metrics.length === 0) {
    return (
      <AdminDataStateView
        state={{ status: 'empty' }}
        title="Aucune statistique disponible"
        description="Les indicateurs apparaîtront lorsque des données réelles seront connectées."
      />
    );
  }

  return (
    <dl className="metric-grid">
      {metrics.map((metric) => (
        <div className="metric-item" key={metric.label}>
          <dt>{metric.label}</dt>
          <dd>{metric.value}</dd>
          {metric.detail && <p>{metric.detail}</p>}
        </div>
      ))}
    </dl>
  );
}

export interface ProductRow {
  id: string;
  title: string;
  category?: string;
  status?: string;
  priceLabel?: string;
}

export function ProductTable({ rows }: { rows: ProductRow[] }) {
  return (
    <div
      className="admin-table-scroll"
      role="region"
      aria-label="Catalogue des produits"
      tabIndex={0}
    >
      <table className="admin-table">
        <caption className="visually-hidden">Catalogue des produits</caption>
        <thead>
          <tr>
            <th scope="col">Produit</th>
            <th scope="col">Catégorie</th>
            <th scope="col">Statut</th>
            <th scope="col">Prix</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="admin-table__empty" colSpan={4}>
                Aucun produit à afficher.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.title}</th>
                <td>{row.category ?? '—'}</td>
                <td>{row.status ?? '—'}</td>
                <td>{row.priceLabel ?? '—'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface ChartPoint {
  label: string;
  value: number;
}

export function AnalyticsChart({
  points,
  title,
  description,
}: {
  points: ChartPoint[];
  title: string;
  description: string;
}) {
  const titleId = useId();
  const descriptionId = useId();

  if (points.length === 0) {
    return (
      <AdminDataStateView
        state={{ status: 'empty' }}
        title="Aucune donnée à représenter"
        description="Les graphiques resteront vides jusqu’à la réception de données réelles."
      />
    );
  }

  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    min = Math.min(min, point.value);
    max = Math.max(max, point.value);
  }
  const range = max - min || 1;
  const coordinates = points.map((point, index) => ({
    x: points.length === 1 ? 300 : (index / (points.length - 1)) * 560 + 20,
    y: 170 - ((point.value - min) / range) * 140,
  }));
  const line = coordinates
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');

  return (
    <figure className="analytics-chart">
      <svg
        className="analytics-chart__visual"
        viewBox="0 0 600 200"
        role="img"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <title id={titleId}>{title}</title>
        <desc id={descriptionId}>{description}</desc>
        <path className="analytics-chart__axis" d="M20 170H580" />
        <path className="analytics-chart__line" d={line} />
        {coordinates.map((point, index) => (
          <circle
            className="analytics-chart__point"
            key={`${points[index].label}-${index}`}
            cx={point.x}
            cy={point.y}
            r="4"
          />
        ))}
      </svg>
      <figcaption>{description}</figcaption>
      <table className="analytics-chart__data">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Période</th>
            <th scope="col">Valeur</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point, index) => (
            <tr key={`${point.label}-${index}`}>
              <th scope="row">{point.label}</th>
              <td>{new Intl.NumberFormat('fr-FR').format(point.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
