import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

export const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Tenant-Id,X-Tenant-Email',
};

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

/**
 * Extracts the tenantId from the Cognito JWT authorizer claims (sub)
 * Fallback to custom header or query param in local dev/testing if JWT not present
 */
export const extractTenantId = (event: APIGatewayProxyEventV2): string => {
  const jwtClaims = (event.requestContext as unknown as { authorizer?: { jwt?: { claims?: Record<string, string> } } })
    ?.authorizer?.jwt?.claims;

  if (jwtClaims?.sub) {
    return jwtClaims.sub;
  }

  // Local / dev fallback: x-tenant-id header
  const headerTenantId = event.headers?.['x-tenant-id'] || event.headers?.['X-Tenant-Id'];
  if (headerTenantId) {
    return headerTenantId;
  }

  throw new Error('Unauthorized: Missing tenant identity claim');
};

/**
 * Extracts the tenant's registered email from the Cognito JWT authorizer claims
 * with a local dev header fallback (`x-tenant-email`).
 */
export const extractTenantEmail = (event: APIGatewayProxyEventV2): string | undefined => {
  const jwtClaims = (event.requestContext as unknown as { authorizer?: { jwt?: { claims?: Record<string, string> } } })
    ?.authorizer?.jwt?.claims;

  const raw =
    jwtClaims?.email ||
    event.headers?.['x-tenant-email'] ||
    event.headers?.['X-Tenant-Email'];

  if (typeof raw === 'string' && raw.includes('@')) {
    return raw.trim().toLowerCase();
  }
  return undefined;
};
