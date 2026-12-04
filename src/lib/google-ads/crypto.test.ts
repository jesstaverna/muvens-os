import { beforeAll, describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, signState, verifyState } from './crypto';
beforeAll(() => { process.env.GOOGLE_ADS_TOKEN_ENC_KEY = Buffer.alloc(32, 7).toString('base64'); });
describe('criptografia do refresh token', () => {
  it('cifra e decifra sem expor o texto', () => {
    const c = encryptSecret('1//refresh-token');
    expect(c).not.toContain('refresh'); expect(decryptSecret(c)).toBe('1//refresh-token');
    expect(encryptSecret('1//refresh-token')).not.toBe(c);
  });
  it('detecta adulteração', () => { const c = encryptSecret('x').split('.'); c[3] = Buffer.from('zzzz').toString('base64'); expect(() => decryptSecret(c.join('.'))).toThrow(); });
  it('exige chave válida', () => { const k = process.env.GOOGLE_ADS_TOKEN_ENC_KEY; process.env.GOOGLE_ADS_TOKEN_ENC_KEY = 'curta'; expect(() => encryptSecret('x')).toThrow(); process.env.GOOGLE_ADS_TOKEN_ENC_KEY = k; });
});
describe('state OAuth (anti-CSRF)', () => {
  it('aceita state válido do mesmo usuário e nonce', () => { const { state, nonce } = signState('u1'); expect(verifyState(state, 'u1', nonce)).toBe(true); });
  it('rejeita outro usuário, nonce, adulteração e expiração', () => {
    const now = Date.now(), { state, nonce } = signState('u1', now);
    expect(verifyState(state, 'u2', nonce)).toBe(false); expect(verifyState(state, 'u1', 'outro')).toBe(false); expect(verifyState(state, 'u1', undefined)).toBe(false);
    expect(verifyState(state.slice(0, -2) + 'aa', 'u1', nonce)).toBe(false); expect(verifyState(state, 'u1', nonce, now + 11 * 60_000)).toBe(false);
  });
});
