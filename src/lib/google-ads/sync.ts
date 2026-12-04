import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { gaql, listAccessibleCustomers, AdsApiError, type CallOptions } from './client';
import { connectionStatus, markConnectionError } from './oauth';
import { Q } from './queries';
import { dedupe, mapAd, mapAdGroup, mapCampaign, mapConversion, mapCustomer, mapKeyword, mapMetric, mapSearchTerm } from './mappers';
import { MAX_SYNC_BACKFILL_DAYS, todayIn } from './metrics';

const DAY = 86_400_000;
const MUVENS_BRAND_ID = '7f12f038-a259-4287-b549-5e5e8c7f6ee9';
export type SyncTrigger = 'cron' | 'manual' | 'conexao';
export interface SyncResult { ok: boolean; accounts: number; rows: number; requests: number; error?: string }

/** Descobre contas acessíveis (e filhas de contas gerenciadoras) e grava em google_ads_accounts, sem sobrescrever brand_id. */
export async function discoverAccounts(): Promise<number> {
  const db = createAdminClient(), st = await connectionStatus();
  const o: CallOptions = {};
  const ids = await listAccessibleCustomers(o);
  const found = new Map<string, NonNullable<ReturnType<typeof mapCustomer>> & { manager_customer_id?: string }>();
  for (const id of ids) {
    try {
      const rows = await gaql(id, Q.customer, { ...o, loginCustomerId: st.loginCustomerId });
      const c = rows[0] ? mapCustomer(rows[0]) : null; if (c) found.set(c.customer_id, c);
      if (c?.is_manager) for (const r of await gaql(id, Q.managerChildren, { ...o, loginCustomerId: id })) {
        const ch = mapCustomer(r); if (ch && ch.customer_id !== id) found.set(ch.customer_id, { ...ch, manager_customer_id: id });
      }
    } catch (e) { if (e instanceof AdsApiError && e.kind === 'auth') throw e; /* conta sem acesso: ignorada */ }
  }
  for (const a of found.values()) {
    // Upsert sem tocar em brand_id/sync_enabled configurados manualmente.
    const { error } = await db.from('google_ads_accounts').upsert({ ...a, updated_at: new Date().toISOString() }, { onConflict: 'customer_id' });
    if (error) throw new Error('Falha ao gravar contas.');
  }
  // Primeira descoberta com uma única conta anunciante: vincula à Muvens (a conta pode ser reatribuída na tela).
  const advertisers = [...found.values()].filter(a => !a.is_manager);
  if (advertisers.length === 1) await db.from('google_ads_accounts').update({ brand_id: MUVENS_BRAND_ID }).eq('customer_id', advertisers[0].customer_id).is('brand_id', null);
  return found.size;
}

async function upsert(table: string, rows: Array<Record<string, unknown>>, conflict: string): Promise<number> {
  const db = createAdminClient();
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 500), { onConflict: conflict });
    if (error) throw new Error('Falha ao gravar ' + table + ': ' + error.message.slice(0, 120));
  }
  return rows.length;
}
const notNull = <T>(a: Array<T | null>): T[] => a.filter((x): x is T => x !== null);

export async function syncAccount(acc: { id: string; customer_id: string; manager_customer_id: string | null; time_zone: string | null; last_synced_at: string | null }, trigger: SyncTrigger, from: string, to: string, startedBy: string | null = null): Promise<SyncResult> {
  const db = createAdminClient(), counter = { requests: 0 };
  const o: CallOptions = { counter, loginCustomerId: acc.manager_customer_id ?? (await connectionStatus()).loginCustomerId };
  const { data: run } = await db.from('google_ads_sync_runs').insert({ account_id: acc.id, trigger, date_from: from, date_to: to, started_by: startedBy }).select('id').single();
  let rows = 0;
  try {
    const q = (s: string) => gaql(acc.customer_id, s, o);
    rows += await upsert('google_ads_campaigns', notNull((await q(Q.campaigns)).map(r => mapCampaign(acc.id, r))), 'account_id,campaign_id');
    rows += await upsert('google_ads_ad_groups', notNull((await q(Q.adGroups)).map(r => mapAdGroup(acc.id, r))), 'account_id,ad_group_id');
    rows += await upsert('google_ads_ads', notNull((await q(Q.ads)).map(r => mapAd(acc.id, r))), 'account_id,ad_group_id,ad_id');
    rows += await upsert('google_ads_keywords', notNull((await q(Q.keywords)).map(r => mapKeyword(acc.id, r))), 'account_id,ad_group_id,criterion_id');
    const metricKey = ['account_id', 'level', 'entity_id', 'parent_id', 'metric_date'];
    const levels: Array<[Parameters<typeof mapMetric>[1], string]> = [['account', Q.accountDaily(from, to)], ['campaign', Q.campaignDaily(from, to)], ['ad_group', Q.adGroupDaily(from, to)], ['ad', Q.adDaily(from, to)], ['keyword', Q.keywordDaily(from, to)]];
    for (const [level, query] of levels) rows += await upsert('google_ads_metrics_daily', dedupe(notNull((await q(query)).map(r => mapMetric(acc.id, level, r))), metricKey), metricKey.join(','));
    rows += await upsert('google_ads_conversions_daily', dedupe(notNull((await q(Q.conversionsByAction(from, to))).map(r => mapConversion(acc.id, r))), ['account_id', 'campaign_id', 'conversion_action', 'metric_date']), 'account_id,campaign_id,conversion_action,metric_date');
    const tk = ['account_id', 'campaign_id', 'ad_group_id', 'search_term', 'metric_date'];
    rows += await upsert('google_ads_search_terms_daily', dedupe(notNull((await q(Q.searchTerms(from, to))).map(r => mapSearchTerm(acc.id, r))), tk), tk.join(','));
    const now = new Date().toISOString();
    await db.from('google_ads_accounts').update({ last_synced_at: now, updated_at: now }).eq('id', acc.id);
    if (run) await db.from('google_ads_sync_runs').update({ status: 'sucesso', rows_upserted: rows, requests: counter.requests, finished_at: now }).eq('id', run.id);
    return { ok: true, accounts: 1, rows, requests: counter.requests };
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 280) : 'Erro desconhecido';
    if (run) await db.from('google_ads_sync_runs').update({ status: rows > 0 ? 'parcial' : 'erro', rows_upserted: rows, requests: counter.requests, error: msg, finished_at: new Date().toISOString() }).eq('id', run.id);
    if (e instanceof AdsApiError && e.kind === 'auth') await markConnectionError(msg);
    return { ok: false, accounts: 1, rows, requests: counter.requests, error: msg };
  }
}

/** Janela padrão: 30 dias (reconcilia atrasos de conversão); primeira vez ou "conexão": 90 dias. */
export function syncWindow(firstTime: boolean, tz = 'America/Sao_Paulo', now = new Date()) {
  const today = todayIn(tz, now), t = Date.parse(today + 'T00:00:00Z');
  const days = firstTime ? MAX_SYNC_BACKFILL_DAYS : 30;
  return { from: new Date(t - days * DAY).toISOString().slice(0, 10), to: today };
}
export async function syncAll(trigger: SyncTrigger, startedBy: string | null = null): Promise<SyncResult> {
  const db = createAdminClient();
  const st = await connectionStatus();
  if (!st.connected) return { ok: false, accounts: 0, rows: 0, requests: 0, error: 'Google Ads não conectado.' };
  try { await discoverAccounts(); } catch (e) { return { ok: false, accounts: 0, rows: 0, requests: 0, error: e instanceof Error ? e.message : 'Falha ao listar contas.' }; }
  const { data: accounts } = await db.from('google_ads_accounts').select('id,customer_id,manager_customer_id,time_zone,last_synced_at,is_manager').eq('sync_enabled', true).eq('is_manager', false);
  const total: SyncResult = { ok: true, accounts: 0, rows: 0, requests: 0 };
  for (const a of accounts ?? []) {
    const w = syncWindow(trigger === 'conexao' || !a.last_synced_at, a.time_zone ?? undefined);
    const r = await syncAccount(a, trigger, w.from, w.to, startedBy);
    total.accounts++; total.rows += r.rows; total.requests += r.requests;
    if (!r.ok) { total.ok = false; total.error = r.error; }
  }
  return total;
}
