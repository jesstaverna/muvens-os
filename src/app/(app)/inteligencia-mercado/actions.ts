'use server';
import {createHash} from 'node:crypto';
import {requireModule} from '@/lib/session';
import {revalidatePath} from 'next/cache';
import {batchSchema,canonicalBatch,type SavedBatch} from '@/lib/market-history';
import {parseKeywordRows} from '@/lib/market-intelligence';
export async function saveMarketResearch(input:{niche:string;region:string;startMonth:string;endMonth:string;observedOn:string;raw:string}):Promise<{ok:true;batch:SavedBatch}|{ok:false;message:string}>{
 const {supabase,profile}=await requireModule('inteligencia-mercado');
 if(!['admin','comercial','trafego'].includes(profile.role))return {ok:false,message:'Sem permissão.'};
 if(!input||typeof input.raw!=='string'||input.raw.length>100000)return {ok:false,message:'Arquivo de pesquisa inválido ou grande demais.'};
 const parsed=parseKeywordRows(input.raw);if(parsed.errors)return {ok:false,message:'Há '+parsed.errors+' linhas inválidas. Corrija antes de salvar.'};
 const v=batchSchema.safeParse({...input,rows:parsed.rows});
 if(!v.success)return {ok:false,message:v.error.issues[0]?.message??'Dados inválidos.'};
 const b=v.data;const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(b.observedOn>today)return {ok:false,message:'Data de coleta não pode estar no futuro.'};
 const fingerprint=createHash('sha256').update(canonicalBatch(b)).digest('hex');
 const {data,error}=await supabase.from('market_research_batches').insert({niche:b.niche,region:b.region,start_month:b.startMonth+'-01',end_month:b.endMonth+'-01',observed_on:b.observedOn,keywords:b.rows,fingerprint,created_by:profile.id}).select('id,created_at').single();
 if(error||!data)return {ok:false,message:error?.code==='23505'?'Esta pesquisa já foi registrada.':'Não foi possível salvar a pesquisa.'};
 revalidatePath('/inteligencia-mercado');return {ok:true,batch:{...b,id:data.id,createdAt:data.created_at}};
}
