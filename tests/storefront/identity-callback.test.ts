import { describe, expect, it } from 'vitest';
import { getAdminIdentityCallbackPath } from '../../apps/storefront/src/identity-callback';

describe('Netlify Identity callback routing', () => {
  it('sends Identity email callbacks from the Storefront root to the Admin login handler', () => {
    expect(getAdminIdentityCallbackPath('/', '#invite_token=invite-secret&type=invite')).toBe(
      '/admin/login#invite_token=invite-secret&type=invite',
    );
    expect(getAdminIdentityCallbackPath('/', '#recovery_token=recovery-secret&type=recovery')).toBe(
      '/admin/login#recovery_token=recovery-secret&type=recovery',
    );
  });

  it('leaves normal Storefront fragments and callbacks already on the handler unchanged', () => {
    expect(getAdminIdentityCallbackPath('/', '#catalogue')).toBeNull();
    expect(
      getAdminIdentityCallbackPath('/admin/login', '#confirmation_token=token&type=signup'),
    ).toBeNull();
  });
});
