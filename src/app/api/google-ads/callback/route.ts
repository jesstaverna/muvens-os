import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { verifyState } from '@/lib/google-ads/crypto';
import { exchangeCode, saveConnection } from '@/lib/google-ads/oauth';
import { syncAll } from '@/lib/google-ads/sync';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
const back = (req: NextRequest, kind: 'ok' | 'err', msg: string) => { const r = NextResponse.redirect(new URL('/marketing?tab=google-ads&' + kind + '=' + encodeURIComponent(msg), req.url)); r.cookies.delete({ name: 'gads_oauth', path: '/api/google-ads' }); return r; };
export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s || !s.profile.active || s.profile.role !== 'admin') return NextResponse.redirect(new URL('/login', req.url));
  const p = req.nextUrl.searchParams;
  if (p.get('error')) return back(req, 'err', 'Autorização não concedida no Google.');
  const code = p.get('code'), state = p.get('state');
  if (!code || !state || !verifyState(state, s.profile.id, req.cookies.get('gads_oauth')?.value)) return back(req, 'err', 'Sessão de autorização inválida ou expirada. Tente conectar novamente.');
  try {
    const t = await exchangeCode(code);
    if (!t.scopes.some(x => x.endsWith('/auth/adwords'))) return back(req, 'err', 'A permissão do Google Ads não foi concedida.');
    if (!t.refreshToken) return back(req, 'err', 'O Google não devolveu autorização offline. Remova o acesso do app em myaccount.google.com/permissions e conecte de novo.');
    await saveConnection({ refreshToken: t.refreshToken, scopes: t.scopes, email: t.email, userId: s.profile.id });
    const r = await syncAll('conexao', s.profile.id);
    return back(req, r.ok ? 'ok' : 'err', r.ok ? 'Google Ads conectado e sincronizado.' : 'Conectado, mas a primeira sincronização falhou: ' + (r.error ?? 'erro'));
  } catch { return back(req, 'err', 'Não foi possível concluir a conexão com o Google.'); }
}
