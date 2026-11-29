import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyChallenge, verifySignature } from './webhook-security';

describe('Meta webhook security', () => {
  const params = new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.verify_token': 'test-verify', 'hub.challenge': '12345' });
  it('echoes challenge only for the configured token and mode', () => {
    expect(verifyChallenge(params, 'test-verify')).toBe('12345');
    expect(verifyChallenge(params, 'wrong')).toBeNull();
    expect(verifyChallenge(params, undefined)).toBeNull();
    const wrongMode = new URLSearchParams(params); wrongMode.set('hub.mode', 'unsubscribe');
    expect(verifyChallenge(wrongMode, 'test-verify')).toBeNull();
  });
  it('validates the original raw body and rejects altered or malformed signatures', () => {
    const raw = Buffer.from('{"object":"instagram","entry":[]}');
    const sig = 'sha256=' + createHmac('sha256', 'app-secret').update(raw).digest('hex');
    expect(verifySignature(raw, sig, 'app-secret')).toBe(true);
    expect(verifySignature(Buffer.concat([raw, Buffer.from(' ')]), sig, 'app-secret')).toBe(false);
    expect(verifySignature(raw, sig, 'wrong')).toBe(false);
    expect(verifySignature(raw, sig, undefined)).toBe(false);
    expect(verifySignature(raw, 'sha256=bad', 'app-secret')).toBe(false);
    expect(verifySignature(raw, null, 'app-secret')).toBe(false);
  });
});
