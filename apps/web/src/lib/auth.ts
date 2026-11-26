const DEFAULT_COGNITO_DOMAIN =
  'https://vera-auth-dev-c8794568.auth.ap-southeast-1.amazoncognito.com';
const DEFAULT_COGNITO_CLIENT_ID = '6r6fehu8156kcjvvphs7e1c1vf';

export const ID_TOKEN_KEY = 'vera.auth.idToken';
export const ACCESS_TOKEN_KEY = 'vera.auth.accessToken';
export const REFRESH_TOKEN_KEY = 'vera.auth.refreshToken';
const LEGACY_TOKEN_KEY = 'vera.auth.token';
const CODE_KEY = 'vera.auth.code';
const PKCE_VERIFIER_KEY = 'vera.auth.pkce_verifier';

export interface JwtClaims {
  sub?: string;
  email?: string;
  exp?: number;
}

export interface TokenExchangeResult {
  idToken: string;
  accessToken?: string;
  refreshToken?: string;
}

export function getCognitoConfig() {
  const domain = (process.env.NEXT_PUBLIC_COGNITO_DOMAIN || DEFAULT_COGNITO_DOMAIN).replace(
    /\/$/,
    ''
  );
  const clientId = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID || DEFAULT_COGNITO_CLIENT_ID;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const redirectUri =
    process.env.NEXT_PUBLIC_COGNITO_REDIRECT_URI || `${origin}/auth/callback`;
  const logoutUri = process.env.NEXT_PUBLIC_COGNITO_LOGOUT_URI || origin;

  return { domain, clientId, redirectUri, logoutUri };
}

export function parseJwtClaims(token: string): JwtClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    return {
      sub: typeof parsed.sub === 'string' ? parsed.sub : undefined,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      exp: typeof parsed.exp === 'number' ? parsed.exp : undefined,
    };
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, skewSeconds = 5): boolean {
  const claims = parseJwtClaims(token);
  if (!claims) return true;
  if (typeof claims.exp !== 'number') return false;
  return claims.exp * 1000 <= Date.now() + skewSeconds * 1000;
}

export function setAuthTokens(tokens: TokenExchangeResult): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ID_TOKEN_KEY, tokens.idToken);
    if (tokens.accessToken) {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    }
    if (tokens.refreshToken) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuthTokens(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ID_TOKEN_KEY);
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    window.localStorage.removeItem(LEGACY_TOKEN_KEY);
    window.localStorage.removeItem(CODE_KEY);
    window.localStorage.removeItem(PKCE_VERIFIER_KEY);
    window.sessionStorage.removeItem(CODE_KEY);
    window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(ID_TOKEN_KEY) ||
      window.localStorage.getItem(LEGACY_TOKEN_KEY);
    if (!raw) return null;
    if (isTokenExpired(raw)) {
      clearAuthTokens();
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function getUserEmailFromSession(): string | null {
  const token = getAuthToken();
  if (!token) return null;
  return parseJwtClaims(token)?.email ?? null;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateCodeVerifier(): string {
  const bytes = new Uint8Array(48);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function computeCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest));
}

export async function startGoogleSignIn(): Promise<void> {
  if (typeof window === 'undefined') return;

  const { domain, clientId, redirectUri } = getCognitoConfig();
  const params = new URLSearchParams({
    identity_provider: 'Google',
    client_id: clientId,
    response_type: 'code',
    scope: 'email openid profile',
    redirect_uri: redirectUri,
    prompt: 'select_account',
  });

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const verifier = generateCodeVerifier();
    try {
      window.sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
      window.localStorage.setItem(PKCE_VERIFIER_KEY, verifier);
    } catch {
      // Ignore storage errors
    }
    const challenge = await computeCodeChallenge(verifier);
    params.set('code_challenge_method', 'S256');
    params.set('code_challenge', challenge);
  }

  window.location.assign(`${domain}/oauth2/authorize?${params.toString()}`);
}

const inFlightExchanges = new Map<string, Promise<TokenExchangeResult>>();

export async function exchangeAuthorizationCode(code: string): Promise<TokenExchangeResult> {
  const existing = inFlightExchanges.get(code);
  if (existing) return existing;

  const promise = (async () => {
    const { domain, clientId, redirectUri } = getCognitoConfig();

    let verifier = '';
    if (typeof window !== 'undefined') {
      try {
        verifier =
          window.sessionStorage.getItem(PKCE_VERIFIER_KEY) ||
          window.localStorage.getItem(PKCE_VERIFIER_KEY) ||
          '';
        window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
        window.localStorage.removeItem(PKCE_VERIFIER_KEY);
      } catch {
        verifier = '';
      }
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      redirect_uri: redirectUri,
    });
    if (verifier) {
      body.set('code_verifier', verifier);
    }

    const response = await fetch(`${domain}/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id_token?: string;
      access_token?: string;
      refresh_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!response.ok || !data.id_token) {
      throw new Error(
        data.error_description ||
          data.error ||
          `Cognito token exchange failed (HTTP ${response.status})`
      );
    }

    if (isTokenExpired(data.id_token, 0)) {
      throw new Error('Received an expired authentication token from Cognito.');
    }

    const result: TokenExchangeResult = {
      idToken: data.id_token,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    };
    setAuthTokens(result);
    return result;
  })();

  inFlightExchanges.set(code, promise);
  return promise;
}

export function performCognitoLogout(): void {
  clearAuthTokens();
  if (typeof window === 'undefined') return;
  const { domain, clientId, logoutUri } = getCognitoConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    logout_uri: logoutUri,
  });
  window.location.assign(`${domain}/logout?${params.toString()}`);
}
