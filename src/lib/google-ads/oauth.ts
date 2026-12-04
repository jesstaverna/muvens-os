import 'server-only';
import { decryptSecret, encryptSecret } from './crypto';
import { createAdminClient } from '@/lib/supabase/admin';

export const ADS_SCOPE = 'https://www.googleapis.com/auth/adwords';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const clientId = () => process.env.GOOGLE_ADS_CLIENT_ID?.trim();
const clientSecret = () => process.env.GOOGLE_ADS_CLIENT_SECRET?.trim();
export const redirectUri = () => (process.env.GOOGLE_ADS_REDIRECT_URI?.trim() || (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '') + '/api/google-ads/callback');
export function oauthConfigured() { return !!clientId() && !!clientSecret() && !!process.env.GOOGLE_ADS_TOKEN_ENC_KEY; }

export function authorizationUrl(state: string): string {
  const u = new URL(AUTH_URL);
  u.search = new URLSearchParams({ client_id: clientId()!, redirect_uri: redirectUri(), response_type: 'code', scope: ADS_SCOPE + ' openid email', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state }).toString();
  return u.toString();
}
async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(TOKEN_URL, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10_000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId()!, client_secret: clientSecret()!, ...params }) });
  const body = await res.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; scope?: string; id_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) throw new OAuthError(body.error === 'invalid_grant' ? 'invalid_grant' : 'token_error', res.status);
  return body;
}
export class OAuthError extends Error { constructor(public code: 'invalid_grant' | 'token_error', public status: number) { super('OAuth Google: ' + code + ' (HTTP ' + status + ')'); } }

export async function exchangeCode(code: string) {
  const t = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri() });
  let email: string | null = null;
  try { if (t.id_token) email = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString()).email ?? null; } catch { /* e-mail é opcional */ }
  return { accessToken: t.access_token!, refreshToken: t.refresh_token ?? null, scopes: (t.scope ?? '').split(' ').filter(Boolean), email };
}

/** Cache do access token por instância; renova automaticamente 60 s antes de expirar. */
let cached: { token: string; exp: number } | null = null;
export async function getAccessToken(force = false): Promise<string> {
  if (!force && cached && cached.exp - 60_000 > Date.now()) return cached.token;
  const refresh = await getRefreshToken();
  if (!refresh) throw new Error('Google Ads não conectado.');
  try {
    const t = await tokenRequest({ refresh_token: refresh, grant_type: 'refresh_token' });
    cached = { token: t.access_token!, exp: Date.now() + (t.expires_in ?? 3600) * 1000 };
    return cached.token;
  } catch (e) {
    cached = null;
    if (e instanceof OAuthError && e.code === 'invalid_grant') await markConnectionError('Autorização revogada ou expirada. Reconecte a conta Google Ads.');
    throw e;
  }
}
async function getRefreshToken(): Promise<string | null> {
  const env = process.env.GOOGLE_ADS_REFRESH_TOKEN?.trim();
  const db = createAdminClient();
  const { data } = await db.from('google_ads_connections').select('refresh_token_enc').neq('status', 'desconectada').maybeSingle();
  if (data?.refresh_token_enc) return decryptSecret(data.refresh_token_enc);
  return env || null; // alternativa: token em variável de ambiente (ex.: conector de mercado já configurado)
}
export async function saveConnection(input: { refreshToken: string; scopes: string[]; email: string | null; userId: string }) {
  const db = createAdminClient();
  await db.from('google_ads_connections').update({ status: 'desconectada', refresh_token_enc: null, disconnected_at: new Date().toISOString() }).neq('status', 'desconectada');
  const { error } = await db.from('google_ads_connections').insert({ status: 'conectada', google_email: input.email, scopes: input.scopes, refresh_token_enc: encryptSecret(input.refreshToken), connected_by: input.userId });
  if (error) throw new Error('Não foi possível salvar a conexão.');
  cached = null;
}
export async function revokeAndDisconnect() {
  const db = createAdminClient();
  const refresh = await getRefreshToken().catch(() => null);
  if (refresh) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', signal: AbortSignal.timeout(8000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }) }).catch(() => null);
  await db.from('google_ads_connections').update({ status: 'desconectada', refresh_token_enc: null, disconnected_at: new Date().toISOString(), updated_at: new Date().toISOString() }).neq('status', 'desconectada');
  cached = null;
}
export async function markConnectionError(message: string) {
  await createAdminClient().from('google_ads_connections').update({ status: 'erro', last_error: message.slice(0, 300), updated_at: new Date().toISOString() }).neq('status', 'desconectada');
}
export async function connectionStatus() {
  const { data } = await createAdminClient().from('google_ads_connections').select('status,google_email,connected_at,last_error,login_customer_id').neq('status', 'desconectada').maybeSingle();
  const envOnly = !data && !!process.env.GOOGLE_ADS_REFRESH_TOKEN;
  return { connected: !!data || envOnly, source: data ? ('oauth' as const) : envOnly ? ('env' as const) : null, status: data?.status ?? (envOnly ? 'conectada' : 'desconectada'), email: data?.google_email ?? null, connectedAt: data?.connected_at ?? null, lastError: data?.last_error ?? null, loginCustomerId: data?.login_customer_id ?? process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID ?? null };
}
