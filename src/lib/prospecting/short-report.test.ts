import { describe, expect, it } from 'vitest';
import { shortReportCode, reportPrefix, reportSharePath } from './short-report';
describe('short report links', () => {
  const token = '123456789abc4def8123456789abcdef0'.slice(0,32).repeat(2);
  it('encodes a canonical 22-character prefix', () => {
    const code = shortReportCode(token)!;
    expect(code).toHaveLength(22);
    expect(code).toBe(Buffer.from(token.slice(0,32),'hex').toString('base64url'));
    expect(reportPrefix(code)).toBe(token.slice(0,32));
    expect(reportSharePath(token)).toBe('/d/'+code);
  });
  it('rejects invalid or noncanonical input', () => {
    expect(shortReportCode('bad')).toBeNull();
    expect(reportPrefix('A'.repeat(21)+'B')).toBeNull();
    expect(reportPrefix('A'.repeat(21))).toBeNull();
    expect(reportPrefix('../bad')).toBeNull();
  });
});
