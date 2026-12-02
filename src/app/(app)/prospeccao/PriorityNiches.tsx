import Link from 'next/link';
import {ArrowUpRight,Flame} from 'lucide-react';
import {PRIORITY_NICHES,prepareNicheSearchHref} from '@/lib/prospecting/priority-niches';

/** Sugestões editoriais para aquisição da agência; não são leads nem dados de demanda medidos. */
export function PriorityNiches({city}:{city?:string}){
  return <section aria-labelledby="priority-niches-title" className="space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-lime" aria-hidden/>
          <h3 id="priority-niches-title" className="text-base font-semibold">
            Nichos quentes para testar
          </h3>
        </div>
        <p className="mt-1 max-w-3xl text-xs leading-5 text-muted">
          Curadoria comercial da Muvens: segmentos com afinidade para sites, SEO e captação.
          Não é ranking de demanda comprovada nem nota atribuída às empresas.
        </p>
      </div>
      <span className="rounded-full border border-line bg-subtle/50 px-3 py-1.5 text-[11px] text-muted">
        {PRIORITY_NICHES.length} possibilidades
      </span>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {PRIORITY_NICHES.map(n=><article key={n.id}
        className="group flex min-h-[180px] flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-lime/40">
        <div className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h4 className="text-[13px] font-semibold leading-5">{n.label}</h4>
            {n.focus==='principal'&&<span className="shrink-0 rounded-md border border-lime/30 bg-lime/10 px-1.5 py-1 text-[10px] font-semibold text-fg">
              Foco Muvens
            </span>}
          </div>
          <p className="text-xs leading-5 text-muted">{n.why}</p>
          <p className="text-[11px] leading-5">
            <span className="text-muted">Oferta inicial:</span> {n.offer}
          </p>
        </div>
        <Link href={prepareNicheSearchHref(n.term,city)}
          className="inline-flex w-fit items-center gap-1.5 rounded-md text-xs font-semibold text-lime hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime">
          Preparar busca <ArrowUpRight className="h-3.5 w-3.5" aria-hidden/>
        </Link>
      </article>)}
    </div>
    <p className="text-[11px] leading-5 text-muted">
      O atalho apenas preenche nicho e cidade; a busca no Google Maps só acontece ao clicar em
      “Buscar prospectos”. Novas empresas só aparecerão no Radar após receberem nota acima de 60.
    </p>
  </section>;
}
