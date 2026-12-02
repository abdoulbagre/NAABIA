import { admin, AuthError, getUser, refreshSession } from '@netlify/identity';
import type { AdminPermission, AdminRole } from '@naabia/shared';
import { adminRolePermissions } from '@naabia/shared';
import { ApiError } from './http';

export interface AdminPrincipal {
  id: string;
  email?: string;
  roles: readonly string[];
}

export interface IdentityAuthorizationProvider {
  refreshSession: () => Promise<unknown>;
  getSessionUser: () => Promise<{ id: string; email?: string } | null>;
  getIdentityUser: (userId: string) => Promise<{ id: string; email?: string; roles?: string[] }>;
}

const defaultIdentityProvider: IdentityAuthorizationProvider = {
  refreshSession,
  getSessionUser: getUser,
  getIdentityUser: admin.getUser,
};

const knownAdminRoles = new Set<string>(Object.keys(adminRolePermissions));

export function hasAdminPermission(roles: readonly string[], permission: AdminPermission): boolean {
  return roles.some((role) => {
    if (!knownAdminRoles.has(role)) return false;
    return adminRolePermissions[role as AdminRole].includes(permission);
  });
}

export async function resolveAdminPrincipal(
  provider: IdentityAuthorizationProvider = defaultIdentityProvider,
): Promise<AdminPrincipal | null> {
  try {
    await provider.refreshSession();
  } catch (error) {
    if (error instanceof AuthError) {
      throw new ApiError(
        503,
        'service_unavailable',
        'Le service d’authentification est indisponible.',
        undefined,
        { cause: error },
      );
    }
    throw error;
  }

  const sessionUser = await provider.getSessionUser();
  if (!sessionUser) return null;

  let identityUser: Awaited<ReturnType<IdentityAuthorizationProvider['getIdentityUser']>>;
  try {
    identityUser = await provider.getIdentityUser(sessionUser.id);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) return null;
    if (error instanceof AuthError) {
      throw new ApiError(
        503,
        'service_unavailable',
        'Le service d’authentification est indisponible.',
        undefined,
        { cause: error },
      );
    }
    throw error;
  }

  if (identityUser.id !== sessionUser.id) {
    throw new ApiError(
      503,
      'service_unavailable',
      'Le service d’authentification est indisponible.',
    );
  }

  return {
    id: identityUser.id,
    email: identityUser.email ?? sessionUser.email,
    roles: Array.isArray(identityUser.roles) ? identityUser.roles : [],
  };
}

export async function requireAdminPermission(
  permission: AdminPermission,
  resolvePrincipal: () => Promise<AdminPrincipal | null> = resolveAdminPrincipal,
): Promise<AdminPrincipal> {
  const principal = await resolvePrincipal();
  if (!principal) {
    throw new ApiError(401, 'unauthenticated', 'Une authentification est requise.');
  }
  if (!hasAdminPermission(principal.roles, permission)) {
    throw new ApiError(403, 'forbidden', 'Votre compte ne dispose pas des droits nécessaires.');
  }
  return principal;
}
