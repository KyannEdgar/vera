import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getRequiredApiBaseUrl } from '@/lib/cognito-config';
import {
  applyAuthCookies,
  clearAuthCookies,
  resolveServerSession,
} from '@/lib/server-auth';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function forwardProxyRequest(request: NextRequest, context: RouteContext) {
  let apiBaseUrl: string;
  try {
    apiBaseUrl = getRequiredApiBaseUrl();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'API configuration error.' },
      { status: 500 }
    );
  }

  if (!apiBaseUrl) {
    return NextResponse.json(
      { error: 'Monitoring service URL is not configured.' },
      { status: 503 }
    );
  }

  const { path } = await context.params;
  const joinedPath = Array.isArray(path) ? path.join('/') : '';
  if (!joinedPath || joinedPath.includes('..') || !joinedPath.startsWith('v1/')) {
    return NextResponse.json({ error: 'Invalid API proxy path.' }, { status: 400 });
  }

  const cookieStore = await cookies();
  const session = await resolveServerSession(cookieStore, request.nextUrl.origin);
  if (!session.authenticated || !session.idToken) {
    const unauth = NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    clearAuthCookies(unauth);
    return unauth;
  }

  const upstreamUrl = `${apiBaseUrl}/${joinedPath}${request.nextUrl.search}`;
  const headers = new Headers();
  headers.set('Authorization', `Bearer ${session.idToken}`);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const bodyText = hasBody ? await request.text() : undefined;
  if (hasBody) {
    headers.set('Content-Type', request.headers.get('content-type') || 'application/json');
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: bodyText && bodyText.length > 0 ? bodyText : undefined,
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach the monitoring service right now.' },
      { status: 502 }
    );
  }

  const responseBody = await upstreamRes.text();
  const proxyResponse = new NextResponse(responseBody, {
    status: upstreamRes.status,
    headers: {
      'Content-Type': upstreamRes.headers.get('content-type') || 'application/json',
    },
  });

  if (session.refreshedTokens) {
    applyAuthCookies(proxyResponse, session.refreshedTokens);
  }
  return proxyResponse;
}

export async function GET(request: NextRequest, context: RouteContext) {
  return forwardProxyRequest(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return forwardProxyRequest(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return forwardProxyRequest(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return forwardProxyRequest(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return forwardProxyRequest(request, context);
}
