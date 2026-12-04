import 'server-only';
import { getAccessToken } from './oauth';

export const API_VERSION = process.env.GOOGLE_ADS_API_VERSION?.trim() || 'v26';
const BASE = 'https://googleads.googleapis.com/' + API_VERSION;
export const normalizeCustomerId = (v: string | null | undefined): string => { const n = (v ?? '').replace(/-/g, ''); if (!/^\d{10}$/.test(n)) throw new Error('Identificador de conta Google Ads inválido.'); return n; };

export class AdsApiError extends Error {
  constructor(public kind: 'auth' | 'permission' | 'quota' | 'invalid' | 'transient', public status: number, message: string, public retryAfterSec?: number) { super(message); }
}
/** Traduz a resposta de erro da API em mensagem segura (sem eco de tokens). */
export function classifyError(status: number, body: unknown): AdsApiError {
  const err = (body as { error?: { status?: string; message?: string; details?: Array<{ errors?: Array<{ errorCode?: Record<string, string>; message?: string }> }> } })?.error;
  const code = Object.values(err?.details?.[0]?.errors?.[0]?.errorCode ?? {})[0] ?? err?.status ?? '';
  const msg = (err?.details?.[0]?.errors?.[0]?.message ?? err?.message ?? 'Erro na API do Google Ads').slice(0, 240);
  if (status === 401 || code === 'UNAUTHENTICATED') return new AdsApiError('auth', status, 'Autenticação recusada pelo Google Ads.');
  if (status === 429 || /RESOURCE_(EXHAUSTED|TEMPORARILY_EXHAUSTED)|RATE_EXCEEDED/.test(code)) return new AdsApiError('quota', 429, 'Limite de requisições da API atingido. Tente novamente mais tarde.');
  if (status === 403 || /PERMISSION_DENIED|USER_PERMISSION_DENIED|CUSTOMER_NOT_ENABLED|DEVELOPER_TOKEN|ACCESS/.test(code)) return new AdsApiError('permission', status, 'Sem permissão para esta conta ou nível de acesso da API insuficiente (' + code + ').');
  if (status >= 500) return new AdsApiError('transient', status, 'Instabilidade temporária no Google Ads.');
  return new AdsApiError('invalid', status, msg);
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
export interface CallOptions { loginCustomerId?: string | null; retries?: number; counter?: { requests: number } }
async function call(method: 'GET' | 'POST', path: string, body: unknown, o: CallOptions): Promise<unknown> {
  const retries = o.retries ?? 3;
  let token = await getAccessToken(), refreshed = false;
  for (let attempt = 0; ; attempt++) {
    if (o.counter) o.counter.requests++;
    const res = await fetch(BASE + path, { method, cache: 'no-store', signal: AbortSignal.timeout(60_000), headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', ...(o.loginCustomerId ? { 'login-customer-id': normalizeCustomerId(o.loginCustomerId) } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (res.ok) return data;
    const e = classifyError(res.status, data);
    if (e.kind === 'auth' && !refreshed) { refreshed = true; token = await getAccessToken(true); continue; }
    if ((e.kind === 'transient' || e.kind === 'quota') && attempt < retries) {
      const ra = Number(res.headers.get('retry-after')); await sleep(Math.min(30_000, Number.isFinite(ra) && ra > 0 ? ra * 1000 : 800 * 2 ** attempt)); continue;
    }
    throw e;
  }
}
/** Executa GAQL (somente leitura) via searchStream e devolve todas as linhas. */
export async function gaql(customerId: string, query: string, o: CallOptions = {}): Promise<Array<Record<string, any>>> {
  if (!/^\s*SELECT\b/i.test(query)) throw new Error('Somente consultas SELECT são permitidas.');
  const data = await call('POST', '/customers/' + normalizeCustomerId(customerId) + '/googleAds:searchStream', { query }, o);
  const batches = Array.isArray(data) ? data : [data];
  return batches.flatMap(b => (b as { results?: Array<Record<string, any>> })?.results ?? []);
}
export async function listAccessibleCustomers(o: CallOptions = {}): Promise<string[]> {
  const data = await call('GET', '/customers:listAccessibleCustomers', undefined, o) as { resourceNames?: string[] };
  return (data.resourceNames ?? []).map(r => r.replace('customers/', '')).filter(id => /^\d{10}$/.test(id));
}
