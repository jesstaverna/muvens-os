import { createHmac, timingSafeEqual } from 'node:crypto';

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function verifyChallenge(params: URLSearchParams, verifyToken: string | undefined): string | null {
  const token = params.get('hub.verify_token'), challenge = params.get('hub.challenge');
  if (!verifyToken || !token || !challenge || params.get('hub.mode') !== 'subscribe' || !safeEqual(token, verifyToken)) return null;
  return challenge;
}

export function verifySignature(raw: Uint8Array, signature: string | null, appSecret: string | undefined): boolean {
  if (!appSecret || !signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', appSecret).update(raw).digest('hex');
  return safeEqual(signature.slice(7).toLowerCase(), expected);
}
