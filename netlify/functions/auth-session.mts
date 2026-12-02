import { requireAdminPermission, resolveAdminPrincipal } from './_shared/admin-authorization.mjs';
import { assertSecureTransport } from './_shared/auth-security.mjs';
import { assertMethod, jsonResponse, safelyHandleApiRequest } from './_shared/http';

export interface AuthSessionDependencies {
  resolvePrincipal: typeof resolveAdminPrincipal;
}

const defaultDependencies: AuthSessionDependencies = {
  resolvePrincipal: resolveAdminPrincipal,
};

export async function handleAuthSession(
  request: Request,
  dependencies: AuthSessionDependencies = defaultDependencies,
): Promise<Response> {
  return safelyHandleApiRequest(async () => {
    assertMethod(request, ['GET']);
    assertSecureTransport(request);
    const principal = await requireAdminPermission('admin:access', dependencies.resolvePrincipal);

    return jsonResponse({
      data: {
        user: { id: principal.id, email: principal.email ?? null },
        roles: principal.roles,
      },
    });
  });
}

export default async function authSession(request: Request): Promise<Response> {
  return handleAuthSession(request);
}
