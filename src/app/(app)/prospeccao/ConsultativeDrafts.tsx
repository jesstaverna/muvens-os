import {consultativeDrafts} from '@/lib/prospecting/consultative-drafts';
import {isSuppressed,type RadarRow,type Suppression} from '@/lib/prospecting/consultative';
import type {SiteFindings} from '@/lib/prospecting/analysis';
import type {SupabaseClient} from '@supabase/supabase-js';
import {ProspectMessageSequence} from './ProspectMessageSequence';
import {CopyButton} from '@/components/ClientButtons';
export async function ConsultativeDrafts({supabase,prospect,site}:{supabase:SupabaseClient;prospect:RadarRow;site:SiteFindings|null}){
 if(prospect.source==='inbound'||prospect.lead_id||!['analisado','aprovado'].includes(prospect.status))return null;
 const [b,q]=await Promise.all([supabase.from('suppression_list').select('email,domain,phone').limit(1000),supabase.from('prospect_qualifications').select('fit,interest,next_action').eq('prospect_id',prospect.id).maybeSingle()]);
 const blocked=b.error||q.error||(b.data??[]).length>=1000||isSuppressed(prospect,(b.data??[]) as Suppression[])||q.data?.fit==='poor'||['interested','not_now','not_interested'].includes(q.data?.interest??'')||q.data?.next_action==='none';
 const drafts=blocked?[]:consultativeDrafts({name:prospect.name,website:prospect.website,site,analyzed:!!prospect.analyzed_at,error:prospect.analysis_error});
 const observation=drafts[0]?.evidence;
 return <section className="card space-y-3"><h2 className="font-semibold">Abordagem consultiva · sugestões</h2><p className="text-xs text-muted">Escolha uma única evidência, valide manualmente o site e o canal comercial e personalize o texto. São alternativas, não uma sequência de disparos. Não substituem o consentimento quando exigido pelo canal, nem as regras de privacidade e descadastro. Nenhum envio ou aprovação de fila é feito aqui.</p>{!blocked&&observation&&<ProspectMessageSequence name={prospect.name} observation={observation} token={prospect.report_token}/>}{blocked?<p className="text-sm text-warn">Sugestões indisponíveis: qualificação ou bloqueios impedem a revisão segura.</p>:drafts.length===0?<p className="text-sm text-muted">Não há evidência suficiente para sugerir uma abordagem. Revise o diagnóstico.</p>:drafts.map((d,i)=><details key={i} className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-medium">{d.area} · alternativa {i+1}</summary><p className="mt-3 text-xs text-muted">{d.evidence}</p><p className="text-xs text-muted mt-1">Verificação recomendada: {d.action}</p><p className="mt-3 text-sm font-medium">{d.subject}</p><p className="mt-2 whitespace-pre-line text-sm bg-subtle rounded-xl p-3">{d.body}</p><div className="flex flex-wrap gap-2 mt-2"><CopyButton text={d.subject} label="Copiar assunto"/><CopyButton text={d.body} label="Copiar rascunho"/></div></details>)}</section>;
}
