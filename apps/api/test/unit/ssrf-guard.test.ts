import { describe, it, expect } from 'vitest';
import { isPrivateIpv4, isPrivateIpv6, validateUrlForSsrf, SsrfSecurityError } from '../../src/lib/ssrf-guard.js';

describe('SSRF Guard Unit Tests', () => {
  describe('isPrivateIpv4', () => {
    it('detects loopback addresses (127.0.0.0/8)', () => {
      expect(isPrivateIpv4('127.0.0.1')).toBe(true);
      expect(isPrivateIpv4('127.1.2.3')).toBe(true);
    });

    it('detects AWS IMDS & Link-Local (169.254.0.0/16)', () => {
      expect(isPrivateIpv4('169.254.169.254')).toBe(true);
      expect(isPrivateIpv4('169.254.1.1')).toBe(true);
    });

    it('detects RFC 1918 Class A (10.0.0.0/8)', () => {
      expect(isPrivateIpv4('10.0.0.1')).toBe(true);
      expect(isPrivateIpv4('10.255.255.255')).toBe(true);
    });

    it('detects RFC 1918 Class B (172.16.0.0/12)', () => {
      expect(isPrivateIpv4('172.16.0.1')).toBe(true);
      expect(isPrivateIpv4('172.31.255.255')).toBe(true);
      expect(isPrivateIpv4('172.32.0.1')).toBe(false); // Public
    });

    it('detects RFC 1918 Class C (192.168.0.0/16)', () => {
      expect(isPrivateIpv4('192.168.1.1')).toBe(true);
      expect(isPrivateIpv4('192.168.254.254')).toBe(true);
    });

    it('allows public IPv4 addresses', () => {
      expect(isPrivateIpv4('8.8.8.8')).toBe(false);
      expect(isPrivateIpv4('1.1.1.1')).toBe(false);
      expect(isPrivateIpv4('142.250.190.46')).toBe(false);
    });
  });

  describe('isPrivateIpv6', () => {
    it('detects IPv6 loopback (::1)', () => {
      expect(isPrivateIpv6('::1')).toBe(true);
      expect(isPrivateIpv6('0:0:0:0:0:0:0:1')).toBe(true);
    });

    it('detects IPv6 unique local (fc00::/7)', () => {
      expect(isPrivateIpv6('fc00::1')).toBe(true);
      expect(isPrivateIpv6('fd12:3456:789a::1')).toBe(true);
    });

    it('detects IPv6 link-local (fe80::/10)', () => {
      expect(isPrivateIpv6('fe80::1')).toBe(true);
    });
  });

  describe('validateUrlForSsrf', () => {
    it('throws on non-http(s) protocols', async () => {
      await expect(validateUrlForSsrf('file:///etc/passwd')).rejects.toThrow(SsrfSecurityError);
      await expect(validateUrlForSsrf('gopher://127.0.0.1')).rejects.toThrow(SsrfSecurityError);
      await expect(validateUrlForSsrf('ftp://example.com')).rejects.toThrow(SsrfSecurityError);
    });

    it('throws on direct private IP addresses', async () => {
      await expect(validateUrlForSsrf('http://169.254.169.254/latest/meta-data')).rejects.toThrow(
        SsrfSecurityError
      );
      await expect(validateUrlForSsrf('https://127.0.0.1:8080/admin')).rejects.toThrow(
        SsrfSecurityError
      );
      await expect(validateUrlForSsrf('http://10.0.0.5/api')).rejects.toThrow(SsrfSecurityError);
    });

    it('throws on localhost hostname', async () => {
      await expect(validateUrlForSsrf('http://localhost:3000')).rejects.toThrow(
        SsrfSecurityError
      );
    });
  });
});
