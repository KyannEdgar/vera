import type { NextResponse } from 'next/server';
import { getCognitoConfig, isProductionEnv } from './cognito-config';
import { decodeJwtClaims, isJwtExpired } from './jwt';

export const VERA_ID_TOKEN_COOKIE = 'vera_id_token';
export const VERA_ACCESS_TOKEN_COOKIE = 'vera_access_token';
export const VERA_REFRESH_TOKEN_COOKIE = 'vera_refresh_token';

const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export interface CognitoTokenPayload {
  id_token?: string;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export interface CookieReader {
  get(name: string): { value: string } | undefined;
}

function getBaseCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProductionEnv(),
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export function applyAuthCookies(
  response: NextResponse,
  tokens: CognitoTokenPayload
): void {
  const tokenMaxAge =
    typeof tokens.expires_in === 'number' && tokens.expires_in > 0
      ? tokens.expires_in
      : 3600;

  const primaryToken = tokens.id_token || tokens.access_token;
  if (primaryToken) {
    response.cookies.set(
      VERA_ID_TOKEN_COOKIE,
      primaryToken,
      getBaseCookieOptions(tokenMaxAge)
    );
  }
  if (tokens.access_token) {
    response.cookies.set(
      VERA_ACCESS_TOKEN_COOKIE,
      tokens.access_token,
      getBaseCookieOptions(tokenMaxAge)
    );
  }
  if (tokens.refresh_token) {
    response.cookies.set(
      VERA_REFRESH_TOKEN_COOKIE,
      tokens.refresh_token,
      getBaseCookieOptions(REFRESH_COOKIE_MAX_AGE_SECONDS)
    );
  }
}

export function clearAuthCookies(response: NextResponse): void {
  const expiredOpts = getBaseCookieOptions(0);
  response.cookies.set(VERA_ID_TOKEN_COOKIE, '', expiredOpts);
  response.cookies.set(VERA_ACCESS_TOKEN_COOKIE, '', expiredOpts);
  response.cookies.set(VERA_REFRESH_TOKEN_COOKIE, '', expiredOpts);
}

async function postCognitoTokenEndpoint(
  body: URLSearchParams,
  origin?: string
): Promise<CognitoTokenPayload> {
  const { domain } = getCognitoConfig(origin);
  const res = await fetch(`${domain}/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
    cache: 'no-store',
  });

  const data = (await res.json()) as CognitoTokenPayload;
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Cognito token request failed.');
  }
  return data;
}

export async function exchangeCognitoAuthCode(params: {
  code: string;
  redirectUri?: string;
  codeVerifier?: string;
  origin?: string;
}): Promise<CognitoTokenPayload> {
  const { clientId, redirectUri: defaultRedirectUri } = getCognitoConfig(params.origin);
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    code: params.code,
    redirect_uri: params.redirectUri || defaultRedirectUri,
  });
  if (params.codeVerifier) {
    body.set('code_verifier', params.codeVerifier);
  }
  return postCognitoTokenEndpoint(body, params.origin);
}

export async function refreshCognitoSession(
  refreshToken: string,
  origin?: string
): Promise<CognitoTokenPayload> {
  const { clientId } = getCognitoConfig(origin);
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: refreshToken,
  });
  return postCognitoTokenEndpoint(body, origin);
}

export async function resolveServerSession(
  cookieStore: CookieReader,
  origin?: string
): Promise<{
  authenticated: boolean;
  email: string | null;
  idToken: string | null;
  refreshedTokens: CognitoTokenPayload | null;
}> {
  const existingToken = cookieStore.get(VERA_ID_TOKEN_COOKIE)?.value;
  if (existingToken && !isJwtExpired(existingToken)) {
    const claims = decodeJwtClaims(existingToken);
    return {
      authenticated: true,
      email: claims?.email ?? null,
      idToken: existingToken,
      refreshedTokens: null,
    };
  }

  const refreshToken = cookieStore.get(VERA_REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) {
    return {
      authenticated: false,
      email: null,
      idToken: null,
      refreshedTokens: null,
    };
  }

  try {
    const refreshed = await refreshCognitoSession(refreshToken, origin);
    const nextToken = refreshed.id_token || refreshed.access_token || null;
    if (!nextToken) {
      return {
        authenticated: false,
        email: null,
        idToken: null,
        refreshedTokens: null,
      };
    }
    const claims = decodeJwtClaims(nextToken);
    return {
      authenticated: true,
      email: claims?.email ?? null,
      idToken: nextToken,
      refreshedTokens: refreshed,
    };
  } catch {
    return {
      authenticated: false,
      email: null,
      idToken: null,
      refreshedTokens: null,
    };
  }
}
