const DEV_FALLBACK_COGNITO_DOMAIN =
  'https://vera-auth-dev-c8794568.auth.ap-southeast-1.amazoncognito.com';
const DEV_FALLBACK_COGNITO_CLIENT_ID = '6r6fehu8156kcjvvphs7e1c1vf';

export interface CognitoConfig {
  domain: string;
  clientId: string;
  redirectUri: string;
  logoutUri: string;
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function hasConfiguredApiUrl(): boolean {
  return Boolean((process.env.NEXT_PUBLIC_API_URL || '').trim());
}

export function getRequiredApiBaseUrl(): string {
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/$/, '');
  if (!apiUrl && isProductionEnv()) {
    throw new Error('Configuration error: NEXT_PUBLIC_API_URL is required in production.');
  }
  return apiUrl;
}

/**
 * Resolves Cognito OAuth settings.
 * In production builds/runtimes, never falls back to hardcoded dev identifiers.
 */
export function getCognitoConfig(originOverride?: string): CognitoConfig {
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || '').trim();
  const envDomain = (process.env.NEXT_PUBLIC_COGNITO_DOMAIN || '').trim().replace(/\/$/, '');
  const envClientId = (process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || '').trim();

  if (isProductionEnv()) {
    const missing: string[] = [];
    if (!apiUrl) missing.push('NEXT_PUBLIC_API_URL');
    if (!envDomain) missing.push('NEXT_PUBLIC_COGNITO_DOMAIN');
    if (!envClientId) missing.push('NEXT_PUBLIC_COGNITO_CLIENT_ID');
    if (missing.length > 0) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
  }

  const domain = envDomain || DEV_FALLBACK_COGNITO_DOMAIN;
  const clientId = envClientId || DEV_FALLBACK_COGNITO_CLIENT_ID;
  const origin =
    originOverride ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const redirectUri =
    (process.env.NEXT_PUBLIC_COGNITO_REDIRECT_URI || '').trim() || `${origin}/auth/callback`;
  const logoutUri = (process.env.NEXT_PUBLIC_COGNITO_LOGOUT_URI || '').trim() || origin;

  return { domain, clientId, redirectUri, logoutUri };
}
