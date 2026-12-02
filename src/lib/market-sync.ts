import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {adsMarketStatus,fetchMarketMetrics} from '@/integrations/google-ads-market';
import {marketSyncPlan} from './google-ads-market';
import {canonicalBatch} from './market-history';
import {pilotDay} from './prospecting/pilot-plan';
export async function runMarketSync(db:SupabaseClient,now=new Date()){
 const status=adsMarketStatus();if(!status.configured||!status.enabled)return {skipped:'Integração Google Ads não habilitada'};
 const plan=marketSyncPlan(pilotDay(now));if(!plan)return {skipped:'Fora da janela mensal de coleta'};
 const actor=process.env.GOOGLE_ADS_MARKET_ACTOR_ID!;
 if(!/^[a-f0-9-]{36}$/i.test(actor))throw Error('Responsável de coleta inválido');
 const user=await db.from('profiles').select('id').eq('id',actor).eq('role','admin').eq('active',true).maybeSingle();if(user.error||!user.data)throw Error('Responsável administrador não validado');
 const claim=await db.from('market_sync_runs').insert({run_day:plan.observedOn,niche:plan.niche,region:plan.region});if(claim.error?.code==='23505')return {skipped:'Coleta diária já reservada'};if(claim.error)throw Error('Não foi possível reservar coleta');
 try{
 const b=await fetchMarketMetrics(plan);
 if(b){const fingerprint=createHash('sha256').update(canonicalBatch(b)).digest('hex');
 const saved=await db.from('market_research_batches').insert({niche:b.niche,region:b.region,start_month:b.startMonth+'-01',end_month:b.endMonth+'-01',observed_on:b.observedOn,keywords:b.rows,fingerprint,created_by:actor,source:'google_ads_api'});if(saved.error&&saved.error.code!=='23505')throw Error('Não foi possível salvar métricas');}
 const done=await db.from('market_sync_runs').update({status:b?'completed':'empty',rows_count:b?.rows.length??0,finished_at:new Date().toISOString()}).eq('run_day',plan.observedOn);if(done.error)throw Error('Não foi possível registrar conclusão');
 return {status:b?'completed':'empty',rows:b?.rows.length??0};
 }catch(e){await db.from('market_sync_runs').update({status:'failed',error:(e instanceof Error?e.message:'Falha desconhecida').slice(0,200),finished_at:new Date().toISOString()}).eq('run_day',plan.observedOn);return {error:'Coleta não concluída'};}
}
