import { describe, it, expect, vi, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import type * as tls from 'node:tls';

vi.mock('../../src/lib/ssrf-guard.js', () => ({
  validateUrlForSsrf: vi.fn().mockResolvedValue('93.184.216.34'),
}));

const mockHttpRequest = vi.fn();
const mockHttpsRequest = vi.fn();

vi.mock('node:http', () => ({
  request: (...args: unknown[]) => mockHttpRequest(...args),
}));

vi.mock('node:https', () => ({
  request: (...args: unknown[]) => mockHttpsRequest(...args),
}));

import { executeHttpProbe, extractTlsInspection } from '../../src/lib/http-probe.js';

describe('http-probe timing and TLS inspection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockHttpRequest.mockReset();
    mockHttpsRequest.mockReset();
  });

  it('extracts issuer, expiry days remaining, TLS protocol, and ALPN from TLSSocket', () => {
    const futureDate = new Date(Date.now() + 45 * 86_400_000).toUTCString();
    const fakeSocket = {
      authorized: true,
      alpnProtocol: 'h2',
      getProtocol: () => 'TLSv1.3',
      getPeerCertificate: () => ({
        issuer: { O: "Let's Encrypt", CN: 'R11' },
        valid_to: futureDate,
      }),
    } as unknown as tls.TLSSocket;

    const tlsInfo = extractTlsInspection(fakeSocket);
    expect(tlsInfo).toBeDefined();
    expect(tlsInfo?.issuer).toBe("Let's Encrypt");
    expect(tlsInfo?.tlsVersion).toBe('TLSv1.3');
    expect(tlsInfo?.alpn).toBe('h2');
    expect(tlsInfo?.healthy).toBe(true);
    expect(tlsInfo?.validDaysRemaining).toBeGreaterThanOrEqual(44);
  });

  it('marks expired certificates unhealthy', () => {
    const pastDate = new Date(Date.now() - 2 * 86_400_000).toUTCString();
    const expiredSocket = {
      authorized: false,
      alpnProtocol: false,
      getProtocol: () => 'TLSv1.2',
      getPeerCertificate: () => ({
        issuer: { CN: 'Expired Leaf Authority' },
        valid_to: pastDate,
      }),
    } as unknown as tls.TLSSocket;

    const tlsInfo = extractTlsInspection(expiredSocket);
    expect(tlsInfo?.healthy).toBe(false);
    expect(tlsInfo?.validDaysRemaining).toBeLessThanOrEqual(0);
    expect(tlsInfo?.alpn).toBe('http/1.1');
  });

  it('measures socket phase timings (dns, tcp, tls, ttfb) and enforces ALPN http/1.1 for HTTPS', async () => {
    const futureDate = new Date(Date.now() + 120 * 86_400_000).toUTCString();
    mockHttpsRequest.mockImplementation((opts: { ALPNProtocols?: string[] }) => {
      expect(opts.ALPNProtocols).toEqual(['http/1.1']);
      const req = new EventEmitter() as EventEmitter & {
        end: () => void;
        destroy: (err?: Error) => void;
      };
      req.destroy = () => {};
      req.end = () => {
        const socket = new EventEmitter() as EventEmitter & Partial<tls.TLSSocket>;
        socket.authorized = true;
        socket.alpnProtocol = 'h2';
        socket.getProtocol = () => 'TLSv1.3';
        socket.getPeerCertificate = (() => ({
          issuer: { O: 'Amazon Trust Services', CN: 'Amazon RSA 2048 M02' },
          valid_to: futureDate,
        })) as unknown as tls.TLSSocket['getPeerCertificate'];

        req.emit('socket', socket);
        setTimeout(() => socket.emit('connect'), 5);
        setTimeout(() => socket.emit('secureConnect'), 12);
        setTimeout(() => {
          const res = new EventEmitter() as EventEmitter & {
            statusCode: number;
            statusMessage: string;
            resume: () => void;
          };
          res.statusCode = 200;
          res.statusMessage = 'OK';
          res.resume = () => {};
          req.emit('response', res);
        }, 20);
      };
      return req;
    });

    const originalFetch = globalThis.fetch;
    vi.stubGlobal('fetch', undefined);

    try {
      const result = await executeHttpProbe({
        url: 'https://api.example.com/health',
        method: 'GET',
        timeoutMs: 3000,
      });

      expect(result.errorReason).toBeUndefined();
      expect(result.status).toBe('UP');
      expect(result.statusCode).toBe(200);
      expect(result.timing).toBeDefined();
      expect(result.timing?.dnsMs).toBeGreaterThanOrEqual(0);
      expect(result.timing?.tcpMs).toBeGreaterThanOrEqual(0);
      expect(result.timing?.tlsMs).toBeGreaterThanOrEqual(0);
      expect(result.timing?.ttfbMs).toBeGreaterThanOrEqual(0);
      expect(result.tls?.issuer).toBe('Amazon Trust Services');
      expect(result.tls?.tlsVersion).toBe('TLSv1.3');
      expect(result.tls?.alpn).toBe('h2');
      expect(result.tls?.healthy).toBe(true);
    } finally {
      vi.stubGlobal('fetch', originalFetch);
    }
  });
});
