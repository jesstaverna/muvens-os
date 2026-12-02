import Link from 'next/link';
import type {SupabaseClient} from '@supabase/supabase-js';
import {SERVICE_LABEL} from '@/lib/proposal-templates';
import {MarketDemandCards} from './MarketDemandCards';
import {groupRecommendations,type RecommendationRow} from '@/lib/prospecting/market-recommendations';
export async function MarketRecommendations({supabase}:{supabase:SupabaseClient}){
 const {data,error,count}=await supabase.from('prospects').select('score,status,source,recommended_service,prospect_campaigns(niche,city)',{count:'exact'}).neq('source','inbound').in('status',['analisado','aprovado']).gt('score',60).order('score',{ascending:false}).order('id').limit(500);
 const rows=(data??[]) as unknown as RecommendationRow[];
 const recommendations=error?[]:groupRecommendations(rows);
 return <section className="card mb-5 space-y-3">
 <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-semibold">Oportunidades recomendadas</h2><p className="text-xs text-muted">Nichos e regiões com sinais de necessidade digital na base interna. Não representam volume de buscas nem intenção de compra.</p></div><Link href="/inteligencia-mercado" className="btn btn-sm">Inteligência de Mercado →</Link></div>
 {error?<p className="text-sm text-warn">Dados internos indisponíveis.</p>:!recommendations.length?<p className="text-sm text-muted">Ainda não há grupos com prospectos analisados acima de 60. Consulte a inteligência de mercado para iniciar uma busca por nicho e cidade.</p>:<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{recommendations.slice(0,6).map(r=><article key={JSON.stringify([r.niche,r.city,r.service])} className="rounded-xl border border-line p-3 space-y-2"><div className="flex justify-between gap-2"><div><h3 className="font-semibold">{r.niche}</h3><p className="text-xs text-muted">{r.city}</p></div><span className="font-semibold text-ok">{r.count}</span></div><p className="text-sm">{SERVICE_LABEL[r.service]??r.service}</p><p className="text-xs text-muted">{r.count} prospectos · média técnica {r.average}/100</p><Link className="btn btn-sm" href={'/prospeccao?tab=campanhas&'+new URLSearchParams({niche:r.niche,city:r.city,service:SERVICE_LABEL[r.service]??r.service}).toString()}>Buscar empresas →</Link></article>)}</div>}
 <MarketDemandCards supabase={supabase}/>
 <p className="text-xs text-muted">Base consultada: {rows.length} de {count??'total desconhecido'} registros elegíveis, até 500. Valide as hipóteses com dados regionais antes de investir.</p>
 </section>
}
