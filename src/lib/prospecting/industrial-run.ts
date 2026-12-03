import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {placesConfigured,searchPlaces} from '@/integrations/google-places';
import {normPhone} from '@/lib/domain';
import {INDUSTRIAL_LIMIT,INDUSTRIAL_PREFIX} from './industrial';
import {industrialWeekPlan,type IndustrialCampaign} from './industrial-week';
import {insertPlaces} from './recurring';
export async function runIndustrialWeek(db:SupabaseClient,now=new Date()){
 if(!placesConfigured())return {skipped:'Google Places não configurado'};
 const {data,error}=await db.from('prospect_campaigns').select('id,name,niche,city,status,auto_weekly,last_auto_run_at').like('name',INDUSTRIAL_PREFIX+'%').limit(1000);
 if(error||(data??[]).length>=1000)throw Error('Campanhas industriais indisponíveis');
 const plan=industrialWeekPlan((data??[]) as IndustrialCampaign[],now);
 if(!plan.selected.length)return {skipped:'Nenhuma consulta industrial disponível nesta semana',city:plan.city};
 const results=await Promise.all(plan.selected.map(async c=>{
  const result={niche:c.niche,found:0,created:0,duplicates:0,crmDuplicates:0,error:null as string|null};
  try{
   // Reserve before paid query. No retries of a reserved query, even after timeout.
   const claim=await db.from('prospect_campaigns').update({last_auto_run_at:now.toISOString()}).eq('id',c.id).eq('status','ativa').eq('auto_weekly',true).or('last_auto_run_at.is.null,last_auto_run_at.lt.'+plan.start).select('id').maybeSingle();
   if(claim.error)throw Error('Não foi possível reservar a consulta');
   if(!claim.data)return {...result,skipped:true};
   const places=(await searchPlaces(c.niche,c.city,INDUSTRIAL_LIMIT,1)).slice(0,INDUSTRIAL_LIMIT);result.found=places.length;
   // Compare public business phone and exact CRM company name. The database also
   // deduplicates existing prospect records by place id, domain and e-mail.
   const phones=[...new Set(places.map(p=>normPhone(p.phone)).filter((p):p is string=>!!p))],names=[...new Set(places.map(p=>p.name))];
   const [byPhone,byName]=await Promise.all([phones.length?db.from('leads').select('phone_norm').in('phone_norm',phones):Promise.resolve({data:[],error:null}),names.length?db.from('leads').select('company').in('company',names):Promise.resolve({data:[],error:null})]);
   if(byPhone.error||byName.error)throw Error('Não foi possível verificar duplicidades no CRM');
   const phoneSet=new Set((byPhone.data??[]).map(p=>p.phone_norm)),nameSet=new Set((byName.data??[]).map(p=>p.company));
   const fresh=places.filter(p=>!phoneSet.has(normPhone(p.phone))&&!nameSet.has(p.name));
   result.crmDuplicates=places.length-fresh.length;
   const inserted=await insertPlaces(db,c.id,fresh);result.created=inserted.created;result.duplicates=inserted.dup;
   if(result.created+result.duplicates!==fresh.length)result.error='Alguns registros não foram gravados; revisar histórico';
  }catch(e){result.error=(e instanceof Error?e.message:'Falha desconhecida').slice(0,200);}
  return result;
 }));
 return {week:plan.start,city:plan.city,results,created:results.reduce((n,r)=>n+r.created,0),partial:results.some(r=>!!r.error)};
}
