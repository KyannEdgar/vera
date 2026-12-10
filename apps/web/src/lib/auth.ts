import { getCognitoConfig } from './cognito-config';

export { getCognitoConfig, hasConfiguredApiUrl, getRequiredApiBaseUrl } from './cognito-config';

const LEGACY_TOKEN_KEYS = [
  'vera_auth_token',
  'vera_access_token',
  'vera_refresh_token',
  'vera_user_email',
];
const PKCE_VERIFIER_KEY = 'vera_pkce_verifier';

export interface AuthSessionInfo {
  authenticated: boolean;
  email: string | null;
}

function purgeLegacyLocalStorageTokens(): void {
  if (typeof window === 'undefined') return;
  for (const key of LEGACY_TOKEN_KEYS) {
    window.localStorage.removeItem(key);
  }
}

export async function fetchAuthSession(): Promise<AuthSessionInfo> {
  purgeLegacyLocalStorageTokens();
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      return { authenticated: false, email: null };
    }
    const data = (await res.json()) as { authenticated?: boolean; email?: string | null };
    return {
      authenticated: Boolean(data.authenticated),
      email: data.email ?? null,
    };
  } catch {
    return { authenticated: false, email: null };
  }
}

export async function refreshAuthSession(): Promise<AuthSessionInfo> {
  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
    });
    if (!res.ok) {
      return { authenticated: false, email: null };
    }
    const data = (await res.json()) as { authenticated?: boolean; email?: string | null };
    return {
      authenticated: Boolean(data.authenticated),
      email: data.email ?? null,
    };
  } catch {
    return { authenticated: false, email: null };
  }
}

export async function clearAuthTokens(): Promise<void> {
  purgeLegacyLocalStorageTokens();
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } catch {
      // Ignore network errors while clearing session cookies
    }
  }
}

function generateRandomVerifier(length = 64): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const randomValues = new Uint8Array(length);
  crypto.getRandomValues(randomValues);
  let result = '';
  for (let i = 0; i < randomValues.length; i += 1) {
    result += charset[randomValues[i] % charset.length];
  }
  return result;
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Redirects user to Cognito Hosted UI federated directly to Google Sign-In.
 * Requires Web Crypto PKCE (browser HTTPS or localhost).
 */
export async function startGoogleSignIn(): Promise<void> {
  const { domain, clientId, redirectUri } = getCognitoConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: 'openid email profile',
    redirect_uri: redirectUri,
    identity_provider: 'Google',
  });

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const verifier = generateRandomVerifier();
    const challenge = await generateCodeChallenge(verifier);
    window.sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
    params.set('code_challenge', challenge);
    params.set('code_challenge_method', 'S256');
  }

  window.location.assign(`${domain}/oauth2/authorize?${params.toString()}`);
}

/**
 * Exchanges Cognito authorization code server-side and stores tokens in HttpOnly cookies.
 */
export async function exchangeAuthorizationCode(code: string): Promise<AuthSessionInfo> {
  purgeLegacyLocalStorageTokens();
  const codeVerifier =
    typeof window !== 'undefined' ? window.sessionStorage.getItem(PKCE_VERIFIER_KEY) : null;
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  }

  const response = await fetch('/api/auth/exchange', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      ...(codeVerifier ? { codeVerifier } : {}),
    }),
  });

  const data = (await response.json()) as {
    authenticated?: boolean;
    email?: string | null;
    error?: string;
  };

  if (!response.ok || !data.authenticated) {
    throw new Error(data.error || 'Failed to authenticate session with Cognito.');
  }

  return {
    authenticated: true,
    email: data.email ?? null,
  };
}

export async function performCognitoLogout(): Promise<void> {
  purgeLegacyLocalStorageTokens();
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);

  try {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
    const data = (await res.json()) as { logoutUrl?: string };
    if (data.logoutUrl) {
      window.location.assign(data.logoutUrl);
      return;
    }
  } catch {
    // Fallback below if /api/auth/logout request fails
  }

  const { domain, clientId, logoutUri } = getCognitoConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    logout_uri: logoutUri,
  });
  window.location.assign(`${domain}/logout?${params.toString()}`);
}
