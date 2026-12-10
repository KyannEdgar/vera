import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  applyAuthCookies,
  clearAuthCookies,
  resolveServerSession,
} from '@/lib/server-auth';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await resolveServerSession(cookieStore, request.nextUrl.origin);

    if (!session.authenticated) {
      const unauthResponse = NextResponse.json({ authenticated: false, email: null });
      clearAuthCookies(unauthResponse);
      return unauthResponse;
    }

    const response = NextResponse.json({
      authenticated: true,
      email: session.email,
    });
    if (session.refreshedTokens) {
      applyAuthCookies(response, session.refreshedTokens);
    }
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Session validation failed.';
    return NextResponse.json({ authenticated: false, error: message }, { status: 500 });
  }
}
