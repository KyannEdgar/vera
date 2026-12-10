export interface JwtClaims {
  sub?: string;
  email?: string;
  exp?: number;
  token_use?: string;
}

/**
 * Decodes JWT payload claims without verifying cryptographic signature.
 * Safe for reading client/session display fields (expiration, email);
 * signature verification is enforced by AWS API Gateway Cognito Authorizer.
 */
export function decodeJwtClaims(token: string): JwtClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');

    let json: string;
    if (typeof Buffer !== 'undefined') {
      json = Buffer.from(padded, 'base64').toString('utf8');
    } else {
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    }

    const parsed = JSON.parse(json) as JwtClaims;
    return typeof parsed === 'object' && parsed !== null ? parsed : null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, skewSeconds = 30): boolean {
  const claims = decodeJwtClaims(token);
  if (!claims || typeof claims.exp !== 'number') {
    return true;
  }
  return Date.now() >= (claims.exp - skewSeconds) * 1000;
}
