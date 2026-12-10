import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

export const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Tenant-Id,X-Tenant-Email',
};

export class UnauthorizedError extends Error {
  readonly statusCode = 401;

  constructor(message = 'Unauthorized: Missing tenant identity claim') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export function isDevHeaderAuthAllowed(): boolean {
  return (
    process.env.STAGE !== 'prod' &&
    !process.env.AWS_LAMBDA_FUNCTION_NAME &&
    process.env.ALLOW_DEV_AUTH_HEADERS === 'true'
  );
}

export const jsonResponse = (
  statusCode: number,
  data: unknown,
  customHeaders: Record<string, string> = {}
): APIGatewayProxyStructuredResultV2 => {
  return {
    statusCode,
    headers: {
      ...CORS_HEADERS,
      ...customHeaders,
    },
    body: JSON.stringify(data),
  };
};

export const errorResponse = (
  statusCode: number,
  message: string,
  details?: unknown
): APIGatewayProxyStructuredResultV2 => {
  return jsonResponse(statusCode, {
    error: message,
    ...(details !== undefined ? { details } : {}),
  });
};

export function handleApiError(err: unknown): APIGatewayProxyStructuredResultV2 {
  if (
    typeof err === 'object' &&
    err !== null &&
    'statusCode' in err &&
    typeof (err as { statusCode?: unknown }).statusCode === 'number'
  ) {
    const statusCode = (err as { statusCode: number }).statusCode;
    const message = err instanceof Error ? err.message : 'Request failed';
    return errorResponse(statusCode, message);
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  return errorResponse(500, message);
}

/**
 * Extracts the tenantId from Cognito JWT authorizer claims (sub).
 * Dev header fallback (`x-tenant-id`) is strictly gated to explicit local test environments.
 */
export const extractTenantId = (event: APIGatewayProxyEventV2): string => {
  const jwtClaims = (
    event.requestContext as unknown as {
      authorizer?: { jwt?: { claims?: Record<string, string> } };
    }
  )?.authorizer?.jwt?.claims;

  if (jwtClaims?.sub) {
    return jwtClaims.sub;
  }

  if (isDevHeaderAuthAllowed()) {
    const headerTenantId = event.headers?.['x-tenant-id'] || event.headers?.['X-Tenant-Id'];
    if (headerTenantId && headerTenantId.trim()) {
      return headerTenantId.trim();
    }
  }

  throw new UnauthorizedError('Unauthorized: Missing tenant identity claim');
};

/**
 * Extracts the tenant's registered email from Cognito JWT authorizer claims,
 * allowing dev header fallback only when `isDevHeaderAuthAllowed()` is true.
 */
export const extractTenantEmail = (event: APIGatewayProxyEventV2): string | undefined => {
  const jwtClaims = (
    event.requestContext as unknown as {
      authorizer?: { jwt?: { claims?: Record<string, string> } };
    }
  )?.authorizer?.jwt?.claims;

  const headerEmail = isDevHeaderAuthAllowed()
    ? event.headers?.['x-tenant-email'] || event.headers?.['X-Tenant-Email']
    : undefined;

  const raw = jwtClaims?.email || headerEmail;

  if (typeof raw === 'string' && raw.includes('@')) {
    return raw.trim().toLowerCase();
  }
  return undefined;
};
