import { ArrowUpRight, Sparkles } from 'lucide-react';
import { buildReport, type ReportInput } from '@/lib/prospecting/report';
import { SERVICE_LABEL } from '@/lib/proposal-templates';
import { diagnosticEvidence } from '@/lib/prospecting/diagnostic-evidence';
import { PrintButton } from './PrintButton';
import { SendProposal } from './SendProposal';

/** Diagnóstico em formato de landing page, gerado automaticamente a partir da análise pública. */
export function Diagnostico(props: ReportInput & { generatedAt?: string; share?: { token: string; phone?: string | null; email?: string | null } }) {
  const r = buildReport(props);
  const findings = diagnosticEvidence(props.website, props.site, props.analyzed);
  const goodReputation = typeof props.rating === 'number' && props.rating >= 4.5 && props.rating <= 5 && (props.reviews ?? 0) >= 15;
  const headline = goodReputation ? `${props.name}: sua reputação já é um diferencial. Sua presença digital pode ir além.` : `${props.name}: um olhar estratégico sobre sua presença digital.`;
  return (
    <section id="diagnostico" className="overflow-hidden rounded-2xl border border-line bg-card print:border-0">
      <div className="bg-black px-6 py-8 text-white sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-xs font-semibold text-black"><Sparkles className="h-3.5 w-3.5" strokeWidth={2} />Diagnóstico de presença digital</span>
          <div className="flex flex-wrap items-center gap-2"><PrintButton />{props.share && <SendProposal google={props.fromGoogle} token={props.share.token} name={props.name} phone={props.share.phone} email={props.share.email} />}</div>
        </div>
        <h2 className="mt-4 max-w-2xl text-2xl font-semibold leading-tight sm:text-3xl">{headline}</h2>
        <p className="mt-2 text-sm text-white/70">{[props.category, props.website].filter(Boolean).join(' · ')}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-full border border-white/25 px-3 py-1">{props.analyzed ? 'Análise preliminar' : 'Aguardando análise'}</span>
          {r.service && <span className="rounded-full bg-lime/90 px-3 py-1 font-medium text-black">Hipótese a validar: {SERVICE_LABEL[r.service] ?? r.service}</span>}
        </div>
      </div>
      <div className="space-y-5 p-6 sm:p-10">
        <div><h3 className="font-semibold">Revisão antes de compartilhar</h3><p className="mt-1 text-sm text-muted">Confira os dados observados, as lacunas e as recomendações. Esta área é interna; o relatório público mostra apenas as informações adequadas ao cliente.</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line p-4"><p className="text-xs text-muted">Nota registrada no Google</p><p className="mt-1 text-xl font-semibold">{props.rating != null ? props.rating.toLocaleString('pt-BR') : 'Sem dados'}</p></div>
          <div className="rounded-xl border border-line p-4"><p className="text-xs text-muted">Avaliações registradas</p><p className="mt-1 text-xl font-semibold">{props.reviews != null ? props.reviews.toLocaleString('pt-BR') : 'Sem dados'}</p></div>
          <div className="rounded-xl border border-line p-4"><p className="text-xs text-muted">Site institucional</p><p className="mt-1 text-sm font-semibold">{!props.analyzed ? 'Não avaliado' : !props.website ? 'Não localizado' : r.reachable ? 'Acessível na coleta' : 'A confirmar'}</p></div>
        </div>
        <div className="space-y-2"><h3 className="font-semibold">Evidências para revisão</h3>{findings.map((f,i)=><article key={i} className="rounded-xl border border-line p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold text-sm">{f.area}</h4><span className="badge">{f.level==='positive'?'Identificado':f.level==='review'?'Revisar':'Não avaliado'}</span></div><p className="mt-2 text-sm">{f.evidence}</p><p className="mt-2 text-xs text-muted">Próximo passo: {f.action}</p></article>)}</div>
        {props.share && <details className="no-print rounded-xl border border-line p-4"><summary className="cursor-pointer font-semibold">Acessar prévia da página pública V2</summary><p className="mt-3 text-sm text-muted">Abra a versão final para revisar antes de compartilhar. O modo de prévia não registra visita do prospecto.</p><a href={`/diagnostico/${props.share.token}?p=1`} target="_blank" rel="noreferrer noopener" className="btn btn-sm mt-3 inline-flex">Abrir prévia em nova aba <ArrowUpRight className="h-4 w-4" /></a></details>}
      </div>
      <div className="border-t border-line bg-subtle px-6 py-5 text-sm sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">Próximo passo: uma conversa rápida para transformar estes pontos em um plano de ação.</p>
          {props.share && props.fromGoogle && <a href={`/auditoria-google/${props.share.token}?p=1`} target="_blank" rel="noreferrer noopener" className="no-print inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-medium hover:bg-card">Auditoria gratuita do Google<ArrowUpRight className="h-4 w-4" strokeWidth={2} /></a>}
          {props.share && <a href={`/diagnostico/${props.share.token}?p=1`} target="_blank" rel="noreferrer noopener" className="no-print inline-flex items-center gap-2 rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-black hover:opacity-90">Acessar Diagnóstico Gratuito (Landing Page)<ArrowUpRight className="h-4 w-4" strokeWidth={2} /></a>}
        </div>
        <p className="mt-1 text-xs text-muted">Baseado somente em informações públicas (site, Google). Não substitui uma auditoria completa.{props.generatedAt && ` Gerado em ${props.generatedAt}.`}</p>
      </div>
    </section>
  );
}
