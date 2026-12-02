import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {placesConfigured,searchPlaces} from '@/integrations/google-places';
import {insertPlaces} from './recurring';
import {analyzeMany} from './pipeline';
import {pilotDay,pilotTarget,validPilotLimit,validPilotScore} from './pilot-plan';
export async function runProspectPilot(db:SupabaseClient,now=new Date()){
 const {data:s,error}=await db.from('prospect_pilot_settings').select('enabled,daily_limit,min_score,cost_acknowledged').eq('id',1).single();
 if(error)throw Error('Configuração do piloto indisponível');
 if(!s?.enabled||!s.cost_acknowledged)return {skipped:'Piloto pausado'};
 if(!placesConfigured())return {skipped:'Google Places não configurado'};
 if(!validPilotLimit(s.daily_limit)||!validPilotScore(s.min_score))throw Error('Limites inválidos');
 const day=pilotDay(now),target=pilotTarget(day);
 // Uma única reserva diária, inclusive em caso de chamadas concorrentes ou timeout. Não repetir cobrança automaticamente.
 const claim=await db.from('prospect_pilot_runs').insert({run_day:day,...target,requested:s.daily_limit,min_score:s.min_score}).select('id').single();
 if(claim.error?.code==='23505')return {skipped:'Execução diária já reservada'};
 if(claim.error||!claim.data)throw Error('Não foi possível reservar execução');
 const runId=claim.data.id;let found=0,created=0,duplicates=0,analyzed=0,qualified=0;
 try{
  const check=await db.from('prospect_pilot_settings').select('enabled,cost_acknowledged').eq('id',1).single();
  if(check.error||!check.data?.enabled||!check.data.cost_acknowledged)throw Error('Piloto pausado antes da busca');
  const result=(await searchPlaces(target.niche,target.city,s.daily_limit,1)).slice(0,s.daily_limit);found=result.length;
  if(found){
   const name='Piloto · '+target.niche+' ('+target.city+')';
   const existing=await db.from('prospect_campaigns').select('id').eq('name',name).eq('status','ativa').eq('auto_weekly',false).limit(1).maybeSingle();
   if(existing.error)throw Error('Não foi possível consultar campanha');
   let campaignId=existing.data?.id;
   if(!campaignId){const c=await db.from('prospect_campaigns').insert({name,...target,max_results:s.daily_limit,auto_weekly:false}).select('id').single();if(c.error||!c.data)throw Error('Não foi possível criar campanha');campaignId=c.data.id;}
   const inserted=await insertPlaces(db,campaignId,result,{pilotRunId:runId});created=inserted.created;duplicates=inserted.dup;
   await db.from('prospect_pilot_runs').update({found,created,duplicates}).eq('id',runId);
   if(inserted.ids.length){const a=await analyzeMany(db,inserted.ids,{concurrency:3,deadlineMs:20000,site:{withPageSpeed:false}});analyzed=a.analyzed;
    const q=await db.from('prospects').select('id',{count:'exact',head:true}).eq('pilot_run_id',runId).gte('score',s.min_score).is('analysis_error',null);if(q.error)throw Error('Não foi possível contar a triagem');qualified=q.count??0;}
  }
  const status=analyzed<created||created+duplicates<found?'partial':'completed';
  const finish=await db.from('prospect_pilot_runs').update({status,found,created,duplicates,analyzed,qualified,finished_at:new Date().toISOString()}).eq('id',runId);if(finish.error)throw Error('Não foi possível finalizar registro');
  return {status,found,created,duplicates,analyzed,qualified};
 }catch(e){await db.from('prospect_pilot_runs').update({status:'failed',found,created,duplicates,analyzed,qualified,error:(e instanceof Error?e.message:'Falha desconhecida').slice(0,300),finished_at:new Date().toISOString()}).eq('id',runId);return {error:'Execução não concluída; consulte o histórico'};}
}
