import { executeHttpProbe } from '../lib/http-probe.js';

async function runLocalProbe(url: string) {
  console.log(`\n======================================================`);
  console.log(`Vera Unified Probe Engine: Testing "${url}"`);
  console.log(`======================================================\n`);

  const result = await executeHttpProbe({ url, method: 'GET', timeoutMs: 8000 });

  console.log(`  Status:      ${result.status === 'UP' ? 'UP' : 'DOWN'}`);
  console.log(`  HTTP Code:   ${result.statusCode ?? 'N/A'}`);
  console.log(`  Total Time:  ${result.latencyMs} ms`);
  if (result.errorReason) {
    console.log(`  Error:       ${result.errorReason}`);
  }
  if (result.timing) {
    console.log(
      `  Timing:      dns=${result.timing.dnsMs}ms tcp=${result.timing.tcpMs}ms tls=${result.timing.tlsMs}ms ttfb=${result.timing.ttfbMs}ms`
    );
  }
  if (result.tls) {
    console.log(
      `  TLS:         issuer="${result.tls.issuer}" version=${result.tls.tlsVersion} alpn=${result.tls.alpn} validDaysRemaining=${result.tls.validDaysRemaining} healthy=${result.tls.healthy}`
    );
  }
  console.log(`\n======================================================\n`);
}

const targetUrl = process.argv[2] || 'https://google.com';
void runLocalProbe(targetUrl);
