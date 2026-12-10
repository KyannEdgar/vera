import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedProxyPath } from './proxy-path';

describe('Next.js API proxy path allowlist', () => {
  it('allows v1, incidents, and alerts endpoints', () => {
    assert.equal(isAllowedProxyPath(['v1', 'monitors']), true);
    assert.equal(isAllowedProxyPath(['v1', 'account']), true);
    assert.equal(isAllowedProxyPath(['v1', 'incidents']), true);
    assert.equal(isAllowedProxyPath(['v1', 'alerts']), true);
    assert.equal(isAllowedProxyPath(['incidents']), true);
    assert.equal(isAllowedProxyPath(['incidents', 'INC-123']), true);
    assert.equal(isAllowedProxyPath(['alerts']), true);
  });

  it('rejects empty, traversal, and non-API paths', () => {
    assert.equal(isAllowedProxyPath([]), false);
    assert.equal(isAllowedProxyPath(['..', 'etc', 'passwd']), false);
    assert.equal(isAllowedProxyPath(['v1', '..', 'secrets']), false);
    assert.equal(isAllowedProxyPath(['admin', 'users']), false);
    assert.equal(isAllowedProxyPath(['incidents-fake']), false);
  });
});
