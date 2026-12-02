import type { AdminCatalogQuery } from '@naabia/validation';
import { adminCatalogQuerySchema } from '@naabia/validation';
import { assertMethod, jsonResponse, parseQuery, safelyHandleApiRequest } from './_shared/http';
import { listAdminCatalog, type AdminCatalogProduct } from './_shared/catalog-repository';
import { requireAdminPermission, resolveAdminPrincipal } from './_shared/admin-authorization.mjs';
import { assertSecureTransport } from './_shared/auth-security.mjs';

export interface AdminCatalogDependencies {
  resolvePrincipal: typeof resolveAdminPrincipal;
  listCatalog: (filters: AdminCatalogQuery) => Promise<AdminCatalogProduct[]>;
}

const defaultDependencies: AdminCatalogDependencies = {
  resolvePrincipal: resolveAdminPrincipal,
  listCatalog: listAdminCatalog,
};

export async function handleAdminCatalog(
  request: Request,
  dependencies: AdminCatalogDependencies = defaultDependencies,
): Promise<Response> {
  return safelyHandleApiRequest(async () => {
    assertMethod(request, ['GET']);
    assertSecureTransport(request);
    await requireAdminPermission('catalog:read', dependencies.resolvePrincipal);

    const filters = parseQuery(request, adminCatalogQuerySchema);
    const products = await dependencies.listCatalog(filters);
    return jsonResponse({ data: { products } });
  });
}

export default async function adminCatalog(request: Request): Promise<Response> {
  return handleAdminCatalog(request);
}
