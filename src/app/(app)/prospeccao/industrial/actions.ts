'use server';
import {requireModule,flash} from '@/lib/session';
import {revalidatePath} from 'next/cache';
import {industrialCampaigns,isIndustrialCampaign} from '@/lib/prospecting/industrial';
const path='/prospeccao/industrial';
export async function prepareIndustrial(fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');
 if(profile.role!=='admin')return flash(path,'err','Somente administradores podem criar campanhas.');
 const city=String(fd.get('city')??'');
 let presets:ReturnType<typeof industrialCampaigns>;
 try {presets=industrialCampaigns(city);}catch{return flash(path,'err','Selecione uma cidade válida.');}
 const {data:existing,error}=await supabase.from('prospect_campaigns').select('id,name,status,city,auto_weekly');
 if(error)return flash(path,'err','Não foi possível consultar campanhas.');
 const current=(existing??[]).filter(x=>isIndustrialCampaign(x.name));
 const missing=presets.filter(x=>!current.some(y=>y.name===x.name));
 if(missing.length){const {error:e}=await supabase.from('prospect_campaigns').insert(missing);if(e)return flash(path,'err','Não foi possível criar as campanhas.');}
 revalidatePath(path);revalidatePath('/prospeccao');return flash(path,'ok',missing.length+' campanha(s) preparada(s), sem pesquisa paga nem envio automático.');
}

import {readIndustrialForm} from '@/lib/prospecting/industrial-review';
import {patchQualification} from '@/lib/prospecting/qualification-store';
export async function saveIndustrialReview(id:string,fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return flash(path,'err','Prospecto inválido.');
 const back=fd.get('radar_overlay')==='1'?path+'?empresa='+encodeURIComponent(id):'/prospeccao/'+id;
 if(!['admin','comercial'].includes(profile.role))return flash(back,'err','Sem permissão para qualificar.');
 const {data:p,error}=await supabase.from('prospects').select('id,source,status,lead_id,prospect_campaigns(name)').eq('id',id).maybeSingle();
 const campaign=Array.isArray(p?.prospect_campaigns)?p?.prospect_campaigns[0]:p?.prospect_campaigns;
 if(error||!p||p.source==='inbound'||p.lead_id||['descartado','respondeu','convertido'].includes(p.status)||!isIndustrialCampaign(campaign?.name))return flash(back,'err','Prospecto industrial indisponível.');
 const parsed=readIndustrialForm(fd);if(!parsed.success)return flash(back,'err',parsed.error.issues[0]?.message??'Dados inválidos.');
 const saved=await patchQualification(supabase,id,profile.id,{},previous=>({...previous,industrial:parsed.data}));
 if(!saved)return flash(back,'err','Não foi possível salvar; pode haver uma edição simultânea. Reabra e tente novamente.');
 revalidatePath('/prospeccao/'+id);revalidatePath(path);return flash(back,'ok','Evidências industriais salvas. Nenhum envio iniciado.');
}

export async function setIndustrialWeekly(fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');
 if(profile.role!=='admin')return flash(path,'err','Somente administradores podem alterar a recorrência.');
 const city=String(fd.get('city')??'');const enable=fd.get('enable')==='on';
 let names:string[];try{names=industrialCampaigns(city).map(c=>c.name);}catch{return flash(path,'err','Cidade inválida.');}
 if(enable&&fd.get('ack')!=='on')return flash(path,'err','Confirme o custo de até três consultas por semana.');
 const {data,error}=await supabase.from('prospect_campaigns').update({auto_weekly:enable}).in('name',names).eq('city',city).select('id');
 if(error||!data?.length)return flash(path,'err','Prepare as campanhas desta cidade primeiro.');
 revalidatePath(path);revalidatePath('/prospeccao');return flash(path,'ok',enable?'Cidade habilitada na rotação semanal.':'Pesquisa semanal desta cidade pausada.');
}

import {advanceSequence,readIndustrialSequence} from '@/lib/prospecting/industrial-sequence';
import {readIndustrialReview,savedIndustrialDrafts} from '@/lib/prospecting/industrial-review';
import {isSuppressed,type RadarRow,type Suppression} from '@/lib/prospecting/consultative';
export async function recordIndustrialContact(id:string,fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');
 const back=fd.get('radar_overlay')==='1'?path+'?empresa='+encodeURIComponent(id):'/prospeccao/'+id;
 if(!/^[0-9a-f-]{36}$/i.test(id)||!['admin','comercial'].includes(profile.role))return flash(path,'err','Acesso inválido.');
 const [p,q,b]=await Promise.all([supabase.from('prospects').select('*,prospect_campaigns(name)').eq('id',id).maybeSingle(),supabase.from('prospect_qualifications').select('score_evidence,fit,interest,next_action').eq('prospect_id',id).maybeSingle(),supabase.from('suppression_list').select('email,domain,phone').limit(1000)]);
 const campaign=Array.isArray(p.data?.prospect_campaigns)?p.data?.prospect_campaigns[0]:p.data?.prospect_campaigns;
 if(p.error||!p.data||!isIndustrialCampaign(campaign?.name)||q.error||!q.data)return flash(back,'err','Registro industrial indisponível.');
 const action=String(fd.get('action')??''),channel=String(fd.get('channel')??'');
 const blocked=!!b.error||(b.data??[]).length>=1000||!!p.data.lead_id||!['novo','analisado','aprovado','contatado'].includes(p.data.status)||isSuppressed(p.data as RadarRow,(b.data??[]) as Suppression[])||q.data.fit==='poor'||['not_now','not_interested','interested'].includes(q.data.interest??'')||q.data.next_action==='none';
 if(action!=='stop'&&(blocked||!savedIndustrialDrafts(p.data.name,readIndustrialReview(q.data.score_evidence),blocked).length||fd.get('confirmed')!=='on'))return flash(back,'err','Confirme que o contato foi efetivamente realizado em canal permitido e que não houve resposta ou descadastro.');
 if(action!=='stop'&&(()=>{const w=readIndustrialWhatsapp(q.data.score_evidence);return !!(w?.enabled||w?.repliedAt||w?.revokedAt||w?.claim&&w.claim.state!=='accepted');})())return flash(back,'err','Pause o fluxo automático antes de registrar contatos manuais.');
 const before=readIndustrialSequence(q.data.score_evidence);
 const next=advanceSequence(before,action,channel,blocked);if(!next)return flash(back,'err','Etapa indisponível, já registrada ou fora do prazo.');
 let conflict=false;
 const saved=await patchQualification(supabase,id,profile.id,{},previous=>{if(JSON.stringify(readIndustrialSequence(previous))!==JSON.stringify(before)){conflict=true;return previous;}const w=readIndustrialWhatsapp(previous);if(action!=='stop'&&(w?.enabled||w?.repliedAt||w?.revokedAt||w?.claim&&w.claim.state!=='accepted')){conflict=true;return previous;}return {...previous,industrialSequence:next,...(action==='stop'&&w?{industrialWhatsapp:{...w,enabled:false}}:{})};});
 if(!saved||conflict)return flash(back,'err','Registro alterado simultaneamente; recarregue.');
 revalidatePath('/prospeccao/'+id);revalidatePath(path);return flash(back,'ok',action==='stop'?'Sequência interrompida.':'Contato registrado. Nenhuma mensagem foi enviada pelo sistema.');
}

import {consentRecord,readIndustrialWhatsapp} from '@/lib/prospecting/industrial-whatsapp';
export async function saveIndustrialWhatsapp(id:string,fd:FormData){
 const {supabase,profile}=await requireModule('prospeccao');const back=fd.get('radar_overlay')==='1'?path+'?empresa='+encodeURIComponent(id):'/prospeccao/'+id;
 if(profile.role!=='admin'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))return flash(path,'err','Apenas administradores podem configurar o envio.');
 const {data:p,error}=await supabase.from('prospects').select('id,status,lead_id,prospect_campaigns(name)').eq('id',id).maybeSingle();
 const c=Array.isArray(p?.prospect_campaigns)?p?.prospect_campaigns[0]:p?.prospect_campaigns;
 if(error||!p||!isIndustrialCampaign(c?.name))return flash(back,'err','Prospecto industrial indisponível.');
 const mode=String(fd.get('mode')??'');const fresh=mode==='consent'&&fd.get('confirmed')==='on'?consentRecord(String(fd.get('phone')??''),String(fd.get('evidence')??'')):null;
 let valid=false;
 const saved=await patchQualification(supabase,id,profile.id,{},previous=>{
 const old=readIndustrialWhatsapp(previous),seq=readIndustrialSequence(previous);
 if(mode==='consent'&&fresh&&!old&&(!seq||seq.channel==='whatsapp')&&!p.lead_id&&['novo','analisado','aprovado'].includes(p.status)){valid=true;return {...previous,industrialWhatsapp:fresh};}
 if(mode==='enable'&&old&&!old.repliedAt&&!old.revokedAt&&!old.claim&&!seq&&fd.get('confirmed')==='on'&&!p.lead_id&&['novo','analisado','aprovado'].includes(p.status)){valid=true;return {...previous,industrialWhatsapp:{...old,enabled:true}};}
 if(mode==='pause'&&old){valid=true;return {...previous,industrialWhatsapp:{...old,enabled:false}};}
 if(mode==='revoke'&&old){valid=true;return {...previous,industrialWhatsapp:{...old,enabled:false,revokedAt:new Date().toISOString()}};}
 return previous;
 });
 if(!valid||!saved)return flash(back,'err','Ação não permitida ou registro alterado. Confira autorização, status e sequência.');
 revalidatePath('/prospeccao/'+id);revalidatePath(path);return flash(back,'ok','Configuração de WhatsApp registrada. Nenhum envio iniciado nesta ação.');
}

import {createAdminClient} from '@/lib/supabase/admin';
import {runIndustrialAgent} from '@/lib/prospecting/industrial-agent-run';
export async function qualifyIndustrialNow(){
 const {profile}=await requireModule('prospeccao');
 if(profile.role!=='admin')return flash(path,'err','Somente administradores podem executar o agente.');
 let result:Awaited<ReturnType<typeof runIndustrialAgent>>;
 try{result=await runIndustrialAgent(createAdminClient(),3);}catch{return flash(path,'err','Não foi possível executar a qualificação automática.');}
 revalidatePath(path);return flash(path,'ok',result.updated+' fichas atualizadas · '+result.diagnostics+' diagnósticos · '+result.failed+' falhas · '+result.remaining+' na fila. Nenhuma mensagem enviada.');
}

export async function diagnoseIndustrialNow(id:string){
 const {profile}=await requireModule('prospeccao');
 if(profile.role!=='admin'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))return flash(path,'err','Acesso inválido.');
 const back=path+'?empresa='+encodeURIComponent(id);
 let result:Awaited<ReturnType<typeof runIndustrialAgent>>;
 try{result=await runIndustrialAgent(createAdminClient(),1,new Date(),id);}catch{return flash(back,'err','Não foi possível executar o diagnóstico.');}
 revalidatePath('/prospeccao/'+id);revalidatePath(path);return flash(back,result.diagnostics?'ok':'err',result.diagnostics?'Diagnóstico atualizado. Nenhuma mensagem enviada.':'Diagnóstico ainda pendente ou empresa indisponível. Confira as evidências.');
}
