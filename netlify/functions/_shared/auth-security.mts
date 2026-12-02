import { AuthError, verifyRequestOrigin } from '@netlify/identity';
import { ApiError } from './http';

const localHostnames = new Set(['localhost', '127.0.0.1', '[::1]']);

export function assertSecureTransport(request: Request): void {
  const url = new URL(request.url);
  if (url.protocol === 'https:' || localHostnames.has(url.hostname)) return;

  throw new ApiError(403, 'forbidden', 'Une connexion HTTPS est requise.');
}

export function assertRequestOrigin(
  request: Request,
  verifyOrigin: (request: Request) => void = verifyRequestOrigin,
): void {
  try {
    verifyOrigin(request);
  } catch (error) {
    if (error instanceof AuthError && error.status === 403) {
      throw new ApiError(403, 'forbidden', 'L’origine de cette requête n’est pas autorisée.');
    }
    throw error;
  }
}
