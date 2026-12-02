import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const catalogResponse = {
  data: {
    categories: [{ slug: 'guides', name: 'Guides' }],
    products: [
      {
        source: 'chariow',
        productId: 'prd_abc123',
        slug: 'guide-pratique',
        title: 'Guide pratique',
        description: '<p>Une ressource <strong>utile</strong>.</p>',
        productType: 'ebook',
        category: { slug: 'guides', name: 'Guides' },
        cover: { src: 'https://cdn.example.test/guide.jpg', alt: 'Guide pratique' },
        price: { value: 12.5, formatted: '12,50 €', currency: 'EUR' },
      },
    ],
  },
};

describe('storefront shell', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(catalogResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState({}, '', '/');
  });

  it('renders the editorial entry and skip link', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Livres, guides et ressources numériques pour apprendre, créer et agir.',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Aller au contenu principal' })).toHaveAttribute(
      'href',
      '#main-content',
    );
  });

  it('reports an honest empty result after a catalogue search', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Guide pratique' });

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lecture' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(await screen.findByRole('heading', { name: 'Aucune ressource trouvée' })).toBeVisible();
    expect(screen.getByText('Aucune ressource ne correspond à « lecture ».')).toBeVisible();
  });

  it('renders Chariow product data without treating its description as HTML', async () => {
    window.history.replaceState({}, '', '/products/guide-pratique');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Guide pratique' })).toBeVisible();
    expect(screen.getByText('Une ressource utile.')).toBeVisible();
    expect(screen.getByText('12,50 €')).toBeVisible();
    expect(screen.getByText('ebook')).toBeVisible();
    expect(screen.queryByText('ratings')).not.toBeInTheDocument();
  });

  it('offers retry after a public catalogue request fails', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockRejectedValueOnce(new Error('network failure')).mockResolvedValueOnce(
      new Response(JSON.stringify(catalogResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Le catalogue est indisponible');
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Guide pratique' })).toBeVisible();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
