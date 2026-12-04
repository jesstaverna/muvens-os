import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Wallet, Eye, MousePointerClick, Percent, Target, Users, TrendingUp, CircleDollarSign, Link2, Unplug, AlertTriangle, Lightbulb } from 'lucide-react';
import { MetricTile } from './MetricTile';
import { GoogleAdsChart } from './GoogleAdsChart';
import { SyncButton } from './GoogleAdsActions';
import { GoogleAdsCampaign } from './GoogleAdsCampaign';
import { disconnectGoogleAds, linkAccountBrand } from './google-ads-actions';
import { deltaText, deltaTone, money, nf, pctf, STATUS_LABEL } from './google-ads-format';
import { connectionStatus, oauthConfigured } from '@/lib/google-ads/oauth';
import { changePct, parsePeriod, periodRange, type AdsPeriodKey } from '@/lib/google-ads/metrics';
import { getGoogleAdsReport } from '@/lib/google-ads/report';
import { LANDING_LABEL } from '@/lib/google-ads/funnel';
import { dateTimeBR } from '@/lib/format';
import type { InstagramBrand } from '@/lib/instagram/connection';

export interface GoogleAdsParams { gperiod?: string; gsince?: string; guntil?: string; gaccount?: string; gstatus?: string; campaign?: string; ctab?: string; gview?: string }
const MUVENS = '7f12f038-a259-4287-b549-5e5e8c7f6ee9';
const PERIODS: Array<[AdsPeriodKey, string]> = [['today', 'Hoje'], ['yesterday', 'Ontem'], ['7', '7 dias'], ['14', '14 dias'], ['30', '30 dias'], ['90', '90 dias'], ['custom', 'Personalizado']];

export async function GoogleAdsDashboard({ supabase, brand, sp, role }: { supabase: SupabaseClient; brand: InstagramBrand; sp: GoogleAdsParams; role: string }) {
  const isAdmin = role === 'admin', canSync = isAdmin || role === 'trafego';
  const period = parsePeriod(sp.gperiod);
  const range = periodRange(period, 'America/Sao_Paulo', sp.gsince, sp.guntil) ?? periodRange('30')!;
  const customInvalid = period === 'custom' && !periodRange(period, 'America/Sao_Paulo', sp.gsince, sp.guntil);
  const status = sp.gstatus === 'ENABLED' || sp.gstatus === 'PAUSED' ? sp.gstatus : 'all';
  let brandId: string | null = brand === 'muvens' ? MUVENS : null;
  if (brand === 'guria') brandId = (await supabase.from('clients').select('id').ilike('name', '%guria%').limit(1).maybeSingle()).data?.id ?? '00000000-0000-0000-0000-000000000000';
  const [conn, report] = await Promise.all([isAdmin || canSync ? connectionStatus().catch(() => null) : Promise.resolve(null), getGoogleAdsReport(supabase, { brandId, accountId: sp.gaccount || null, campaignStatus: status, from: range.from, to: range.to, prevFrom: range.prevFrom, prevTo: range.prevTo })]);
  const base = '/marketing?brand=' + brand + '&tab=google-ads';
  const qs = (o: Record<string, string | undefined>) => { const m: Record<string, string | undefined> = { gperiod: period === '30' ? undefined : period, gsince: sp.gsince, guntil: sp.guntil, gaccount: sp.gaccount, gstatus: status === 'all' ? undefined : status, gview: sp.gview, ...o }; return base + Object.entries(m).filter(([, v]) => v).map(([k, v]) => '&' + k + '=' + encodeURIComponent(v!)).join(''); };
  const t = report.total, p = report.previousTotal, cur = report.currency;
  const view = sp.gview === 'recomendacoes' ? 'recomendacoes' : sp.gview === 'funil' ? 'funil' : 'campanhas';
  const funnel = report.funnel;
  const tiles: Array<{ label: string; value: string; icon: any; tone: any; hint?: string; delta?: { v: number | null; lower: boolean } }> = t ? [
    { label: 'Investimento', value: money(t.spend, cur), icon: Wallet, tone: 'investimento', delta: { v: changePct(t.spend, p?.spend ?? null), lower: false } },
    { label: 'Impressões', value: nf(t.impressions), icon: Eye, tone: 'alcance', delta: { v: changePct(t.impressions, p?.impressions ?? null), lower: false } },
    { label: 'Cliques', value: nf(t.clicks), icon: MousePointerClick, tone: 'cliques', delta: { v: changePct(t.clicks, p?.clicks ?? null), lower: false } },
    { label: 'CTR', value: pctf(t.ctr), icon: Percent, tone: 'interacoes', delta: { v: changePct(t.ctr, p?.ctr ?? null), lower: false } },
    { label: 'CPC médio', value: money(t.cpc, cur), icon: CircleDollarSign, tone: 'cpl', delta: { v: changePct(t.cpc, p?.cpc ?? null), lower: true } },
    { label: 'CPM', value: money(t.cpm, cur), icon: Eye, tone: 'publicacoes', delta: { v: changePct(t.cpm, p?.cpm ?? null), lower: true } },
    { label: 'Conversões (Google)', value: nf(t.conversions, 1), icon: Target, tone: 'leads', delta: { v: changePct(t.conversions, p?.conversions ?? null), lower: false } },
    { label: 'Taxa de conversão', value: pctf(t.conversionRate), icon: Percent, tone: 'leads', delta: { v: changePct(t.conversionRate, p?.conversionRate ?? null), lower: false } },
    { label: 'Custo por conversão', value: money(t.costPerConversion, cur), icon: CircleDollarSign, tone: 'cpl', delta: { v: changePct(t.costPerConversion, p?.costPerConversion ?? null), lower: true } },
    { label: 'Leads no CRM', value: report.crmAvailable ? nf(funnel?.leads ?? 0) : '—', icon: Users, tone: 'leads', hint: report.crmAvailable ? 'Recebidos pelas landing pages' : 'Sem acesso ao CRM neste perfil' },
    { label: 'Custo por lead real', value: money(funnel?.cpl ?? null, cur), icon: CircleDollarSign, tone: 'cpl', hint: funnel?.cpl == null ? 'Disponível com leads atribuídos' : 'Investimento ÷ leads do CRM' },
    { label: 'Receita atribuída', value: money(funnel?.revenue ?? null, 'BRL'), icon: TrendingUp, tone: 'seguidores', hint: funnel?.revenue == null ? 'Nenhuma venda atribuída ainda' : 'Propostas aceitas de leads Google' },
    { label: 'ROAS', value: funnel?.roi != null && t.spend ? ((funnel.revenue ?? 0) / t.spend).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '×' : '—', icon: TrendingUp, tone: 'seguidores', hint: 'Só com receita e investimento válidos' },
  ] : [];
  return <section className="space-y-5">
    <div className="card flex flex-wrap items-start justify-between gap-3 !p-4">
      <div className="min-w-0"><h3 className="flex items-center gap-2 font-semibold"><Link2 className="h-4 w-4" aria-hidden /> Conexão Google Ads</h3>
        {conn ? <p className="mt-1 text-sm text-muted">{conn.connected ? (conn.status === 'erro' ? <span className="text-danger">Erro na conexão: {conn.lastError ?? 'reconecte a conta.'}</span> : <>Conectado{conn.email ? ' como ' + conn.email : ''} · somente leitura</>) : 'Não conectado.'}{report.lastSyncedAt && <> · Última sincronização: {dateTimeBR(report.lastSyncedAt)}</>}</p> : <p className="mt-1 text-sm text-muted">{report.lastSyncedAt ? 'Última sincronização: ' + dateTimeBR(report.lastSyncedAt) : 'Sem sincronização registrada.'}</p>}
        <p className="mt-1 text-xs text-muted">Nenhuma campanha, lance, orçamento ou anúncio é alterado por este painel.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        {canSync && conn?.connected && <SyncButton />}
        {isAdmin && (conn?.connected ? <><a className="btn btn-sm" href="/api/google-ads/connect">Reconectar</a><form action={disconnectGoogleAds}><button className="btn btn-sm" type="submit"><Unplug className="h-3.5 w-3.5" aria-hidden /> Desconectar</button></form></> : <a className="btn btn-sm btn-primary" href="/api/google-ads/connect">Conectar Google Ads</a>)}
      </div>
    </div>
    {isAdmin && conn && !oauthConfigured() && <p className="card !p-4 text-sm text-warn"><AlertTriangle className="mr-1.5 inline h-4 w-4" aria-hidden />Faltam variáveis no servidor (GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET, GOOGLE_ADS_TOKEN_ENC_KEY). Veja docs/GOOGLE-ADS-CONEXAO.md.</p>}
    {report.state === 'not_connected' && <div className="card text-sm text-muted">Nenhuma conta do Google Ads foi importada. {isAdmin ? 'Conecte a conta para começar; nada é estimado ou simulado.' : 'Peça a um administrador para conectar a conta.'}</div>}
    {report.state === 'no_accounts' && <div className="card text-sm text-muted">Nenhuma conta vinculada a esta marca. {isAdmin ? 'Vincule uma conta abaixo.' : ''}</div>}
    {report.state === 'error' && <div className="card text-sm text-danger">{report.detail}</div>}
    {isAdmin && <AccountLinker supabase={supabase} />}
    {report.state === 'not_synced' && <div className="card text-sm text-muted">Conta encontrada, mas <strong>ainda não sincronizada</strong>. {canSync ? 'Use “Sincronizar agora”.' : 'Aguarde a sincronização automática.'} Os indicadores aparecerão aqui; até lá nenhum valor é exibido.</div>}
    {(report.state === 'ready') && <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" aria-label="Período">{PERIODS.map(([k, l]) => <Link key={k} href={qs({ gperiod: k === '30' ? undefined : k, gsince: k === 'custom' ? sp.gsince : undefined, guntil: k === 'custom' ? sp.guntil : undefined, campaign: undefined })} aria-current={period === k ? 'true' : undefined} className={'rounded-lg border px-3 py-1.5 text-xs font-medium ' + (period === k ? 'border-transparent bg-lime text-black' : 'border-line text-muted hover:text-fg')}>{l}</Link>)}</div>
        <form method="get" action="/marketing" className="flex flex-wrap items-center gap-2 text-xs">
          <input type="hidden" name="brand" value={brand} /><input type="hidden" name="tab" value="google-ads" />
          {period === 'custom' ? <><input type="hidden" name="gperiod" value="custom" /><input className="input !w-auto !py-1.5" type="date" name="gsince" defaultValue={sp.gsince} aria-label="Início" /><input className="input !w-auto !py-1.5" type="date" name="guntil" defaultValue={sp.guntil} aria-label="Fim" /></> : sp.gperiod && <input type="hidden" name="gperiod" value={sp.gperiod} />}
          {report.accounts.length > 1 && <select className="input !w-auto !py-1.5" name="gaccount" defaultValue={sp.gaccount ?? ''} aria-label="Conta"><option value="">Todas as contas</option>{report.accounts.map(a => <option key={a.id} value={a.id}>{a.name ?? a.customer_id}</option>)}</select>}
          <select className="input !w-auto !py-1.5" name="gstatus" defaultValue={status} aria-label="Status da campanha"><option value="all">Todos os status</option><option value="ENABLED">Ativas</option><option value="PAUSED">Pausadas</option></select>
          <button className="btn btn-sm" type="submit">Aplicar</button>
        </form>
      </div>
      <p className="text-xs text-muted">{range.from.split('-').reverse().join('/')} a {range.to.split('-').reverse().join('/')} · comparado a {range.prevFrom.split('-').reverse().join('/')} – {range.prevTo.split('-').reverse().join('/')} · fuso America/Sao_Paulo · moeda {cur ?? 'mista'}{customInvalid && <span className="text-warn"> · intervalo personalizado inválido; exibindo 30 dias</span>}</p>
      {cur !== 'BRL' && <p className="text-xs text-warn">Valores monetários estão na moeda da conta ({cur ?? 'várias'}); custos por lead e ROI do CRM só são calculados para contas em BRL.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{tiles.map(x => <MetricTile key={x.label} label={x.label} icon={x.icon} tone={x.tone} value={x.value} hint={x.delta ? <span className={deltaTone(x.delta.v, x.delta.lower)}>{deltaText(x.delta.v)}</span> : x.hint} />)}</div>
      {t && t.clicks !== null && (t.clicks === 0 && t.impressions === 0) && <p className="text-xs text-muted">Sem impressões no período: indicadores derivados ficam indisponíveis (—), não zerados.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card !p-4"><h3 className="mb-2 text-sm font-semibold">Investimento por dia</h3><GoogleAdsChart data={report.series.map(s => ({ date: s.date, value: s.spend }))} label="Investimento diário" format={v => money(v, cur)} color="rgb(245 158 11)" /></div>
        <div className="card !p-4"><h3 className="mb-2 text-sm font-semibold">Conversões por dia (Google)</h3><GoogleAdsChart data={report.series.map(s => ({ date: s.date, value: s.conversions }))} label="Conversões diárias" format={v => nf(v, 1)} /></div>
      </div>
      <nav className="flex gap-1 border-b border-line" aria-label="Seções do Google Ads">{([['campanhas', 'Campanhas'], ['funil', 'Funil e CRM'], ['recomendacoes', 'Recomendações' + (report.recommendations.length ? ' (' + report.recommendations.length + ')' : '')]] as const).map(([k, l]) => <Link key={k} href={qs({ gview: k === 'campanhas' ? undefined : k, campaign: undefined })} aria-current={view === k ? 'page' : undefined} className={'border-b-2 px-3 py-2 text-sm font-medium ' + (view === k ? 'border-fg' : 'border-transparent text-muted hover:text-fg')}>{l}</Link>)}</nav>
      {view === 'campanhas' && <div className="card overflow-x-auto !p-4">{report.campaigns.length ? <table className="w-full whitespace-nowrap text-sm"><thead className="text-left text-xs text-muted"><tr>{['Campanha', 'Status', 'Investimento', 'Impr.', 'Cliques', 'CTR', 'CPC', 'Conv.', 'Custo/conv.', 'Leads CRM'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>
        {report.campaigns.map(c => <tr key={c.accountId + c.id} className="border-t border-line hover:bg-subtle"><td className="min-w-52 whitespace-normal p-2 font-medium"><Link scroll={false} href={qs({ campaign: c.accountId + '.' + c.id })} className="hover:underline">{c.name}</Link>{c.budgetLimited && <span className="badge ml-2 text-warn">Orçamento limitado</span>}</td><td className="p-2"><span className={'badge ' + (c.status === 'ENABLED' ? 'text-ok' : 'text-muted')}>{STATUS_LABEL[c.status ?? ''] ?? c.status ?? '—'}</span></td><td className="p-2">{money(c.current.spend, cur)}</td><td className="p-2">{nf(c.current.impressions)}</td><td className="p-2">{nf(c.current.clicks)}</td><td className="p-2">{pctf(c.current.ctr)}</td><td className="p-2">{money(c.current.cpc, cur)}</td><td className="p-2">{nf(c.current.conversions, 1)}</td><td className="p-2">{money(c.current.costPerConversion, cur)}</td><td className="p-2">{report.crmAvailable ? nf(c.crmLeads) : '—'}</td></tr>)}
      </tbody></table> : <p className="text-sm text-muted">Nenhuma campanha para os filtros selecionados.</p>}<p className="mt-3 text-xs text-muted">“—” = indisponível no Google ou sem base de cálculo. “0” = zero real retornado pelo Google. Conversões do Google não são o mesmo que leads recebidos no CRM.</p></div>}
      {view === 'funil' && <div className="space-y-3"><div className="card !p-4">{funnel ? <><h3 className="mb-3 text-sm font-semibold">Funil atribuído ao Google Ads</h3><ol className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">{[['Investimento', money(t?.spend ?? null, cur)], ['Cliques', nf(t?.clicks ?? null)], ['Leads (CRM)', nf(funnel.leads)], ['Qualificados', nf(funnel.qualified)], ['Propostas', nf(funnel.proposals)], ['Vendas', nf(funnel.sales)]].map(([l, v]) => <li key={l} className="rounded-xl border border-line p-3"><div className="text-xs text-muted">{l}</div><div className="mt-1 text-lg font-semibold tabular-nums">{v}</div></li>)}</ol>
        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-4"><div><dt className="text-xs text-muted">Receita atribuída</dt><dd className="font-semibold">{money(funnel.revenue, 'BRL')}</dd></div><div><dt className="text-xs text-muted">CPL</dt><dd className="font-semibold">{money(funnel.cpl, cur)}</dd></div><div><dt className="text-xs text-muted">CAC</dt><dd className="font-semibold">{money(funnel.cac, cur)}</dd></div><div><dt className="text-xs text-muted">Retorno (ROI)</dt><dd className="font-semibold">{pctf(funnel.roi)}</dd></div></dl>
        <p className="mt-3 text-xs text-muted">Leads do CRM com GCLID/GBRAID/WBRAID ou utm_source=google (mídia paga), respeitando o consentimento publicitário. Indicadores ficam “—” sem leads, vendas ou receita atribuídos. O período dos leads é a data de criação no CRM.</p></> : <p className="text-sm text-muted">O CRM não está disponível para o seu perfil.</p>}</div>
        {report.byLanding && <div className="card overflow-x-auto !p-4"><h3 className="mb-2 text-sm font-semibold">Por landing page</h3><table className="w-full text-sm"><thead className="text-left text-xs text-muted"><tr>{['Landing page', 'Leads', 'Qualificados', 'Propostas', 'Vendas', 'Receita'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{(Object.keys(LANDING_LABEL) as Array<keyof typeof LANDING_LABEL>).map(k => { const c = report.byLanding![k]; return <tr key={k} className="border-t border-line"><td className="p-2 font-medium">{LANDING_LABEL[k]}</td><td className="p-2">{nf(c.leads)}</td><td className="p-2">{nf(c.qualified)}</td><td className="p-2">{nf(c.proposals)}</td><td className="p-2">{nf(c.sales)}</td><td className="p-2">{money(c.revenue, 'BRL')}</td></tr>; })}</tbody></table></div>}</div>}
      {view === 'recomendacoes' && <div className="card !p-4"><h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="h-4 w-4" aria-hidden /> Recomendações</h3><p className="mb-3 text-xs text-muted">Apenas informativas. Nenhuma alteração é feita automaticamente nas campanhas.</p>{report.recommendations.length ? <ul className="space-y-2">{report.recommendations.map(r => <li key={r.id} className="rounded-xl border border-line p-3"><div className="flex flex-wrap items-center gap-2"><span className={'badge ' + (r.severity === 'alta' ? 'text-danger' : r.severity === 'media' ? 'text-warn' : 'text-muted')}>{r.severity === 'alta' ? 'Prioridade alta' : r.severity === 'media' ? 'Atenção' : 'Informação'}</span><strong className="text-sm">{r.title}</strong>{r.entity && <span className="text-xs text-muted">· {r.entity}</span>}</div><p className="mt-1.5 text-sm text-muted">{r.detail}</p></li>)}</ul> : <p className="text-sm text-muted">Nenhum ponto de atenção identificado com os dados do período.</p>}</div>}
    </>}
    {sp.campaign && <GoogleAdsCampaign supabase={supabase} campaignRef={sp.campaign} ctab={sp.ctab} range={range} currency={cur} closeHref={qs({ campaign: undefined, ctab: undefined })} openHref={qs({ campaign: sp.campaign, ctab: sp.ctab })} recommendations={report.recommendations} />}
  </section>;
}

async function AccountLinker({ supabase }: { supabase: SupabaseClient }) {
  const { data } = await supabase.from('google_ads_accounts').select('id,customer_id,name,brand_id,is_manager').eq('is_manager', false);
  if (!data?.length) return null;
  return <details className="card !p-4"><summary className="cursor-pointer text-sm font-semibold">Contas e marcas</summary><ul className="mt-3 space-y-2">{data.map(a => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{a.name ?? 'Conta'} · <span className="text-muted">{a.customer_id.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3')}</span></span><form action={linkAccountBrand} className="flex items-center gap-2"><input type="hidden" name="account" value={a.id} /><select name="brand" className="input !w-auto !py-1.5 text-xs" defaultValue={a.brand_id === MUVENS ? 'muvens' : a.brand_id ? 'guria' : 'none'}><option value="muvens">Muvens Agência</option><option value="guria">Guria do Design</option><option value="none">Sem marca</option></select><button className="btn btn-sm" type="submit">Vincular</button></form></li>)}</ul></details>;
}
