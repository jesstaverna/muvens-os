import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getGoogleAdsReport } from './report';
import { changePct } from './metrics';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
const MUVENS = '7f12f038-a259-4287-b549-5e5e8c7f6ee9';
const money = (v: number | null, cur: string | null) => v === null ? 'Indisponível' : v.toLocaleString('pt-BR', { style: 'currency', currency: cur ?? 'BRL' });
const num = (v: number | null, d = 0) => v === null ? 'Indisponível' : v.toLocaleString('pt-BR', { maximumFractionDigits: d });
const delta = (a: number | null, b: number | null, lower = false) => { const c = changePct(a, b); if (c === null) return ''; const good = (c > 0) !== lower; return '<span style="font-size:11px;color:' + (Math.abs(c) < .5 ? '#606060' : good ? '#166534' : '#b42318') + '"> ' + (c > 0 ? '↑ +' : '↓ ') + c.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%</span>'; };

/** Bloco HTML do Google Ads para os relatórios diário/semanal/mensal. Nunca inventa valores: sem dados, explica o motivo. */
export async function googleAdsEmailSection(p: { from: string; to: string; prevFrom: string; prevTo: string }): Promise<string> {
  const h = '<h2 style="font-size:19px;letter-spacing:-.4px;margin:30px 0 10px;border-top:2px solid #151810;padding-top:15px">Google Ads</h2>';
  try {
    const r = await getGoogleAdsReport(createAdminClient(), { brandId: MUVENS, campaignStatus: 'all', ...p });
    if (r.state !== 'ready' || !r.total || !r.previousTotal) return h + '<p style="font-size:13px;color:#555">' + (r.state === 'not_synced' ? 'Conta conectada, ainda sem sincronização.' : r.state === 'error' ? 'Não foi possível consultar os dados do Google Ads.' : 'Google Ads ainda não conectado.') + '</p>';
    const t = r.total, q = r.previousTotal, cur = r.currency, f = r.funnel;
    const row = (l: string, v: string, d = '') => '<tr><td style="padding:10px 0;border-bottom:1px solid #ededed;color:#444">' + esc(l) + '</td><td align="right" style="padding:10px 0;border-bottom:1px solid #ededed;font-weight:bold">' + esc(v) + d + '</td></tr>';
    const camps = r.campaigns.filter(c => (c.current.spend ?? 0) > 0).slice(0, 5).map(c => '<tr><td style="padding:8px 0;border-bottom:1px solid #ededed;font-size:13px">' + esc(c.name) + '</td><td align="right" style="padding:8px 0;border-bottom:1px solid #ededed;font-size:12px;color:#555">' + esc(money(c.current.spend, cur)) + ' · ' + esc(num(c.current.clicks)) + ' cliques · ' + esc(num(c.current.conversions, 1)) + ' conv.</td></tr>').join('');
    const tips = r.recommendations.filter(x => x.severity !== 'info').slice(0, 3).map(x => '<li style="margin:6px 0;font-size:13px"><strong>' + esc(x.title) + '</strong>' + (x.entity ? ' · ' + esc(x.entity) : '') + '<br><span style="color:#555">' + esc(x.detail) + '</span></li>').join('');
    return h + '<table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px">'
      + row('Investimento', money(t.spend, cur), delta(t.spend, q.spend)) + row('Cliques', num(t.clicks), delta(t.clicks, q.clicks)) + row('CTR', t.ctr === null ? 'Indisponível' : num(t.ctr, 2) + '%') + row('CPC médio', money(t.cpc, cur), delta(t.cpc, q.cpc, true))
      + row('Conversões (Google)', num(t.conversions, 1), delta(t.conversions, q.conversions)) + row('Leads registrados no CRM', r.crmAvailable ? num(f?.leads ?? 0) : 'Indisponível') + row('Custo por lead real (CPL)', money(f?.cpl ?? null, cur)) + '</table>'
      + (camps ? '<h3 style="font-size:15px;margin:18px 0 6px">Principais campanhas</h3><table width="100%" cellspacing="0" cellpadding="0">' + camps + '</table>' : '')
      + (tips ? '<h3 style="font-size:15px;margin:18px 0 6px">Oportunidades de melhoria</h3><ul style="padding-left:18px;margin:0">' + tips + '</ul>' : '')
      + '<p style="font-size:11px;color:#666">Conversões do Google não equivalem aos leads do CRM. Recomendações são informativas; nada é alterado nas campanhas. <a style="color:#455500" href="https://muvens-os.vercel.app/marketing?brand=muvens&tab=google-ads">Abrir painel →</a></p>';
  } catch { return h + '<p style="font-size:13px;color:#555">Dados do Google Ads indisponíveis neste relatório.</p>'; }
}
