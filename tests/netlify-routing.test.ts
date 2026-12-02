import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { config as authLoginConfig } from '../netlify/functions/auth-login.mts';
import { config as authRecoveryConfig } from '../netlify/functions/auth-recovery.mts';

const config = readFileSync(resolve(process.cwd(), 'netlify.toml'), 'utf8');
const redirects = [...config.matchAll(/\[\[redirects\]\]\s*([\s\S]*?)(?=\n\[\[|\n\[|$)/g)].map(
  (match) => match[1],
);

describe('Netlify route isolation', () => {
  it('maps logout and session routes before the generic API Function rule', () => {
    const apiIndex = redirects.findIndex((rule) => /from\s*=\s*"\/api\/\*"/.test(rule));
    const authRoutes = [
      ['/api/auth/logout', 'auth-logout'],
      ['/api/auth/session', 'auth-session'],
    ];

    for (const [route, functionName] of authRoutes) {
      const routeIndex = redirects.findIndex((rule) => rule.includes(`from = "${route}"`));
      expect(routeIndex).toBeGreaterThanOrEqual(0);
      expect(routeIndex).toBeLessThan(apiIndex);
      expect(redirects[routeIndex]).toContain(`to = "/.netlify/functions/${functionName}"`);
    }
  });

  it('serves login and recovery directly from their IP-limited Function paths', () => {
    expect(authLoginConfig.method).toBe('POST');
    expect(authLoginConfig.path).toBe('/api/auth/login');
    expect(authLoginConfig.rateLimit).toEqual({
      windowLimit: 10,
      windowSize: 60,
      aggregateBy: ['ip', 'domain'],
    });
    expect(authRecoveryConfig.method).toBe('POST');
    expect(authRecoveryConfig.path).toBe('/api/auth/recovery');
    expect(authRecoveryConfig.rateLimit).toEqual({
      windowLimit: 3,
      windowSize: 60,
      aggregateBy: ['ip', 'domain'],
    });
    expect(redirects.some((rule) => /from\s*=\s*"\/api\/auth\/(login|recovery)"/.test(rule))).toBe(
      false,
    );
  });

  it('routes API requests to Functions before either SPA fallback', () => {
    const apiIndex = redirects.findIndex((rule) => /from\s*=\s*"\/api\/\*"/.test(rule));
    const adminIndex = redirects.findIndex((rule) => /from\s*=\s*"\/admin\/\*"/.test(rule));
    const storefrontIndex = redirects.findIndex((rule) => /from\s*=\s*"\/\*"/.test(rule));

    expect(apiIndex).toBeGreaterThanOrEqual(0);
    expect(apiIndex).toBeLessThan(adminIndex);
    expect(apiIndex).toBeLessThan(storefrontIndex);
    expect(redirects[apiIndex]).toMatch(/to\s*=\s*"\/\.netlify\/functions\/:splat"/);
    expect(redirects[apiIndex]).toMatch(/force\s*=\s*true/);
  });

  it('keeps the admin fallback ahead of the non-forced storefront fallback', () => {
    const adminIndex = redirects.findIndex((rule) => /from\s*=\s*"\/admin\/\*"/.test(rule));
    const storefrontIndex = redirects.findIndex((rule) => /from\s*=\s*"\/\*"/.test(rule));

    expect(adminIndex).toBeGreaterThanOrEqual(0);
    expect(adminIndex).toBeLessThan(storefrontIndex);
    expect(redirects[adminIndex]).toMatch(/to\s*=\s*"\/admin\/index\.html"/);
    expect(redirects[storefrontIndex]).toMatch(/to\s*=\s*"\/index\.html"/);
    expect(redirects[adminIndex]).not.toMatch(/force\s*=\s*true/);
    expect(redirects[storefrontIndex]).not.toMatch(/force\s*=\s*true/);
  });

  it('canonicalizes /admin to the admin base path', () => {
    const adminRoot = redirects.find((rule) => /from\s*=\s*"\/admin"/.test(rule));

    expect(adminRoot).toMatch(/to\s*=\s*"\/admin\/"/);
    expect(adminRoot).toMatch(/status\s*=\s*301/);
  });
});
