import { NextResponse, type NextRequest } from 'next/server';
import { verifyChallenge, verifySignature } from '@/lib/instagram/webhook-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const maxBytes = 512 * 1024;

export async function GET(request: NextRequest) {
  const challenge = verifyChallenge(request.nextUrl.searchParams, process.env.META_WEBHOOK_VERIFY_TOKEN);
  if (challenge === null) return new NextResponse('Forbidden', { status: 403 });
  return new NextResponse(challenge, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const secret = process.env.META_APP_SECRET;
  if (!secret) return new NextResponse('Unavailable', { status: 503 });
  const signature = request.headers.get('x-hub-signature-256');
  if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return new NextResponse('Forbidden', { status: 403 });
  const reader = request.body?.getReader();
  if (!reader) return new NextResponse('Bad request', { status: 400 });
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return new NextResponse('Payload too large', { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return new NextResponse('Bad request', { status: 400 });
  } finally {
    reader.releaseLock();
  }
  const raw = Buffer.concat(chunks);
  if (!verifySignature(raw, signature, secret)) return new NextResponse('Forbidden', { status: 403 });
  // Phase 1 only: handshake/security, not an event consumer.
  // Never acknowledge a signed delivery until durable storage is implemented.
  // Do not enable subscriptions while POST intentionally returns 503.
  return new NextResponse('Event processing not enabled', { status: 503 });
}
