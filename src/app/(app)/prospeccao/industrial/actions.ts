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
