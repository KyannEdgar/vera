import { NextRequest, NextResponse } from 'next/server';
import { getCognitoConfig } from '@/lib/cognito-config';
import { clearAuthCookies } from '@/lib/server-auth';

export async function POST(request: NextRequest) {
  let logoutUrl: string | null = null;
  try {
    const { domain, clientId, logoutUri } = getCognitoConfig(request.nextUrl.origin);
    const params = new URLSearchParams({
      client_id: clientId,
      logout_uri: logoutUri,
    });
    logoutUrl = `${domain}/logout?${params.toString()}`;
  } catch {
    logoutUrl = request.nextUrl.origin;
  }

  const response = NextResponse.json({ ok: true, logoutUrl });
  clearAuthCookies(response);
  return response;
}
