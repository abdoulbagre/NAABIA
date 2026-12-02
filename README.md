# NAABIA

NAABIA is an npm-workspaces monorepo for a public storefront and a separate admin
application. Both are Vite/React/TypeScript applications and are published by one
Netlify site.

## Local development

- `npm run dev:storefront` starts the public app.
- `npm run dev:admin` starts the admin app independently.
- `npm run build` builds the storefront first and then the admin into the same
  `dist/` tree.
- `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:e2e` run
  local quality checks.

The Admin app uses Netlify Identity for authentication. In the current local
configuration, Netlify Dev serves the Storefront plus Functions, not the
separate Admin SPA. It can verify Function routing and anonymous/CSRF responses,
but it does not emulate Identity. `npm run test:e2e` starts the two Vite apps
separately and mocks the session endpoint to test the UI guard and responsive
layout; it does not prove real authentication. Complete end-to-end auth
verification on a Deploy Preview.

The shared UI package provides the initial application shells and a provisional
set of semantic color and typography tokens. These foundations do not establish
NAABIA's final brand or storefront design.

## Routes and deployment

The Netlify site serves the storefront at `/`, the admin app under `/admin/`,
and functions under `/api/*`. The API rewrite precedes both SPA fallbacks;
the storefront fallback is last and is not forced over existing assets.

No site is linked from this repository. Do not deploy or enable a remote
database without explicit authorization.

## Admin authentication

The Admin uses the official `@netlify/identity` package. There is no public
signup route: accounts must be invited through Netlify Identity. Before using a
deploy, a site administrator must enable Identity and set registration to
**Invite only** in the Netlify dashboard. This repository does not enable
Identity or configure dashboard settings.

The Functions expose:

- `GET /api/public-catalog` — public Chariow catalogue projection.
- `POST /api/auth/login` — server-side sign-in with same-origin validation.
- `POST /api/auth/logout` — server-side sign-out with same-origin validation.
- `POST /api/auth/recovery` — password recovery request with same-origin
  validation.
- `GET /api/auth/session` — current authorized Admin identity and roles.
- `GET /api/admin/catalog` — private catalogue read.

The server verifies the Identity session and fetches the user's current roles
from Identity on every Admin request. It accepts `super_admin`, `admin`, and
`editor`; unknown or missing roles are denied. Assign roles to
`app_metadata.roles` explicitly in the Netlify Identity user administration.
No new user receives a role automatically, and there is no role-management
endpoint in this app. The React route guard is for navigation only; Functions
remain the authority for private data.

Identity invite and recovery emails normally return to the site's root URL with
a token in the URL fragment. The Storefront forwards recognized Identity
callbacks to `/admin/login`, where `@netlify/identity` processes them. The
fragment is removed from browser history after processing. Do not put Identity
tokens in query strings or send them to logs.

Server-side login, logout, and recovery mutations require HTTPS outside
loopback local development. Login and logout use `verifyRequestOrigin`; the
recovery endpoint applies the same check. Auth Functions return `Cache-Control:
no-store`. The library manages the Netlify Identity session cookies; no
application session table, password storage, or client-visible secret is used.

### Deploy Preview verification

Identity is not fully emulated by `netlify dev`. Before treating authentication
as verified, use a Deploy Preview with Identity enabled and invite-only
registration configured:

1. Invite a test account from Netlify Identity. Assign `editor` or `admin`
   explicitly in its Identity `app_metadata.roles`; do not test with a
   privileged role unless required.
2. Verify an anonymous `GET /api/auth/session` returns `401`, and an
   authenticated account with no role returns `403` from both the session
   endpoint and every Admin endpoint.
3. Verify an `editor` can access the Admin shell and catalogue read, but cannot
   satisfy higher permissions such as `settings:write`. Verify an explicitly
   assigned authorized role succeeds.
4. Verify invalid credentials return a generic `401`; missing or foreign
   `Origin` on login/logout/recovery returns `403`; recovery rate limiting
   returns `429`; no response includes passwords, tokens, or operator secrets.
5. Accept an invitation and complete password recovery from their email links.
   Confirm the callback lands on `/admin/login`, the token fragment is
   consumed, and the user still needs an assigned role before Admin access.
6. Sign out, then verify the same browser session receives `401`. To test
   expiry, allow the Identity session to expire or revoke it, return to the
   Admin tab, and confirm the session is rechecked when the tab becomes visible.
7. Check the public catalogue response still exposes only its documented
   public fields.

Netlify Identity's user/session service and Functions integration are available
on supported Netlify plans without a separate Identity add-on charge. Identity
email sending is rate-limited by the provider. MFA is not implemented by this
V1 integration; review the provider's current capabilities and operational
requirements before production use.

## Database preparation

`packages/database` contains the server-side Drizzle adapter and the V1 schema
for categories, products, product media, analytics events, and site settings.
The local migration is generated under `netlify/database/migrations/`; it has
not been applied to a database. Product records are catalogue projections:
Chariow remains authoritative for its prices, checkout, payment, and digital
delivery. Never use `drizzle-kit push` against a Netlify database.

## API preparation

The public, read-only catalogue endpoint is separate from the
Identity-protected Admin catalogue endpoint. It reads `CHARIOW_API_KEY` only
inside the server-side `public-catalog` Function and calls Chariow's
`GET https://api.chariow.com/v1/products` endpoint. Configure this variable in
the Netlify Function environment; do not add a `VITE_` version or put its value
in `netlify.toml`. The Storefront calls only `/api/public-catalog`.

The Function validates the documented response shape, follows cursor
pagination within a bounded request budget, and returns published products
through an explicit public projection. Chariow's `prd_...` product ID is
preserved as `productId`; provider payloads, credentials, and unprojected
fields are not returned. Product descriptions are rendered as text, not HTML.
Chariow ratings/reviews are intentionally not projected, and local ratings,
checkout, and payment are not part of this integration.

The existing PostgreSQL public-catalog projection is retained in the
repository, but the current public endpoint serves Chariow products only;
internal database products are not included in the Storefront response.
Database requests have not been verified against PostgreSQL because no
database is connected. Automated Chariow tests use mocked provider responses;
the live API and a Netlify Deploy Preview have not been verified.
The Admin Functions use `getUser()`, `refreshSession()`, and a current Identity
user lookup; they do not use Netlify team-login `context.user` as an
application role.

## Current scope

The repository contains application shells, a server-backed read-only Chariow
catalogue, the initial API layer, and V1 Admin authentication and
authorization. Catalogue writes, checkout, payment, digital delivery, and
business workflows have not been implemented.
