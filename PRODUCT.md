# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

NAABIA administrators and editors use the Admin application to manage the public digital-resource catalogue and its allowed settings.

## Product Purpose

NAABIA provides a public catalogue of digital books, guides, and other learning resources. Its Admin application is the workspace for managing catalogue content, categories, analytics, and permitted site settings.

## Operating Context

The Storefront and Admin are separate React applications in a monorepo. Netlify Functions provide server-side APIs. Netlify Identity is the selected V1 authentication provider for Admin, with user registration restricted to invitations.

## Capabilities and Constraints

- V1 Admin roles are `super_admin`, `admin`, and `editor`.
- Identity and role checks for private operations happen in Netlify Functions; frontend route guards are for user experience only.
- New users never receive a privileged role automatically.
- Keep the public catalogue API and existing catalogue schema and migration unchanged while implementing authentication.
- Do not add application user or session tables unless a demonstrated technical requirement justifies them.
- Identity must be enabled and configured by a Netlify project administrator; implementation work does not enable it in the dashboard.

## Brand Commitments

Preserve the existing NAABIA Admin visual language and shared UI tokens, including its deep green, ivory, and ochre palette and Literata / Public Sans typography.

## Evidence on Hand

- Admin shell: `apps/admin/src/App.tsx`
- Storefront catalogue: `apps/storefront/src/App.tsx`
- Current server-side catalogue handlers: `netlify/functions/admin-catalog.mts` and `netlify/functions/public-catalog.mts`
- Shared visual tokens: `packages/ui/src/tokens.css`

## Product Principles

- Keep public catalogue access separate from private administration.
- Enforce identity and least-privilege authorization on the server for every Admin endpoint.
- Preserve existing catalogue behavior while adding authentication.

## Accessibility & Inclusion

The Admin login and recovery flows must support keyboard navigation, visible focus, understandable field errors and status updates, and reduced-motion preferences.
