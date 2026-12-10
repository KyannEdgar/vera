import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  VERA_REFRESH_TOKEN_COOKIE,
  applyAuthCookies,
  clearAuthCookies,
  refreshCognitoSession,
} from '@/lib/server-auth';
import { decodeJwtClaims } from '@/lib/jwt';

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(VERA_REFRESH_TOKEN_COOKIE)?.value;

  if (!refreshToken) {
    const res = NextResponse.json({ error: 'No refresh token present.' }, { status: 401 });
    clearAuthCookies(res);
    return res;
  }

  try {
    const tokens = await refreshCognitoSession(refreshToken, request.nextUrl.origin);
    const primaryToken = tokens.id_token || tokens.access_token;
    if (!primaryToken) {
      const res = NextResponse.json({ error: 'Refresh did not return a token.' }, { status: 401 });
      clearAuthCookies(res);
      return res;
    }

    const claims = decodeJwtClaims(primaryToken);
    const res = NextResponse.json({
      authenticated: true,
      email: claims?.email ?? null,
    });
    applyAuthCookies(res, tokens);
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to refresh session.';
    const res = NextResponse.json({ error: message }, { status: 401 });
    clearAuthCookies(res);
    return res;
  }
}
