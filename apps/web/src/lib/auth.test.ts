import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { getCognitoConfig, getRequiredApiBaseUrl } from './cognito-config';

describe('Cognito and API frontend production configuration guards', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('throws explicit configuration error in production when required NEXT_PUBLIC_* vars are missing', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.NEXT_PUBLIC_API_URL;
    delete process.env.NEXT_PUBLIC_COGNITO_DOMAIN;
    delete process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID;

    assert.throws(
      () => getRequiredApiBaseUrl(),
      /NEXT_PUBLIC_API_URL is required in production/
    );
    assert.throws(
      () => getCognitoConfig('https://vera-mu-one.vercel.app'),
      /Missing required production environment variables: NEXT_PUBLIC_API_URL, NEXT_PUBLIC_COGNITO_DOMAIN, NEXT_PUBLIC_COGNITO_CLIENT_ID/
    );
  });

  it('returns configured production Cognito values without fallback when present', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_API_URL = 'https://api.vera.example.com/';
    process.env.NEXT_PUBLIC_COGNITO_DOMAIN = 'https://auth.vera.example.com/';
    process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID = 'prod-client-123';

    assert.equal(getRequiredApiBaseUrl(), 'https://api.vera.example.com');
    const cfg = getCognitoConfig('https://vera-mu-one.vercel.app');
    assert.equal(cfg.domain, 'https://auth.vera.example.com');
    assert.equal(cfg.clientId, 'prod-client-123');
    assert.equal(cfg.redirectUri, 'https://vera-mu-one.vercel.app/auth/callback');
    assert.equal(cfg.logoutUri, 'https://vera-mu-one.vercel.app');
  });
});
