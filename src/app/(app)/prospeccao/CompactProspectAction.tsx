import {CommercialEmailComposer} from '@/components/CommercialEmailComposer';
import type {SupabaseClient} from '@supabase/supabase-js';
import {isSuppressed,type RadarRow,type Suppression} from '@/lib/prospecting/consultative';
import type {SiteFindings} from '@/lib/prospecting/analysis';
import {readIndustrialWhatsapp} from '@/lib/prospecting/industrial-whatsapp';
import {readIndustrialSequence} from '@/lib/prospecting/industrial-sequence';
import {classifyPhone,whatsappSignal} from '@/lib/prospecting/phone';
import {validContactEmail} from '@/lib/prospecting/emails';
import {seasonalApproach,APPROACH_OPT_OUT} from '@/lib/prospecting/seasonal-approach';
import {whatsappLink,WHATSAPP_GREETING} from '@/lib/prospecting/message';
import {CopyButton} from '@/components/ClientButtons';
import {reportSharePath} from '@/lib/prospecting/short-report';
import {appUrl} from '@/lib/app-url';
import {SubmitButton} from '@/components/SubmitButton';
import {recordCompactContact} from './actions';
import {ProspectInlineForm} from './ProspectInlineForm';
export async function CompactProspectAction({supabase,prospect:p,site}:{supabase:SupabaseClient;prospect:RadarRow & {notes?:string|null};site:SiteFindings|null}){
 const [b,q]=await Promise.all([supabase.from('suppression_list').select('email,domain,phone').limit(1000),supabase.from('prospect_qualifications').select('fit,interest,next_action,score_evidence').eq('prospect_id',p.id).maybeSingle()]);
 const wa=readIndustrialWhatsapp(q.data?.score_evidence),seq=readIndustrialSequence(q.data?.score_evidence);
 const blocked=!!b.error||!!q.error||(b.data??[]).length>=1000||isSuppressed(p,(b.data??[]) as Suppression[])||q.data?.fit==='poor'||['not_now','not_interested'].includes(q.data?.interest??'')||q.data?.next_action==='none'||!!wa?.revokedAt||!!wa?.enabled||!!seq?.stoppedAt||p.source==='inbound'||['descartado','convertido'].includes(p.status);
 const number=site?.whatsappNumbers?.find(n=>classifyPhone(n).kind==='celular'||classifyPhone(n).kind==='fixo')??p.phone;
 const sig=whatsappSignal(number,site?.whatsappNumbers??[]);
 const email=validContactEmail(p.email)?p.email:null;
 const canWa=!!number&&['confirmado','provavel','outro'].includes(sig.level);
 const replied=p.status==='respondeu';const events=(p.notes??'').split('\n');const last=events.filter(e=>e.includes(' · MUVENS:')).at(-1)??'';const approachSent=last.includes('MUVENS:abordagem ·')||last.includes('MUVENS:abordagem_inicial ·');const accepted=last.includes('MUVENS:aceite');const delivered=last.includes('MUVENS:diagnostico');const waiting=(p.status==='contatado'&&!accepted)||approachSent||delivered;
 const channel=canWa?'whatsapp':email?'email':p.phone&&!accepted?'phone':null;
 const ready=!!p.analyzed_at&&!p.analysis_error&&(!p.website||!!site?.reachable);
 const emailText=['Olá, tudo bem?','Sou da Muvens Agência. '+seasonalApproach(p.name).split('\n\n')[1].replace(/^Sou da Muvens Agência\. /,''),'Gostaria de compartilhar esse diagnóstico gratuitamente. Poderiam me direcionar ao responsável pelo marketing ou setor comercial?','Caso não tenham interesse, basta me avisar.','Atenciosamente,\nMuvens Agência\nmuvensagencia.com.br'].join('\n\n');
 const reportUrl=p.report_token?appUrl().replace(/\/$/,'')+reportSharePath(p.report_token):'';
 const text=accepted&&reportUrl?'Obrigada pelo retorno! Segue o diagnóstico gratuito da '+p.name+': '+reportUrl+'. Fico à disposição.':channel==='email'?emailText:replied?seasonalApproach(p.name):WHATSAPP_GREETING;
 const href=channel==='whatsapp'?whatsappLink(number,text):channel==='email'?'https://mail.google.com/mail/?authuser=muvensagencia%40gmail.com&view=cm&fs=1&to='+encodeURIComponent(email??'')+'&su='+encodeURIComponent(p.name+' | Presença digital')+'&body='+encodeURIComponent(text):channel==='phone'?'tel:'+p.phone?.replace(/[^+\d]/g,''):null;
 const action=(kind:string,label:string)=><ProspectInlineForm embedded inlineAction={recordCompactContact.bind(null,p.id,kind,channel??'')}><SubmitButton className="btn btn-sm" pendingText="Registrando…">{label}</SubmitButton></ProspectInlineForm>;
 return <><section className="card !p-4 space-y-2"><h2 className="font-semibold">Próxima ação</h2>{blocked?<p className="text-sm text-muted">Contato pausado ou indisponível. Revise o histórico e a qualificação.</p>:waiting?<><p className="text-sm">{delivered?'Diagnóstico enviado. Aguardar retorno.':approachSent?'Aguardar autorização para enviar o diagnóstico.':'Aguardar resposta antes de continuar a abordagem.'}</p><div className="flex flex-wrap gap-2">{!delivered&&(approachSent?action('accepted','Aceitou o diagnóstico'):action('replied','Respondeu'))}{action('stop','Sem interesse / encerrar')}</div></>:accepted&&!reportUrl?<p className="text-sm text-muted">Link de diagnóstico indisponível. Revise a análise.</p>:!ready?<p className="text-sm text-muted">Concluir o diagnóstico antes da abordagem comercial.</p>:!channel?<p className="text-sm text-muted">Localizar contato comercial (WhatsApp ou e-mail) para continuar.</p>:<><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{accepted?'Enviar diagnóstico autorizado':channel==='email'?'Enviar e-mail comercial':channel==='phone'?'Ligar e solicitar contato de marketing':replied?'Enviar abordagem após resposta':'Enviar saudação inicial'}</b><span className="text-xs text-muted">{channel==='email'?email:number}</span></div>{channel!=='phone'&&<p className="rounded-lg bg-subtle px-3 py-2 text-sm whitespace-pre-line">{text}</p>}<div className="flex flex-wrap items-center gap-2">{href&&<a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">{channel==='email'?'Abrir e-mail':channel==='phone'?'Ligar':'Abrir no WhatsApp'}</a>}{channel!=='phone'&&<CopyButton text={text} label="Copiar texto"/>}{action(accepted?'delivered':'sent','Já enviei / registrei')}{action('stop','Sem interesse / encerrar')}</div>{replied&&!accepted&&channel==='whatsapp'&&<details className="text-xs"><summary className="cursor-pointer">Mensagem complementar</summary><p className="mt-2">{APPROACH_OPT_OUT}</p><div className="flex gap-2 mt-2"><CopyButton text={APPROACH_OPT_OUT} label="Copiar"/><a href={whatsappLink(number,APPROACH_OPT_OUT)??undefined} target="_blank" rel="noopener noreferrer" className="btn btn-sm">Abrir no WhatsApp</a></div></details>}{sig.level!=='confirmado'&&channel==='whatsapp'&&<p className="text-xs text-muted">WhatsApp provável; confirme o canal antes de enviar.</p>}</>}</section><CommercialEmailComposer email={email} company={p.name} blocked={blocked||waiting||!ready} reportUrl={accepted?reportUrl:undefined}/></>
}
