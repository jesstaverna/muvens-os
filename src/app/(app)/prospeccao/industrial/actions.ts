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
 const back='/prospeccao/'+id;
 if(!['admin','comercial'].includes(profile.role))return flash(back,'err','Sem permissão para qualificar.');
 const {data:p,error}=await supabase.from('prospects').select('id,source,status,lead_id,prospect_campaigns(name)').eq('id',id).maybeSingle();
 const campaign=Array.isArray(p?.prospect_campaigns)?p?.prospect_campaigns[0]:p?.prospect_campaigns;
 if(error||!p||p.source==='inbound'||p.lead_id||['descartado','respondeu','convertido'].includes(p.status)||!isIndustrialCampaign(campaign?.name))return flash(back,'err','Prospecto industrial indisponível.');
 const parsed=readIndustrialForm(fd);if(!parsed.success)return flash(back,'err',parsed.error.issues[0]?.message??'Dados inválidos.');
 const saved=await patchQualification(supabase,id,profile.id,{},previous=>({...previous,industrial:parsed.data}));
 if(!saved)return flash(back,'err','Não foi possível salvar; pode haver uma edição simultânea. Reabra e tente novamente.');
 revalidatePath(back);revalidatePath(path);return flash(back,'ok','Evidências industriais salvas. Nenhum envio iniciado.');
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
