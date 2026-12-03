import Link from 'next/link';
import {PageHeader,Stat,Field} from '@/components/ui';
import {SubmitButton} from '@/components/SubmitButton';
import {requireModule} from '@/lib/session';
import {placesConfigured} from '@/integrations/google-places';
import {INDUSTRIAL_CITIES,INDUSTRIAL_WEEKLY_GOAL,isIndustrialCampaign} from '@/lib/prospecting/industrial';
import {prepareIndustrial} from './actions';
import {runCampaign} from '../actions';
export const dynamic='force-dynamic';
export const maxDuration=60;
export default async function IndustrialPage(){
 const {supabase,profile}=await requireModule('prospeccao');
 const {data,error}=await supabase.from('prospect_campaigns').select('id,name,niche,city,status,auto_weekly,last_auto_run_at').order('created_at',{ascending:false});
 const campaigns=(data??[]).filter(c=>isIndustrialCampaign(c.name));
 const ids=campaigns.map(c=>c.id);
 const result=ids.length?await supabase.from('prospects').select('id,name,category,address,score,status,analyzed_at,campaign_id').in('campaign_id',ids).order('score',{ascending:false,nullsFirst:false}).limit(300):{data:[],error:null};
 const rows=result.data??[];
 return <><PageHeader title="Radar Industrial" subtitle="Fabricantes B2B do Paraná · descoberta e pré-qualificação" actions={<Link href="/prospeccao" className="btn btn-sm">Voltar à prospecção</Link>}/>
 <div className="grid gap-3 sm:grid-cols-3 mb-4"><Stat label="Meta por lote" value={INDUSTRIAL_WEEKLY_GOAL} hint="Até 10 candidatos por segmento"/><Stat label="Candidatos na lista" value={result.error?'—':rows.length} hint="Até 300 registros; não equivale a qualificados"/><Stat label="Campanhas" value={error?'—':campaigns.length} hint="Pesquisa recorrente é configurada nas campanhas"/></div>
 <section className="card space-y-3 mb-4"><h2 className="font-semibold">Perfil industrial</h2><p className="text-sm text-muted">Máquinas e equipamentos, autopeças e metalurgia. Priorizar Curitiba e RMC. Porte 20–300, Instagram 2–30 mil seguidores, identidade inconsistente, bio sem CTA, sem landing page e sem anúncios ativos verificados. Dados não encontrados ficam pendentes.</p>
 {profile.role==='admin'&&<form action={prepareIndustrial} className="flex flex-wrap items-end gap-3"><Field label="Cidade"><select name="city" className="input">{INDUSTRIAL_CITIES.map(c=><option key={c}>{c}</option>)}</select></Field><SubmitButton className="btn btn-primary" pendingText="Preparando…">Preparar 3 pesquisas</SubmitButton></form>}
 <p className="text-xs text-muted">Preparar não consome consultas nem liga a recorrência. Cada pesquisa manual usa Google Places; custos dependem do Google Cloud. A aprovação e o envio não são habilitados por este radar.</p></section>
 <section className="card space-y-3 mb-4"><h2 className="font-semibold">Pesquisas</h2>{error?<p className="text-warn">Não foi possível carregar as campanhas.</p>:campaigns.length===0?<p className="text-muted text-sm">Prepare o primeiro lote em Curitiba.</p>:campaigns.map(c=><div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"><div><b className="text-sm">{c.niche} · {c.city}</b><p className="text-xs text-muted">{c.status} · {c.auto_weekly?'recorrente':'manual'}</p></div>{c.status==='ativa'&&placesConfigured()&&<form action={runCampaign.bind(null,c.id)}><SubmitButton className="btn btn-sm" pendingText="Buscando…" confirm="Iniciar consulta ao Google Places? Ela pode gerar custos.">Buscar agora</SubmitButton></form>}</div>)}<Link href="/prospeccao?tab=campanhas" className="btn btn-sm">Gerenciar recorrência nas campanhas</Link></section>
 <section className="card space-y-3"><h2 className="font-semibold">Fila de pré-qualificação</h2><p className="text-xs text-muted">Score técnico existente não confirma porte, seguidores ou anúncios. Abra uma empresa para validar as evidências e preparar a abordagem. Nenhuma das contagens acima indica qualificação completa.</p>{result.error?<p className="text-warn">Lista indisponível.</p>:rows.length===0?<p className="text-sm text-muted">Ainda não há candidatos nesta lista.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Empresa','Categoria / endereço','Score técnico','Status'].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead><tbody>{rows.map(p=><tr key={p.id} className="border-t border-line"><td className="p-2"><Link href={'/prospeccao/'+p.id} className="underline">{p.name}</Link></td><td className="p-2">{p.category??'—'}<p className="text-xs text-muted">{p.address}</p></td><td className="p-2">{p.score??'—'}</td><td className="p-2">{p.status}</td></tr>)}</tbody></table></div>}</section></>;
}
