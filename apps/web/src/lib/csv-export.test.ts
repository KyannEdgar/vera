import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, serializeCsv } from './csv-export';

describe('CSV export formula injection protection', () => {
  it('prefixes formula triggers with a single quote', () => {
    assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
    assert.equal(escapeCsvCell('+1+1'), `'+1+1`);
    assert.equal(escapeCsvCell('-2+3'), `'-2+3`);
    assert.equal(escapeCsvCell('@SUM(A1:A2)'), `'@SUM(A1:A2)`);
    assert.equal(escapeCsvCell('\t=1'), `'\t=1`);
    assert.equal(escapeCsvCell('  =HYPERLINK("http://evil")'), `"'  =HYPERLINK(""http://evil"")"`);
    assert.equal(escapeCsvCell('\r=1'), `"\'\r=1"`);
  });

  it('preserves safe plain values and standard RFC-4180 quoting', () => {
    assert.equal(escapeCsvCell('UP'), 'UP');
    assert.equal(escapeCsvCell(200), '200');
    assert.equal(escapeCsvCell(null), '');
    assert.equal(escapeCsvCell(undefined), '');
    assert.equal(escapeCsvCell('hello, world'), '"hello, world"');

    const csv = serializeCsv(['name', 'reason'], [
      ['Primary API', '=1+1'],
      ['Secondary', 'HTTP 503, upstream timeout'],
    ]);
    assert.equal(csv, "name,reason\r\nPrimary API,'=1+1\r\nSecondary,\"HTTP 503, upstream timeout\"");
  });
});
