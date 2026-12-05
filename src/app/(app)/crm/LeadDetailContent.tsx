import {CommercialEmailComposer} from '@/components/CommercialEmailComposer';
import { appUrl } from '@/lib/app-url';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireModule } from '@/lib/session';
import { PageHeader, Field, Empty } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { LeadForm } from './LeadForm';
import { addInteraction,addInteractionInline,addReminder,addReminderInline,completeReminder,completeReminderInline,updateLead,updateLeadInline,deleteLead,saveGmnDiagnostic,generateSiteDiagnostic,type InlineLeadActionResult } from './actions';
import {ModalActionForm} from './ModalActionForm';
import type {ReactNode} from 'react';
import { dateTimeBR, money } from '@/lib/format';
import { PROPOSAL_STATUS } from '@/lib/domain';
import { AREAS, CONTATO, DECISOR, INVEST, PRAZO } from '@/lib/leads/qualify';
import { CopyButton } from '@/components/ClientButtons';
import { SERVICE_LABEL } from '@/lib/proposal-templates';
import { FormOriginTag, formOrigin, FORM_ORIGIN_LABELS } from '@/components/FormOriginTag';
import { creativeLabel } from '@/lib/leads/attribution';
import { LinkButton } from '@/components/LinkButton';
import { reportSharePath } from '@/lib/prospecting/short-report';
import { approachMessage, whatsappLink } from '@/lib/meta/lead-ads';

/** Server-side wrapper: traditional page redirects, modal stays in place. */
function CRMForm({
  embedded,action,inlineAction,children,className
}:{
  embedded:boolean;
  action:(fd:FormData)=>Promise<void>;
  inlineAction:(fd:FormData)=>Promise<InlineLeadActionResult>;
  children:ReactNode;className?:string;
}){
  return embedded
    ?<ModalActionForm action={inlineAction} className={className}>{children}</ModalActionForm>
    :<form action={action} className={className}>{children}</form>;
}

const KIND: Record<string, string> = { nota: 'Nota', ligacao: 'Ligação', whatsapp: 'WhatsApp', email: 'E-mail', reuniao: 'Reunião', sistema: 'Sistema' };

export async function LeadDetailContent({ params,embedded=false }: { params: Promise<{ id: string }>;embedded?:boolean }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireModule('crm');
  const [{ data: lead }, { data: stages }, { data: owners }, { data: inter }, { data: rem }, { data: props }, { data: reports, error: reportError }, { data: qual }] = await Promise.all([
    supabase.from('leads').select('*, pipeline_stages(name, kind)').eq('id', id).maybeSingle(),
    supabase.from('pipeline_stages').select('id, name').eq('active', true).order('position'),
    supabase.from('profiles').select('id, full_name').in('role', ['admin', 'comercial']).eq('active', true),
    supabase.from('lead_interactions').select('id, kind, content, created_at, profiles(full_name)').eq('lead_id', id).order('created_at', { ascending: false }),
    supabase.from('lead_reminders').select('id, title, due_at, done_at').eq('lead_id', id).order('due_at'),
    supabase.from('proposals').select('id, number, title, status, total_value').eq('lead_id', id).order('number', { ascending: false }),
    supabase.from('prospects').select('id, name, report_token, report_views, analyzed_at, analysis, recommended_service').eq('lead_id', id).not('analysis','is',null).order('analyzed_at',{ascending:false}),
    supabase.from('lead_qualifications').select('token, status, answers, score, fit, services, answered_at').eq('lead_id', id).maybeSingle(),
  ]);
  if (!lead) notFound();
  const st = Array.isArray(lead.pipeline_stages) ? lead.pipeline_stages[0] : lead.pipeline_stages;

  const origin = formOrigin(lead.service_interest, lead.notes, lead.form_origin, lead.form_name);
  const gmn = lead.form_origin === 'gmn';
  const siteInterest = /site|landing page/i.test(lead.service_interest??'') && !gmn && lead.form_origin !== 'meta_gmn';
  const currentSite = /^Site:\s*(https?:\/\/[^\s]+)\s*$/im.exec(lead.notes??'')?.[1]??'';
  const siteStatus = /^situacao site:\s*(.+)$/im.exec(lead.notes??'')?.[1]?.trim()??'Não informado';
  const metaGmn = lead.form_origin === 'meta_gmn';
  const waHref = metaGmn ? whatsappLink(lead.whatsapp ?? lead.phone, approachMessage(lead.name, lead.company)) : null;
  const metaTracking: [string, string | null | undefined][] = metaGmn ? [['Marca', 'MUVENS'], ['Origem', lead.source], ['Canal', lead.capture_channel], ['ID do lead na Meta', lead.meta_lead_id], ['ID da campanha', lead.campaign_id], ['Campanha', lead.meta_campaign_name], ['ID do conjunto', lead.adset_id], ['Conjunto de anúncios', lead.meta_adset_name], ['ID do anúncio', lead.ad_id], ['Anúncio', lead.meta_ad_name], ['ID do formulário', lead.meta_form_id], ['Formulário', lead.form_name], ['Plataforma', lead.meta_platform], ['Conversão na Meta', lead.conversion_at ? dateTimeBR(lead.conversion_at) : null]] : [];
  const gmnTracking: [string, string | null | undefined][] = (gmn || origin === "quote") ? [["UTM ID", lead.utm_id], ["ID da campanha", lead.campaign_id], ["Grupo de anúncios", lead.adgroup_id], ["ID do anúncio", lead.ad_id], ["ID do conjunto de anúncios", lead.adset_id], ["Posicionamento", lead.placement], ["Correspondência", lead.matchtype], ["Dispositivo", lead.device], ["Rede", lead.network], ["GCLID", lead.gclid], ["GBRAID", lead.gbraid], ["WBRAID", lead.wbraid], ["Referência", lead.referrer_url], ["Consentimento de publicidade", lead.consent_advertising === true ? 'Aceito' : lead.consent_advertising === false ? 'Recusado' : 'Não registrado'], ["Recebimento confirmado no CRM", lead.conversion_at ? dateTimeBR(lead.conversion_at) : null]] : [];
  return (
    <>
      {embedded ? <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-subtle/30 p-3"><FormOriginTag origin={origin}/>{lead.service_interest&&<span className="badge">{lead.service_interest}</span>}{waHref&&<a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Iniciar atendimento no WhatsApp</a>}{lead.client_id&&<Link href={'/clientes/'+lead.client_id} className="btn btn-sm">Ver cliente</Link>}<Link href={'/propostas/nova?lead='+id} className="btn btn-sm">Criar proposta</Link></div> : <PageHeader title={lead.name} subtitle={`${lead.company ?? 'Sem empresa'} · etapa: ${st?.name}${lead.lost_reason ? ` · motivo da perda: ${lead.lost_reason}` : ''}`}
        actions={<>
          <FormOriginTag origin={origin} />{lead.service_interest&&<span className="badge">{lead.service_interest}</span>}
          {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Iniciar atendimento no WhatsApp</a>}
          <LinkButton href="/crm" className="btn">← Funil</LinkButton>
          {lead.client_id && <LinkButton href={`/clientes/${lead.client_id}`} className="btn">Ver cliente</LinkButton>}
          <LinkButton href={`/propostas/nova?lead=${lead.id}`} className="btn btn-primary">Criar proposta</LinkButton>
        </>} />}
      <section id="lead-diagnostic" className="card mb-4 scroll-mt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">Diagnóstico do cliente</h2>{reports?.length?<span className="badge">Disponível para revisão</span>:<span className="badge">Pendente</span>}</div>
        {reportError&&<p className="text-sm text-warn">Não foi possível carregar os diagnósticos. Confira as permissões de acesso.</p>}
        {(gmn||metaGmn||/google meu negócio/i.test(lead.service_interest??''))&&(()=>{const report=reports?.find(r=>r.recommended_service==='google_meu_negocio');const a=report?.analysis as {gmn_draft?:{situation?:string;findings?:string;recommendations?:string;profileUrl?:string};observations?:string[]}|undefined;const d=a?.gmn_draft;return <details open={!report} className="rounded-lg border border-line p-3"><summary className="cursor-pointer font-medium">{report?'Editar diagnóstico de Google Meu Negócio':'Criar diagnóstico de Google Meu Negócio'}</summary><ModalActionForm action={saveGmnDiagnostic.bind(null,id)} className="mt-3 space-y-3"><p className="text-xs text-muted">Registre a análise e as recomendações. O link público é criado no mesmo modelo da Prospecção. Não inclua dados pessoais no texto.</p><Field label="Link do perfil no Google (opcional)"><input name="profileUrl" type="url" className="input" defaultValue={d?.profileUrl??lead.gmn_profile_url??''}/></Field><Field label="Situação atual"><textarea name="situation" required maxLength={500} rows={2} className="input" defaultValue={d?.situation??lead.situacao_perfil??''}/></Field><Field label="Análise e evidências"><textarea name="findings" required maxLength={2000} rows={4} className="input" defaultValue={d?.findings??a?.observations?.[0]??''}/></Field><Field label="Recomendações e plano de ação"><textarea name="recommendations" required maxLength={2000} rows={4} className="input" defaultValue={d?.recommendations??a?.observations?.[1]??''}/></Field><SubmitButton className="btn btn-primary" pendingText="Salvando…">{report?'Salvar diagnóstico':'Gerar diagnóstico e link'}</SubmitButton></ModalActionForm></details>;})()}
        {siteInterest&&<details open={!reports?.some(r=>r.recommended_service==='site_institucional')} className="rounded-lg border border-line p-3"><summary className="cursor-pointer font-medium">Gerar diagnóstico de site</summary><ModalActionForm action={generateSiteDiagnostic.bind(null,id)} className="mt-3 space-y-3"><p className="text-sm text-muted">Situação declarada: {currentSite?'Já possui site':siteStatus}. Confirme antes de gerar. Se não possui site, será criada uma página de oportunidade, não uma auditoria fictícia.</p><Field label="Situação do site"><select name="siteMode" className="input" required defaultValue={currentSite?'existing':siteStatus==='Ainda não tenho site'?'missing':''}><option value="">Confirme a situação</option><option value="existing">Já possui site — analisar</option><option value="missing">Não possui site — criar página de oportunidade</option></select></Field><Field label="Endereço do site (quando existente)"><input name="website" className="input" defaultValue={currentSite} placeholder="www.empresa.com.br"/></Field><SubmitButton className="btn btn-primary" pendingText="Gerando diagnóstico…">Gerar diagnóstico e link</SubmitButton></ModalActionForm></details>}
        {reports?.map(report=>{const url=(appUrl().endsWith('/')?appUrl().slice(0,-1):appUrl())+reportSharePath(report.report_token);const href=whatsappLink(lead.whatsapp??lead.phone,'Olá! Segue seu diagnóstico gratuito da Muvens: '+url);return <div key={report.id} className="rounded-lg border border-line p-3 space-y-2"><p className="font-medium">{report.name}</p><p className="break-all text-xs text-muted">{url} · {report.report_views??0} visualizações</p><div className="flex flex-wrap gap-2"><a href={url+'?p=1'} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Ver diagnóstico</a><CopyButton text={url} label="Copiar link"/>{href&&<a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-sm">Enviar via WhatsApp</a>}</div></div>;})}
      </section>
      <div className="grid gap-6 xl:grid-cols-3">
        <div id="lead-details" className="card scroll-mt-4 xl:col-span-2"><h2 className="mb-5 text-base font-semibold">Dados do lead</h2>
          <LeadForm action={updateLead.bind(null, id)} inlineAction={embedded?updateLeadInline.bind(null,id):undefined} stages={stages ?? []} owners={owners ?? []} lead={lead} currentStage={st} submitLabel="Salvar alterações" /></div>

        <div className="space-y-6">
          <section id="lead-attribution" className="card scroll-mt-4"><h2 className="mb-3 text-base font-semibold">Origem e rastreamento</h2>
            <p className="mb-4 text-xs text-muted">Dados da primeira captação. Novos contatos ficam registrados no histórico.</p>
            <dl className="space-y-3 text-sm">
              {([["Canal", lead.source], ["Formulário", origin ? FORM_ORIGIN_LABELS[origin] : null], ["Criativo", creativeLabel(lead.utm_content)], ["UTM source", lead.utm_source], ["UTM medium", lead.utm_medium], ["UTM campaign", lead.utm_campaign], ["UTM content", lead.utm_content], ["UTM term", lead.utm_term], ["Página de origem", lead.landing_page_url], ["FBCLID", lead.fbclid], ["Data da captação", dateTimeBR(lead.acquired_at ?? lead.created_at)], ...gmnTracking, ...metaTracking] as [string, string | null | undefined][]).map(([label, value]) => <div key={label}><dt className="label">{label}</dt><dd className="break-all">{value || "—"}</dd></div>)}
            </dl></section>
          {metaGmn && <section className="card"><h2 className="mb-3 text-base font-semibold">Abordagem pelo WhatsApp</h2><p className="mb-3 text-xs text-muted">Use só se o lead não iniciar a conversa. Nada é enviado automaticamente: confira consentimento e regras do WhatsApp Business antes de enviar.</p><p className="whitespace-pre-wrap rounded-lg border border-line p-3 text-sm">{approachMessage(lead.name, lead.company)}</p><div className="mt-3"><CopyButton text={approachMessage(lead.name, lead.company)} label="Copiar mensagem" /></div></section>}
          {(gmn || metaGmn) && <section className="card"><h2 className="mb-3 text-base font-semibold">Diagnóstico Google Meu Negócio</h2><dl className="space-y-3 text-sm">{([["Cidade/UF", lead.cidade_uf], ["Situação do perfil", lead.situacao_perfil], ["Link do perfil", lead.gmn_profile_url], ["Objetivo", lead.objetivo]] as [string, string | null | undefined][]).map(([label, value]) => <div key={label}><dt className="label">{label}</dt><dd className="break-words">{value || '—'}</dd></div>)}</dl></section>}
          <CommercialEmailComposer email={lead.email} company={lead.company??lead.name} name={lead.name} inbound={!!origin} blocked={st?.kind==='lost'} reportUrl={reports?.[0]?.report_token?appUrl()+reportSharePath(reports[0].report_token):undefined}/>
          <div id="lead-qualification" className="scroll-mt-4">{qual && (() => {
            const a = (qual.answers ?? {}) as Record<string, any>; const base = appUrl(); const url = `${base}/qualificar/${qual.token}`;
            const lab = (list: readonly { v: string; l: string }[], v: string) => list.find((x) => x.v === v)?.l ?? '—';
            const tone = qual.fit === 'quente' ? 'bg-lime/50 text-fg' : qual.fit === 'morno' ? 'bg-amber-500/15 text-warn' : 'text-muted';
            return (
              <section className="card"><div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Qualificação</h2>{qual.status === 'respondido' ? <span className={`badge ${tone}`}>Lead {qual.fit} · {qual.score}/100</span> : <span className="badge text-muted">Aguardando respostas</span>}</div>
                {qual.status !== 'respondido' ? (<><p className="text-sm text-muted">O lead ainda não respondeu às perguntas. O convite está nos rascunhos de e-mail/WhatsApp da Prospecção (aprove para enviar) ou envie o link abaixo.</p><div className="mt-3"><CopyButton text={url} label="Copiar link do formulário" /></div></>) : (
                  <div className="space-y-3 text-sm">
                    <div><div className="label">Maior dificuldade</div>{a.dificuldade}</div>
                    <div><div className="label">O que precisa resolver</div>{a.precisa}</div>
                    <div className="grid grid-cols-2 gap-3"><div><div className="label">Investe hoje</div>{lab(INVEST, a.invest)}</div><div><div className="label">Prazo</div>{lab(PRAZO, a.prazo)}</div><div><div className="label">Decide?</div>{lab(DECISOR, a.decisor)}</div><div><div className="label">Prefere</div>{a.contato ? lab(CONTATO, a.contato) : '—'}</div></div>
                    <div><div className="label">Áreas de interesse</div>{(qual.services ?? []).length ? (qual.services as string[]).map((k) => AREAS.find((x) => x.key === k)?.label ?? k).join(' · ') : '—'}</div>
                    {(qual.services ?? []).length > 0 && qual.fit !== 'frio' && <div className="border-t border-line pt-3"><div className="label mb-2">Enviar proposta</div><div className="flex flex-wrap gap-2">{(qual.services as string[]).slice(0, 3).map((k) => <LinkButton key={k} href={`/propostas/nova?lead=${id}&servico=${k}`} className="btn btn-sm btn-primary">Proposta de {SERVICE_LABEL[k] ?? k}</LinkButton>)}</div></div>}
                    {qual.fit === 'frio' && <p className="text-xs text-muted">Lead frio: o ideal é nutrir com conteúdo e voltar a falar mais adiante, sem enviar proposta agora.</p>}
                  </div>)}
              </section>);
          })()}</div>

          <section id="lead-proposals" className="card scroll-mt-4"><h2 className="mb-4 text-base font-semibold">Propostas vinculadas</h2>
            {props?.length ? <ul className="space-y-2.5">{props.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm"><Link href={`/propostas/${p.id}`} className="hover:underline">#{p.number} · {p.title}</Link>
                <span className="flex items-center gap-2"><span className="text-muted">{money(p.total_value)}</span><span className={`badge ${PROPOSAL_STATUS[p.status]?.tone}`}>{PROPOSAL_STATUS[p.status]?.label}</span></span></li>))}</ul>
              : <p className="text-sm text-muted">Nenhuma proposta ainda.</p>}</section>

          <section id="lead-reminders" className="card scroll-mt-4"><h2 className="mb-4 text-base font-semibold">Lembretes</h2>
            <ul className="mb-4 space-y-2">{rem?.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 text-sm"><span className={r.done_at ? 'text-muted line-through' : ''}>{r.title}<span className="block text-xs text-muted">{dateTimeBR(r.due_at)}</span></span>
                {!r.done_at && <CRMForm embedded={embedded} action={completeReminder.bind(null,id,r.id)} inlineAction={completeReminderInline.bind(null,id,r.id)}><button className="btn btn-sm">Concluir</button></CRMForm>}</li>))}
              {!rem?.length && <li className="text-sm text-muted">Sem lembretes.</li>}</ul>
            <CRMForm embedded={embedded} action={addReminder.bind(null,id)} inlineAction={addReminderInline.bind(null,id)} className="space-y-3"><Field label="Título"><input name="title" required className="input" /></Field><Field label="Quando"><input type="datetime-local" name="due_at" required className="input" /></Field>
              <SubmitButton className="btn btn-sm" pendingText="…">Criar lembrete</SubmitButton></CRMForm></section>
        </div>

        <section id="lead-history" className="card scroll-mt-4 xl:col-span-3"><h2 className="mb-5 text-base font-semibold">Histórico de contato</h2>
          <CRMForm embedded={embedded} action={addInteraction.bind(null,id)} inlineAction={addInteractionInline.bind(null,id)} className="mb-6 grid gap-3 sm:grid-cols-[10rem_1fr_auto]">
            <select name="kind" className="input" aria-label="Tipo">{Object.entries(KIND).filter(([k]) => k !== 'sistema').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input name="content" required placeholder="O que aconteceu neste contato?" className="input" aria-label="Conteúdo" />
            <SubmitButton pendingText="…">Registrar</SubmitButton></CRMForm>
          {inter?.length ? <ol className="space-y-4 border-l border-line pl-5">{inter.map((i) => {
            const p = Array.isArray(i.profiles) ? i.profiles[0] : i.profiles;
            return <li key={i.id} className="relative text-sm"><span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-lime ring-2 ring-bg" />
              <div className="text-xs text-muted">{KIND[i.kind]} · {dateTimeBR(i.created_at)}{p?.full_name ? ` · ${p.full_name}` : ''}</div><div className="mt-0.5">{i.content}</div></li>;
          })}</ol> : <Empty title="Sem registros" text="Registre ligações, mensagens e reuniões. Contatos por WhatsApp/e-mail/ligação atualizam o “último contato”." />}
        </section>
      </div>
      {profile.role === 'admin' && !lead.client_id && st?.kind !== 'won' && !props?.length && <section className="card mt-6 border border-line"><details><summary className="cursor-pointer text-sm font-semibold text-red-600">Excluir lead</summary><p className="mt-3 text-sm text-muted">Esta ação é irreversível. O lead, seu histórico de contato, lembretes e qualificação serão removidos do CRM. Registros independentes da Prospecção serão preservados.</p><form action={deleteLead.bind(null, id)} className="mt-4 space-y-3"><label className="flex items-center gap-2 text-sm"><input name="confirm" type="checkbox" required /> Confirmo que quero excluir este lead.</label><SubmitButton className="btn border-red-500 text-red-600" pendingText="Excluindo…">Excluir definitivamente</SubmitButton></form></details></section>}
    </>
  );
}
