import {CopyButton} from '@/components/ClientButtons';
import {SubmitButton} from '@/components/SubmitButton';
import {INDUSTRIAL_CRITERIA,readIndustrialReview,industrialReviewResult,savedIndustrialDrafts} from '@/lib/prospecting/industrial-review';
import {isSuppressed,type RadarRow,type Suppression} from '@/lib/prospecting/consultative';
import type {SupabaseClient} from '@supabase/supabase-js';
import {saveIndustrialReview} from './actions';
import {industrialSuggestions} from '@/lib/prospecting/industrial-suggestions';
import type {SiteFindings} from '@/lib/prospecting/analysis';
export async function IndustrialReview({supabase,prospect}:{supabase:SupabaseClient;prospect:RadarRow}){
 const [q,b]=await Promise.all([supabase.from('prospect_qualifications').select('score_evidence,fit,interest,next_action').eq('prospect_id',prospect.id).maybeSingle(),supabase.from('suppression_list').select('email,domain,phone').limit(1000)]);
 const saved=readIndustrialReview(q.data?.score_evidence),suggestions=industrialSuggestions(saved,prospect.analysis?.site as SiteFindings|null|undefined,prospect.website),r=suggestions.review,result=industrialReviewResult(saved);
 const blocked=!!q.error||!!b.error||(b.data??[]).length>=1000||!!prospect.lead_id||!['novo','analisado','aprovado'].includes(prospect.status)||isSuppressed(prospect,(b.data??[]) as Suppression[])||q.data?.fit==='poor'||['not_now','not_interested'].includes(q.data?.interest??'')||q.data?.next_action==='none';
 const drafts=savedIndustrialDrafts(prospect.name,saved,blocked);
 const field=(name:string,label:string,value:string,maxLength=1000)=><label className="block text-sm">{label}<input className="input mt-1" name={name} defaultValue={value} maxLength={maxLength}/></label>;
 return <section className="card space-y-4"><h2 className="font-semibold">Qualificação industrial</h2><p className="text-xs text-muted">Registro interno. Confirme cada critério com fonte e observação; ausência de pixel não comprova ausência de anúncios. Não dispara mensagens.</p>{q.error?<p className="text-warn">Registro indisponível.</p>:<>
 <p className="font-semibold">{result.score}/10 · {result.status}</p>{saved&&<p className="text-xs text-muted">Última revisão: {saved.updatedAt.slice(0,10)}</p>}
 {suggestions.added.length>0&&<p className="rounded-xl bg-subtle p-3 text-xs">Sugestões encontradas automaticamente no site: {suggestions.added.join(' · ')}. Confira antes de salvar; critérios ainda não verificados continuam pendentes.</p>}
 <form action={saveIndustrialReview.bind(null,prospect.id)} className="space-y-4">
 <div className="grid gap-3 sm:grid-cols-2">{INDUSTRIAL_CRITERIA.map(([key,label])=><div key={key} className="rounded-xl border border-line p-3 space-y-2"><label className="block text-sm font-medium">{label}<select className="input mt-1" name={key+'_value'} defaultValue={r.criteria[key].value}><option value="unknown">Não encontrado / pendente</option><option value="yes">Confirmado</option><option value="no">Não atende</option></select></label>{field(key+'_source','Fonte pública (URL)',r.criteria[key].source)}{field(key+'_note','Evidência observada',r.criteria[key].note,500)}</div>)}</div>
 <h3 className="font-semibold">Presença digital e porte</h3><div className="grid gap-3 sm:grid-cols-2">{field('employees','Funcionários (faixa publicada)',r.employees,80)}{field('followers','Seguidores (número inteiro)',r.followers,10)}{field('instagram','Instagram público',r.instagram)}{field('linkedin','LinkedIn da empresa',r.linkedin)}</div>
 <h3 className="font-semibold">Decisores públicos · até dois</h3><p className="text-xs text-muted">Prioridade: dono / sócio / CEO, comercial, marketing.</p>{r.deciders.map((d,i)=><div key={i} className="grid gap-2 sm:grid-cols-3">{field('decider_'+i+'_name','Nome '+(i+1),d.name,120)}{field('decider_'+i+'_role','Cargo',d.role,120)}{field('decider_'+i+'_linkedin','LinkedIn',d.linkedin)}</div>)}
 <h3 className="font-semibold">Personalização das abordagens</h3><div className="grid gap-2 sm:grid-cols-2">{field('fact','Fato específico',r.fact,110)}{field('factSource','Fonte do fato',r.factSource)}{field('observation','Observação verificada',r.observation,180)}{field('observationSource','Fonte da observação',r.observationSource)}</div>
 <SubmitButton className="btn btn-primary" pendingText="Salvando…">Salvar qualificação</SubmitButton></form>
 {blocked?<p className="text-sm text-warn">Abordagens indisponíveis: status, bloqueios ou validação de contato impedem o uso.</p>:drafts.length?drafts.map(d=><div key={d.label} className="rounded-xl border border-line p-3"><b className="text-sm">{d.label}</b><p className="text-sm whitespace-pre-line mt-2">{d.text}</p><div className="mt-2"><CopyButton text={d.text} label="Copiar texto"/></div></div>):<p className="text-xs text-muted">Os cinco textos serão gerados após salvar a qualificação completa e as fontes do fato e da observação.</p>}
 <p className="text-xs text-muted">LinkedIn: envio manual. WhatsApp: autorização exigida. Follow-ups somente se não houver resposta ou descadastro.</p></>}</section>;
}
