import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  reporter: 'list',
  use: {
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'storefront',
      grep: /@storefront/,
      use: {
        baseURL: 'http://127.0.0.1:4173',
        browserName: 'chromium',
      },
    },
    {
      name: 'admin',
      grep: /@admin/,
      use: {
        baseURL: 'http://127.0.0.1:4174',
        browserName: 'chromium',
      },
    },
  ],
  webServer: [
    {
      command:
        'npm run dev --workspace @naabia/storefront -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command:
        'npm run dev --workspace @naabia/admin -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4174/admin/',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
