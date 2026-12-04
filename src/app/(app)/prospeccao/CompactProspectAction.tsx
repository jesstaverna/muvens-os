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
import {SubmitButton} from '@/components/SubmitButton';
import {recordCompactContact} from './actions';
import {ProspectInlineForm} from './ProspectInlineForm';
export async function CompactProspectAction({supabase,prospect:p,site}:{supabase:SupabaseClient;prospect:RadarRow;site:SiteFindings|null}){
 const [b,q]=await Promise.all([supabase.from('suppression_list').select('email,domain,phone').limit(1000),supabase.from('prospect_qualifications').select('fit,interest,next_action,score_evidence').eq('prospect_id',p.id).maybeSingle()]);
 const wa=readIndustrialWhatsapp(q.data?.score_evidence),seq=readIndustrialSequence(q.data?.score_evidence);
 const blocked=!!b.error||!!q.error||(b.data??[]).length>=1000||isSuppressed(p,(b.data??[]) as Suppression[])||q.data?.fit==='poor'||['not_now','not_interested'].includes(q.data?.interest??'')||q.data?.next_action==='none'||!!wa?.revokedAt||!!seq?.stoppedAt||p.source==='inbound'||['descartado','convertido'].includes(p.status);
 const number=site?.whatsappNumbers?.find(n=>classifyPhone(n).kind==='celular'||classifyPhone(n).kind==='fixo')??p.phone;
 const sig=whatsappSignal(number,site?.whatsappNumbers??[]);
 const email=validContactEmail(p.email)?p.email:null;
 const canWa=!!number&&['confirmado','provavel','outro'].includes(sig.level);
 const replied=p.status==='respondeu';const waiting=p.status==='contatado';
 const channel=canWa?'whatsapp':email?'email':p.phone?'phone':null;
 const ready=!!p.analyzed_at&&!p.analysis_error;
 const emailText=['Olá, tudo bem?','Sou da Muvens Agência. '+seasonalApproach(p.name).split('\n\n')[1].replace(/^Sou da Muvens Agência\. /,''),'Gostaria de compartilhar esse diagnóstico gratuitamente. Poderiam me direcionar ao responsável pelo marketing ou setor comercial?','Caso não tenham interesse, basta me avisar.','Atenciosamente,\nMuvens Agência\nmuvensagencia.com.br'].join('\n\n');
 const text=channel==='email'?emailText:replied?seasonalApproach(p.name):WHATSAPP_GREETING;
 const href=channel==='whatsapp'?whatsappLink(number,text):channel==='email'?'https://mail.google.com/mail/?authuser=muvensagencia%40gmail.com&view=cm&fs=1&to='+encodeURIComponent(email??'')+'&su='+encodeURIComponent(p.name+' | Presença digital')+'&body='+encodeURIComponent(text):channel==='phone'?'tel:'+p.phone?.replace(/[^+\d]/g,''):null;
 const action=(kind:string,label:string)=><ProspectInlineForm embedded action={async()=>{'use server';}} inlineAction={recordCompactContact.bind(null,p.id,kind,channel??'')}><SubmitButton className="btn btn-sm" pendingText="Registrando…">{label}</SubmitButton></ProspectInlineForm>;
 return <section className="card !p-4 space-y-2"><h2 className="font-semibold">Próxima ação</h2>{blocked?<p className="text-sm text-muted">Contato pausado ou indisponível. Revise o histórico e a qualificação.</p>:waiting?<><p className="text-sm">Aguardar resposta antes de continuar a abordagem.</p><div className="flex flex-wrap gap-2">{action('replied','Respondeu')}{action('stop','Sem interesse / encerrar')}</div></>:!ready?<p className="text-sm text-muted">Concluir o diagnóstico antes da abordagem comercial.</p>:!channel?<p className="text-sm text-muted">Localizar contato comercial.</p>:<><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{channel==='email'?'Enviar e-mail comercial':channel==='phone'?'Ligar e solicitar contato de marketing':replied?'Enviar abordagem após resposta':'Enviar saudação inicial'}</b><span className="text-xs text-muted">{channel==='email'?email:number}</span></div>{channel!=='phone'&&<p className="rounded-lg bg-subtle px-3 py-2 text-sm whitespace-pre-line">{text}</p>}<div className="flex flex-wrap items-center gap-2">{href&&<a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">{channel==='email'?'Abrir e-mail':channel==='phone'?'Ligar':'Abrir no WhatsApp'}</a>}{channel!=='phone'&&<CopyButton text={text} label="Copiar texto"/>}{action('sent','Já enviei / registrei')}{action('stop','Sem interesse / encerrar')}</div>{replied&&channel==='whatsapp'&&<details className="text-xs"><summary className="cursor-pointer">Mensagem complementar</summary><p className="mt-2">{APPROACH_OPT_OUT}</p><div className="flex gap-2 mt-2"><CopyButton text={APPROACH_OPT_OUT} label="Copiar"/><a href={whatsappLink(number,APPROACH_OPT_OUT)??undefined} target="_blank" rel="noopener noreferrer" className="btn btn-sm">Abrir no WhatsApp</a></div></details>}{sig.level!=='confirmado'&&channel==='whatsapp'&&<p className="text-xs text-muted">WhatsApp provável; confirme o canal antes de enviar.</p>}</>}</section>
}
