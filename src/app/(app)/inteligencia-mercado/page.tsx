import { Radar } from 'lucide-react';
import { PageHeader, Stat } from '@/components/ui';
import { requireModule } from '@/lib/session';
import { summarizeProspects } from '@/lib/market-intelligence';
import { MarketWorkspace } from './MarketWorkspace';
export const dynamic='force-dynamic';
export const metadata={title:'Inteligência de Mercado'};
export default async function MarketIntelligence(){
  const {supabase,profile}=await requireModule('inteligencia-mercado');
  const canRead=profile.role==='admin'||profile.role==='comercial';
  const result=canRead?await supabase.from('prospects').select('category,score,status,prospect_campaigns(city)',{count:'exact'}).order('id').limit(1000):null;
  const rows=(result&&!result.error?result.data??[]:[]).map(r=>({...r,city:(Array.isArray(r.prospect_campaigns)?r.prospect_campaigns[0]:r.prospect_campaigns)?.city??null}));
  const summary=summarizeProspects(rows);
  const qualified=summary.reduce((s,x)=>s+x.qualified,0);
  return <>
    <PageHeader title="Inteligência de Mercado" subtitle="Escolha nichos, regiões e ofertas com evidências de demanda." icon={Radar} actions={<a className="btn btn-sm" href="https://ads.google.com/aw/keywordplanner/" target="_blank" rel="noreferrer">Planejador de palavras-chave ↗</a>}/>
    {canRead&&<section className="mb-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Prospectos na amostra" value={result?.error?'—':rows.length} hint="Dados internos"/>
        <Stat label="Oportunidades qualificadas" value={result?.error?'—':qualified} hint="Score de prospecção acima de 60"/>
        <Stat label="Cidades de campanha" value={result?.error?'—':new Set(rows.map(r=>r.city).filter(Boolean)).size} hint="Não representa todo o mercado"/>
      </div>
      {result?.error?<p className="mt-3 text-sm text-danger">Não foi possível consultar a prospecção.</p>:<p className="mt-3 text-xs text-muted">Amostra de {rows.length} de {result?.count??'total indisponível'} registros acessíveis; limite de 1.000. Cidade corresponde à campanha de origem, não ao endereço confirmado.</p>}
    </section>}
    <MarketWorkspace summary={summary} canRead={canRead&&!result?.error}/>
  </>;
}
