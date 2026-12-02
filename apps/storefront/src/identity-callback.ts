const identityCallbackKeys = [
  'access_token',
  'confirmation_token',
  'email_change_token',
  'error',
  'invite_token',
  'recovery_token',
  'refresh_token',
  'token_type',
] as const;

export function getAdminIdentityCallbackPath(pathname: string, hash: string): string | null {
  if (pathname === '/admin/login' || pathname === '/admin/login/' || hash.length < 2) {
    return null;
  }

  const parameters = new URLSearchParams(hash.slice(1));
  if (!identityCallbackKeys.some((key) => parameters.has(key))) return null;

  return `/admin/login${hash}`;
}
