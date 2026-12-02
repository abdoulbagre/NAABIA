import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function mockAuthorizedAdmin(page: Page) {
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          user: { id: 'preview-user', email: 'editor@naabia.test' },
          roles: ['editor'],
        },
      }),
    }),
  );
}

async function mockAnonymousAdmin(page: Page) {
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'unauthenticated', message: 'Une authentification est requise.' },
      }),
    }),
  );
}

async function mockPublicCatalog(page: Page, products: unknown[] = [], categories: unknown[] = []) {
  await page.route('https://cdn.example.test/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#e8e8e2"/></svg>',
    }),
  );
  await page.route('**/api/public-catalog', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: { categories, products } }),
    }),
  );
}

async function mockAdminSessionUntilLogout(page: Page): Promise<() => void> {
  let locallySignedOut = false;
  await page.route('**/api/auth/session', (route) =>
    route.fulfill(
      locallySignedOut
        ? {
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({
              error: { code: 'unauthenticated', message: 'Une authentification est requise.' },
            }),
          }
        : {
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              data: {
                user: { id: 'preview-user', email: 'editor@naabia.test' },
                roles: ['editor'],
              },
            }),
          },
    ),
  );
  return () => {
    locallySignedOut = true;
  };
}

test('storefront renders its catalogue entry and loads app assets @storefront', async ({
  page,
}) => {
  await mockPublicCatalog(page);
  const assetResponses: number[] = [];
  page.on('response', (response) => {
    if (['script', 'stylesheet'].includes(response.request().resourceType())) {
      assetResponses.push(response.status());
    }
  });

  const response = await page.goto('/');

  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole('heading', {
      name: 'Livres, guides et ressources numériques pour apprendre, créer et agir.',
    }),
  ).toBeVisible();
  await expect.poll(() => assetResponses.length).toBeGreaterThan(0);
  expect(assetResponses.every((status) => status < 400)).toBe(true);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu principal' })).toBeFocused();
  await page.keyboard.press('Enter');
  const main = page.locator('#main-content');
  await expect(main).toBeFocused();
  await expect.poll(() => main.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
});

test('storefront search and product route render honest states @storefront', async ({ page }) => {
  await mockPublicCatalog(page);
  await page.goto('/');
  await page
    .getByRole('searchbox', { name: 'Rechercher un livre, un guide ou une ressource' })
    .fill('lecture');
  await page.getByRole('button', { name: 'Rechercher' }).click();
  await expect(page.getByRole('heading', { name: 'Aucune ressource trouvée' })).toBeVisible();

  await page.goto('/products/not-yet-available');
  await expect(
    page.getByRole('heading', { name: 'Cette page produit n’est pas disponible.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'NAABIA, accueil' }),
  ).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu principal' })).toBeFocused();
  await page.keyboard.press('Enter');
  const main = page.locator('#main-content');
  await expect(main).toBeFocused();
  await expect.poll(() => main.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
});

test('storefront renders public Chariow product data @storefront', async ({ page }) => {
  await mockPublicCatalog(
    page,
    [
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
    [{ slug: 'guides', name: 'Guides' }],
  );

  await page.goto('/products/guide-pratique');

  await expect(page.getByRole('heading', { name: 'Guide pratique' })).toBeVisible();
  await expect(page.getByText('Une ressource utile.')).toBeVisible();
  await expect(page.getByText('12,50 €')).toBeVisible();
  await expect(page.getByText('ebook')).toBeVisible();
});

test('admin root and nested paths render the admin shell @admin', async ({ page }) => {
  await mockAuthorizedAdmin(page);
  const assetResponses: number[] = [];
  page.on('response', (response) => {
    if (['script', 'stylesheet'].includes(response.request().resourceType())) {
      assetResponses.push(response.status());
    }
  });

  for (const path of ['/admin/', '/admin/catalog/example']) {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toBeVisible();
  }

  await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible();
  await expect(page.getByRole('note')).toHaveCount(0);
  await expect.poll(() => assetResponses.length).toBeGreaterThan(0);
  expect(assetResponses.every((status) => status < 400)).toBe(true);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Aller au contenu principal' })).toBeFocused();
  await page.keyboard.press('Enter');
  const main = page.locator('#main-content');
  await expect(main).toBeFocused();
  await expect.poll(() => main.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
});

test('admin logout closes the workspace immediately and reports confirmed revocation @admin', async ({
  page,
}) => {
  const markLocallySignedOut = await mockAdminSessionUntilLogout(page);
  let releaseLogout!: () => void;
  const logoutGate = new Promise<void>((resolve) => {
    releaseLogout = resolve;
  });
  await page.route('**/api/auth/logout', async (route) => {
    await logoutGate;
    markLocallySignedOut();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: { localSignedOut: true, identityRevocation: 'confirmed' },
      }),
    });
  });

  await page.goto('/admin/');
  await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toBeVisible();
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(page.getByRole('status')).toHaveText('Fermeture de votre session…');
  await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toHaveCount(0);

  releaseLogout();
  await expect(
    page.getByRole('heading', { name: 'Connectez-vous à l’administration' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText(
    'Netlify Identity a confirmé la révocation de votre session',
  );
});

test('admin logout reports provider revocation failure without restoring private UI @admin', async ({
  page,
}) => {
  const markLocallySignedOut = await mockAdminSessionUntilLogout(page);
  await page.route('**/api/auth/logout', async (route) => {
    markLocallySignedOut();
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'service_unavailable',
          message: 'La révocation n’a pas été confirmée.',
        },
        data: { localSignedOut: true, identityRevocation: 'not_confirmed' },
      }),
    });
  });

  await page.goto('/admin/');
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(
    page.getByRole('heading', { name: 'Connectez-vous à l’administration' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText(
    'la révocation auprès de Netlify Identity n’a pas été confirmée',
  );
  await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toHaveCount(0);
});

test('admin logout without a token is local only and does not claim revocation @admin', async ({
  page,
}) => {
  const markLocallySignedOut = await mockAdminSessionUntilLogout(page);
  await page.route('**/api/auth/logout', async (route) => {
    markLocallySignedOut();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: { localSignedOut: true, identityRevocation: 'not_attempted' },
      }),
    });
  });

  await page.goto('/admin/');
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(
    page.getByRole('heading', { name: 'Connectez-vous à l’administration' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText(
    'la révocation auprès de Netlify Identity n’a pas été confirmée',
  );
});

test('admin logout reports network failure and remains locally signed out @admin', async ({
  page,
}) => {
  const markLocallySignedOut = await mockAdminSessionUntilLogout(page);
  await page.route('**/api/auth/logout', async (route) => {
    markLocallySignedOut();
    await route.abort();
  });

  await page.goto('/admin/');
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await expect(
    page.getByRole('heading', { name: 'Connectez-vous à l’administration' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText(
    'le serveur n’a pas confirmé le résultat de la révocation',
  );
  await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toHaveCount(0);
});

test('anonymous Admin visitors see the login screen across breakpoints @admin', async ({
  page,
}) => {
  await mockAnonymousAdmin(page);

  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto('/admin/');

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: 'Connectez-vous à l’administration' }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Adresse courriel' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toHaveCount(0);

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(dimensions.scrollWidth, `Admin login overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.clientWidth,
    );
  }

  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Aller au contenu principal' });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

test('login and recovery show a generic message for native rate-limit responses @admin', async ({
  page,
}) => {
  await mockAnonymousAdmin(page);
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 429,
      contentType: 'text/plain',
      body: 'Too Many Requests',
    }),
  );
  await page.route('**/api/auth/recovery', (route) =>
    route.fulfill({
      status: 429,
      contentType: 'text/plain',
      body: 'Too Many Requests',
    }),
  );

  await page.goto('/admin/login');
  await page.getByRole('textbox', { name: 'Adresse courriel' }).fill('admin@naabia.test');
  await page.getByRole('textbox', { name: 'Mot de passe' }).fill('incorrect-password');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toHaveText('Trop de requêtes. Réessayez plus tard.');

  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
  await page.getByRole('textbox', { name: 'Adresse courriel' }).fill('unknown@naabia.test');
  await page.getByRole('button', { name: 'Envoyer le lien' }).click();
  await expect(page.getByRole('alert')).toHaveText('Trop de requêtes. Réessayez plus tard.');
});

test('storefront reflows without horizontal overflow @storefront', async ({ page }) => {
  await mockPublicCatalog(page);
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(dimensions.scrollWidth, `storefront overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.clientWidth,
    );
    await expect(page.getByRole('heading', { name: 'Explorer le catalogue' })).toBeVisible();
  }
});

test('admin navigation and layout work on mobile and across breakpoints @admin', async ({
  page,
}) => {
  await mockAuthorizedAdmin(page);
  await page.goto('/admin/');
  await expect(page.getByRole('heading', { name: 'Vue d’ensemble' })).toBeVisible();

  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(dimensions.scrollWidth, `admin overflow at ${width}px`).toBeLessThanOrEqual(
      dimensions.clientWidth,
    );
  }

  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
    });
    const menuButton = page.locator('.admin-topbar__menu');

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await page.evaluate(() => window.scrollTo(0, 180));
    const scrollBeforeEscapeOnButton = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Escape');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeEscapeOnButton);

    await menuButton.click();
    const mobileNavigation = page
      .getByRole('navigation', { name: 'Navigation d’administration' })
      .last();
    await mobileNavigation.getByRole('link', { name: 'Produits' }).focus();
    await page.evaluate(() => window.scrollTo(0, 180));
    const scrollBeforeEscapeInMenu = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Escape');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeEscapeInMenu);
  }

  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const sidebar = page.locator('.admin-sidebar');
    const desktopNavigation = page
      .getByRole('navigation', { name: 'Navigation d’administration' })
      .first();

    await desktopNavigation.getByRole('link', { name: 'Statistiques' }).click();
    await expect
      .poll(() =>
        sidebar.evaluate((element) => Math.abs(Math.round(element.getBoundingClientRect().top))),
      )
      .toBe(0);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect
      .poll(() =>
        sidebar.evaluate((element) => Math.abs(Math.round(element.getBoundingClientRect().top))),
      )
      .toBe(0);
    await expect
      .poll(() => sidebar.evaluate((element) => Math.round(element.getBoundingClientRect().height)))
      .toBe(900);
    await expect(sidebar.getByRole('link', { name: 'Statistiques' })).toBeVisible();
  }
});
