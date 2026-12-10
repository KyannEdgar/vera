import { NextRequest, NextResponse } from 'next/server';
import { applyAuthCookies, exchangeCognitoAuthCode } from '@/lib/server-auth';
import { decodeJwtClaims } from '@/lib/jwt';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      code?: string;
      codeVerifier?: string;
    };

    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    const codeVerifier =
      typeof body?.codeVerifier === 'string' ? body.codeVerifier.trim() : undefined;

    if (!code) {
      return NextResponse.json({ error: 'Missing authorization code.' }, { status: 400 });
    }

    const tokens = await exchangeCognitoAuthCode({
      code,
      codeVerifier,
      origin: request.nextUrl.origin,
    });

    const primaryToken = tokens.id_token || tokens.access_token;
    if (!primaryToken) {
      return NextResponse.json(
        { error: 'Authentication response did not include a token.' },
        { status: 502 }
      );
    }

    const claims = decodeJwtClaims(primaryToken);
    const response = NextResponse.json({
      authenticated: true,
      email: claims?.email ?? null,
    });
    applyAuthCookies(response, tokens);
    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to exchange authorization code.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
