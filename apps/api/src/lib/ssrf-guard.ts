import * as dns from 'node:dns/promises';
import * as net from 'node:net';

export class SsrfSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SsrfSecurityError';
  }
}

/**
 * Checks if an IPv4 address is in a private, loopback, or cloud-metadata range.
 */
export function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true; // Treat malformed as unsafe
  }

  const [a, b] = parts;

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;

  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;

  // 10.0.0.0/8 (RFC 1918 Private)
  if (a === 10) return true;

  // 172.16.0.0/12 (RFC 1918 Private: 172.16.0.0 - 172.31.255.255)
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;

  // 192.168.0.0/16 (RFC 1918 Private)
  if (a === 192 && b === 168) return true;

  // 169.254.0.0/16 (Link-Local & AWS IMDS 169.254.169.254)
  if (a === 169 && b === 254) return true;

  // 100.64.0.0/10 (Carrier-Grade NAT: 100.64.0.0 - 100.127.255.255)
  if (a === 100 && b !== undefined && b >= 64 && b <= 127) return true;

  // 255.255.255.255/32 (Broadcast)
  if (parts[0] === 255 && parts[1] === 255 && parts[2] === 255 && parts[3] === 255) return true;

  return false;
}

/**
 * Checks if an IPv6 address is in a private, loopback, or link-local range.
 */
export function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();

  // ::1 (Loopback)
  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1') return true;

  // :: (Unspecified)
  if (normalized === '::' || normalized === '0:0:0:0:0:0:0:0') return true;

  // fe80::/10 (Link-Local)
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true;
  }

  // fc00::/7 (Unique Local Address - ULA)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }

  // IPv4-mapped IPv6 (::ffff:192.168.1.1 or ::ffff:c0a8:0101)
  if (normalized.includes('::ffff:')) {
    const ipv4Part = normalized.split('::ffff:')[1];
    if (ipv4Part && net.isIPv4(ipv4Part)) {
      return isPrivateIpv4(ipv4Part);
    }
    return true;
  }

  return false;
}

/**
 * Resolves all IP addresses for a URL and verifies none point to internal/private infrastructure.
 */
export async function validateUrlForSsrf(targetUrl: string): Promise<string> {
  const parsed = new URL(targetUrl);

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SsrfSecurityError(`Forbidden protocol: ${parsed.protocol}. Only http: and https: are allowed.`);
  }

  const hostname = parsed.hostname;

  // Direct IP address validation
  if (net.isIPv4(hostname)) {
    if (isPrivateIpv4(hostname)) {
      throw new SsrfSecurityError(`Direct private IPv4 address rejected: ${hostname}`);
    }
    return hostname;
  }

  if (net.isIPv6(hostname)) {
    if (isPrivateIpv6(hostname)) {
      throw new SsrfSecurityError(`Direct private IPv6 address rejected: ${hostname}`);
    }
    return hostname;
  }

  // Resolve DNS to verify all returned IPs
  const addresses = await dns.lookup(hostname, { all: true });

  if (!addresses || addresses.length === 0) {
    throw new SsrfSecurityError(`DNS resolution returned no addresses for hostname: ${hostname}`);
  }

  for (const record of addresses) {
    if (record.family === 4 && isPrivateIpv4(record.address)) {
      throw new SsrfSecurityError(
        `Hostname ${hostname} resolved to forbidden private IPv4 address: ${record.address}`
      );
    }
    if (record.family === 6 && isPrivateIpv6(record.address)) {
      throw new SsrfSecurityError(
        `Hostname ${hostname} resolved to forbidden private IPv6 address: ${record.address}`
      );
    }
  }

  const firstAddress = addresses[0];
  if (!firstAddress) {
    throw new SsrfSecurityError(`DNS resolution failed for hostname: ${hostname}`);
  }
  return firstAddress.address;
}
