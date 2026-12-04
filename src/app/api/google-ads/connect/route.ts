import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { signState } from '@/lib/google-ads/crypto';
import { authorizationUrl, oauthConfigured } from '@/lib/google-ads/oauth';
export const dynamic = 'force-dynamic';
const back = (req: Request, kind: 'ok' | 'err', msg: string) => NextResponse.redirect(new URL('/marketing?tab=google-ads&' + kind + '=' + encodeURIComponent(msg), req.url));
/** Inicia o OAuth 2.0. Somente administradores ativos. */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s || !s.profile.active || s.profile.role !== 'admin') return NextResponse.redirect(new URL('/login', req.url));
  if (!oauthConfigured()) return back(req, 'err', 'Credenciais OAuth do Google Ads ainda não configuradas no servidor.');
  const { state, nonce } = signState(s.profile.id);
  const res = NextResponse.redirect(authorizationUrl(state));
  res.cookies.set('gads_oauth', nonce, { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/google-ads', maxAge: 600 });
  return res;
}
