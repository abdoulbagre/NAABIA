import { describe, expect, it } from 'vitest';
import { parseJsonBody, apiErrorResponse, ApiError } from '../../netlify/functions/_shared/http';
import { productInsertSchema } from '@naabia/validation';

describe('API request safety', () => {
  it('rejects malformed JSON and JSON that fails the server schema', async () => {
    const malformedRequest = new Request('https://naabia.test/api/admin/catalog', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    });
    const invalidProductRequest = new Request('https://naabia.test/api/admin/catalog', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        source: 'chariow',
        sourceId: 'invalid-source-id',
        title: 'Guide',
        slug: 'guide',
      }),
    });

    await expect(parseJsonBody(malformedRequest, productInsertSchema)).rejects.toMatchObject({
      status: 400,
      code: 'bad_request',
    });
    await expect(parseJsonBody(invalidProductRequest, productInsertSchema)).rejects.toMatchObject({
      status: 400,
      code: 'bad_request',
    });
  });

  it('enforces JSON content type and body-size limits', async () => {
    const wrongContentType = new Request('https://naabia.test/api/admin/catalog', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: '{}',
    });
    const oversizedBody = new Request('https://naabia.test/api/admin/catalog', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'x'.repeat(16 * 1024 + 1),
    });

    await expect(parseJsonBody(wrongContentType, productInsertSchema)).rejects.toMatchObject({
      status: 415,
      code: 'unsupported_media_type',
    });
    await expect(parseJsonBody(oversizedBody, productInsertSchema)).rejects.toMatchObject({
      status: 413,
      code: 'payload_too_large',
    });
  });

  it('uses the standard JSON error envelope for not-found responses', async () => {
    const response = apiErrorResponse(404, 'not_found', 'Ressource introuvable.');

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: 'not_found', message: 'Ressource introuvable.' },
    });
  });

  it('preserves explicit API errors for the handler boundary', () => {
    const error = new ApiError(400, 'bad_request', 'Requête invalide.');

    expect(error.status).toBe(400);
    expect(error.code).toBe('bad_request');
  });
});
