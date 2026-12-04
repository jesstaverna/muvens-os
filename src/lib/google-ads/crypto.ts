import 'server-only';
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Chave de 32 bytes (base64) exclusiva do servidor: GOOGLE_ADS_TOKEN_ENC_KEY (ex.: openssl rand -base64 32). */
function key(): Buffer {
  const raw = process.env.GOOGLE_ADS_TOKEN_ENC_KEY;
  const k = raw ? Buffer.from(raw, 'base64') : null;
  if (!k || k.length !== 32) throw new Error('GOOGLE_ADS_TOKEN_ENC_KEY ausente ou inválida (32 bytes em base64).');
  return k;
}
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.');
}
export function decryptSecret(blob: string): string {
  const [v, iv, tag, enc] = blob.split('.');
  if (v !== 'v1' || !iv || !tag || !enc) throw new Error('Formato de segredo inválido.');
  const d = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
}
/** State OAuth assinado (anti-CSRF): userId.nonce.exp.assinatura. */
export function signState(userId: string, now = Date.now()): { state: string; nonce: string } {
  const nonce = randomBytes(16).toString('hex'), exp = now + 10 * 60_000;
  const body = [userId, nonce, exp].join('.');
  return { state: body + '.' + createHmac('sha256', key()).update(body).digest('hex'), nonce };
}
export function verifyState(state: string, userId: string, nonceCookie: string | undefined, now = Date.now()): boolean {
  const p = state.split('.');
  if (p.length !== 4 || !nonceCookie) return false;
  const [uid, nonce, exp, sig] = p;
  const good = createHmac('sha256', key()).update([uid, nonce, exp].join('.')).digest('hex');
  const a = Buffer.from(sig), b = Buffer.from(good);
  return a.length === b.length && timingSafeEqual(a, b) && uid === userId && nonce === nonceCookie && Number(exp) > now;
}
