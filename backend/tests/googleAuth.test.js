import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyGoogleCredential } from '../controllers/googleAuthController.js';

const originalClientId = process.env.GOOGLE_CLIENT_ID;
const originalFetch = globalThis.fetch;
const validClaims = {
  iss: 'https://accounts.google.com',
  aud: 'techzone-test-client',
  exp: String(Math.floor(Date.now() / 1000) + 60),
  sub: 'google-subject-123',
  email: 'member@example.test',
  email_verified: 'true',
  name: 'Test Member',
  picture: 'https://example.test/avatar.png'
};

test.after(() => {
  if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
  else process.env.GOOGLE_CLIENT_ID = originalClientId;
  globalThis.fetch = originalFetch;
});

test('Google token verification requires the configured audience and verified email', async () => {
  process.env.GOOGLE_CLIENT_ID = 'techzone-test-client';
  globalThis.fetch = async () => ({ ok: true, json: async () => validClaims });

  const identity = await verifyGoogleCredential('test-google-id-token-long-enough');
  assert.equal(identity.googleId, validClaims.sub);
  assert.equal(identity.email, validClaims.email);

  globalThis.fetch = async () => ({ ok: true, json: async () => ({ ...validClaims, aud: 'different-client' }) });
  await assert.rejects(() => verifyGoogleCredential('test-google-id-token-long-enough'), { code: 'INVALID_GOOGLE_CREDENTIAL' });

  globalThis.fetch = async () => ({ ok: true, json: async () => ({ ...validClaims, email_verified: 'false' }) });
  await assert.rejects(() => verifyGoogleCredential('test-google-id-token-long-enough'), { code: 'INVALID_GOOGLE_CREDENTIAL' });
});
