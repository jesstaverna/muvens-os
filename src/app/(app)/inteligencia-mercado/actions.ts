'use server';
import {createHash} from 'node:crypto';
import {requireModule} from '@/lib/session';
import {revalidatePath} from 'next/cache';
import {batchSchema,canonicalBatch,type SavedBatch} from '@/lib/market-history';
import {adsMarketStatus,fetchMarketMetrics} from '@/integrations/google-ads-market';
import {requestedMarketPlan} from '@/lib/google-ads-market';
import {createAdminClient} from '@/lib/supabase/admin';
import {parseKeywordRows} from '@/lib/market-intelligence';
export async function saveMarketResearch(input:{niche:string;region:string;startMonth:string;endMonth:string;observedOn:string;raw:string}):Promise<{ok:true;batch:SavedBatch}|{ok:false;message:string}>{
 const {supabase,profile}=await requireModule('inteligencia-mercado');
 if(!['admin','comercial','trafego'].includes(profile.role))return {ok:false,message:'Sem permissão.'};
 if(!input||typeof input.raw!=='string'||input.raw.length>100000)return {ok:false,message:'Arquivo de pesquisa inválido ou grande demais.'};
 const parsed=parseKeywordRows(input.raw);if(parsed.errors)return {ok:false,message:'Revise as linhas '+parsed.invalidLines.slice(0,8).join(', ')+'. Informe a palavra-chave e os campos separados por ponto e vírgula ou tabulação.'};
 if(!parsed.rows.length||parsed.rows.every(r=>r.volume===null&&r.bidLow===null&&r.bidHigh===null&&r.competition==='—'))return {ok:false,message:'Inclua ao menos uma métrica real do Planejador. Uma lista de termos não é uma pesquisa concluída.'};
 const v=batchSchema.safeParse({...input,rows:parsed.rows});
 if(!v.success)return {ok:false,message:v.error.issues[0]?.message??'Dados inválidos.'};
 const b=v.data;const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(b.observedOn>today)return {ok:false,message:'Data de coleta não pode estar no futuro.'};
 const fingerprint=createHash('sha256').update(canonicalBatch(b)).digest('hex');
 const {data,error}=await supabase.from('market_research_batches').insert({niche:b.niche,region:b.region,start_month:b.startMonth+'-01',end_month:b.endMonth+'-01',observed_on:b.observedOn,keywords:b.rows,fingerprint,created_by:profile.id}).select('id,created_at').single();
 if(error||!data)return {ok:false,message:error?.code==='23505'?'Esta pesquisa já foi registrada.':'Não foi possível salvar a pesquisa.'};
 revalidatePath('/inteligencia-mercado');return {ok:true,batch:{...b,id:data.id,createdAt:data.created_at}};
}

export async function researchMarket(input:{niche:string;region:string;startMonth:string;endMonth:string}):Promise<{ok:true;batch:SavedBatch;cached:boolean}|{ok:false;message:string}>{
 const {supabase,profile}=await requireModule('inteligencia-mercado');
 if(!['admin','comercial','trafego'].includes(profile.role))return {ok:false,message:'Sem permissão.'};
 if(!input||typeof input.niche!=='string'||typeof input.region!=='string'||typeof input.startMonth!=='string'||typeof input.endMonth!=='string')return {ok:false,message:'Seleção inválida.'};
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const existing=await supabase.from('market_research_batches').select('id,niche,region,start_month,end_month,observed_on,keywords,created_at,source').eq('niche',input.niche).eq('region',input.region).eq('start_month',input.startMonth+'-01').eq('end_month',input.endMonth+'-01').order('observed_on',{ascending:false}).order('created_at',{ascending:false}).limit(1).maybeSingle();
 const read=(r:NonNullable<typeof existing.data>):SavedBatch|null=>{const b=batchSchema.safeParse({niche:r.niche,region:r.region,startMonth:r.start_month.slice(0,7),endMonth:r.end_month.slice(0,7),observedOn:r.observed_on,rows:r.keywords});return b.success?{...b.data,id:r.id,createdAt:r.created_at,source:r.source==='google_ads_api'?'google_ads_api':'manual'}:null;};
 const saved=existing.data?read(existing.data):null;
 const status=adsMarketStatus();
 if(saved&&(!status.configured||!status.enabled||saved.observedOn===today))return {ok:true,batch:saved,cached:true};
 if(!status.configured||!status.enabled)return {ok:false,message:'Não há pesquisa salva para esta seleção. Google Ads ainda não está conectado/habilitado. Consulte o Planejador e importe as métricas reais abaixo.'};
 if(profile.role!=='admin')return saved?{ok:true,batch:saved,cached:true}:{ok:false,message:'Solicite uma nova coleta ao administrador.'};
 const plan=requestedMarketPlan(input,today);
 if(!plan)return {ok:false,message:'Selecione uma região suportada e até 12 meses completos. Região metropolitana e região personalizada exigem importação manual.'};
 try{
  const b=await fetchMarketMetrics(plan);
  if(!b)return saved?{ok:true,batch:saved,cached:true}:{ok:false,message:'O Google não retornou métricas completas para o período. Tente meses anteriores.'};
  const fingerprint=createHash('sha256').update(canonicalBatch(b)).digest('hex');
  const db=createAdminClient();
  const r=await db.from('market_research_batches').insert({niche:b.niche,region:b.region,start_month:b.startMonth+'-01',end_month:b.endMonth+'-01',observed_on:b.observedOn,keywords:b.rows,fingerprint,created_by:profile.id,source:'google_ads_api'}).select('id,created_at').single();
  if(r.error||!r.data){if(saved)return {ok:true,batch:saved,cached:true};return {ok:false,message:'Não foi possível salvar a coleta. Consulte o histórico.'};}
  revalidatePath('/inteligencia-mercado');return {ok:true,batch:{...b,id:r.data.id,createdAt:r.data.created_at,source:'google_ads_api'},cached:false};
 }catch{return saved?{ok:true,batch:saved,cached:true}:{ok:false,message:'Não foi possível consultar o Google Ads. Verifique as permissões da integração ou importe os dados do Planejador.'};}
}
