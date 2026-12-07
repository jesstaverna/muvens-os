import {notFound} from 'next/navigation';
import {requireModule} from '@/lib/session';
import {LeadDetailContent} from '../../LeadDetailContent';
import {LeadDetailOverlay} from '../../LeadDetailOverlay';
import {leadNeighbors,leadView,PAID_LEAD_SOURCES,type LeadModalFilters} from '@/lib/leads/modal-navigation';

export default async function InterceptedLeadDetail({
  params,searchParams
}:{
  params:Promise<{id:string}>;
  searchParams:Promise<{from?:string;q?:string;owner?:string;origin?:string;channel?:string;scope?:string}>;
}){
  const {id}=await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    notFound();
  const {supabase}=await requireModule('crm');
  const {data:lead,error:leadError}=await supabase.from('leads')
    .select('id,name,company,stage_id,pipeline_stages(name)')
    .eq('id',id).maybeSingle();
  if(leadError||!lead)notFound();

  const sp=await searchParams;
  const q=(sp.q??'').replace(/[%,()]/g,' ').trim().slice(0,80);
  const owner=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.owner??'')
    ?sp.owner:undefined;
  const origin=['quote','sites','diagnostico','gmn','meta_gmn'].includes(sp.origin??'')?sp.origin:undefined;
  const scope=sp.scope==='paid'?'paid':'all';
  const channels:string[]=scope==='paid'?[...PAID_LEAD_SOURCES]:[...PAID_LEAD_SOURCES,'Google Orgânico','Social Orgânico','Tráfego Direto','Outros'];
  const channel=channels.includes(sp.channel??'')?sp.channel:undefined;
  const filters:LeadModalFilters={from:leadView(sp.from),q,owner,origin,channel,scope};

  // Navegação entre cards do recorte atual, respeitando os mesmos filtros e RLS.
  let query=supabase.from('leads').select('id,name').order('created_at',{ascending:false}).limit(500);
  if(q)query=query.or(`name.ilike.%${q}%,company.ilike.%${q}%,email.ilike.%${q}%`);
  if(owner)query=query.eq('owner_id',owner);
  if(origin==='quote')query=query.or('form_name.eq.LP Criação de Sites,notes.ilike.*origem formulario: LP Criação de Sites*');
  else if(origin)query=query.eq('form_origin',origin);
  if(scope==='paid')query=query.in('source',[...PAID_LEAD_SOURCES]);
  if(channel)query=query.eq('source',channel);
  const {data:visible,error:neighborsError}=await query;
  const {previous,next}=neighborsError?{previous:null,next:null}:leadNeighbors(visible??[],id);

  const stage=Array.isArray(lead.pipeline_stages)
    ?lead.pipeline_stages[0]:lead.pipeline_stages;
  return <LeadDetailOverlay
    key={id}
    id={id} name={lead.name} company={lead.company}
    stage={stage?.name??'Sem etapa'} filters={filters}
    previous={previous} next={next}>
    <LeadDetailContent params={Promise.resolve({id})} embedded/>
  </LeadDetailOverlay>;
}
