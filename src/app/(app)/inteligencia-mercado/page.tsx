import { Radar } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { requireModule } from '@/lib/session';
import { summarizeProspects } from '@/lib/market-intelligence';
import { MarketWorkspace } from './MarketWorkspace';
import {batchSchema,type SavedBatch} from '@/lib/market-history';
export const dynamic='force-dynamic';
export const metadata={title:'Inteligência de Mercado'};
export default async function MarketIntelligence(){
  const {supabase,profile}=await requireModule('inteligencia-mercado');
  const canRead=profile.role==='admin'||profile.role==='comercial';
  const result=canRead?await supabase.from('prospects').select('category,score,status,prospect_campaigns(city)',{count:'exact'}).neq('source','inbound').not('status','in','(descartado,convertido)').order('score',{ascending:false,nullsFirst:false}).order('id').limit(1000):null;
  const rows=(result&&!result.error?result.data??[]:[]).map(r=>({...r,city:(Array.isArray(r.prospect_campaigns)?r.prospect_campaigns[0]:r.prospect_campaigns)?.city??null}));
  const summary=summarizeProspects(rows);
  
  const history=await supabase.from('market_research_batches').select('id,niche,region,start_month,end_month,observed_on,keywords,created_at',{count:'exact'}).order('observed_on',{ascending:false}).order('created_at',{ascending:false}).limit(100);
  const batches:SavedBatch[]=[];
  for(const r of history.data??[]){const p=batchSchema.safeParse({niche:r.niche,region:r.region,startMonth:r.start_month.slice(0,7),endMonth:r.end_month.slice(0,7),observedOn:r.observed_on,rows:r.keywords});if(p.success)batches.push({...p.data,id:r.id,createdAt:r.created_at});}
  return <>
    <PageHeader title="Inteligência de Mercado" subtitle="Escolha nichos, regiões e ofertas com evidências de demanda." icon={Radar} actions={<a className="btn btn-sm" href="https://ads.google.com/aw/keywordplanner/" target="_blank" rel="noreferrer">Planejador de palavras-chave ↗</a>}/>
    {canRead&&<p className="mb-4 text-xs text-muted">{result?.error?'Não foi possível consultar a prospecção.':`Base interna: ${rows.length} de ${result?.count??'total indisponível'} registros acessíveis (até 1.000); cidade de campanha, não endereço confirmado.`}</p>}
    <MarketWorkspace summary={summary} canRead={canRead&&!result?.error} initialBatches={batches} historyError={!!history.error} historyTotal={history.count??null}/>
  </>;
}
