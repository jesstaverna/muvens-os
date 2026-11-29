/** Visualizações compactas para o resumo executivo da Muvens.
 * Somente dados recebidos das consultas; sem números ou séries de demonstração.
 */
import { moneyCompact } from '@/lib/format';

export type ProductionSegment = {
  label: string; count: number; color: string;
};

export function ProductionFlow({segments}: {segments: ProductionSegment[]}) {
  const total = segments.reduce((sum,segment)=>sum+segment.count,0);
  return <div>
    <div
      role="img"
      aria-label={total
        ? segments.map(s=>s.label+': '+s.count).join('; ')
        : 'Ainda não há tarefas abertas para representar'}
      className="flex h-3 w-full overflow-hidden rounded-full bg-subtle"
    >
      {total>0 && segments.filter(s=>s.count>0).map((segment)=><div
        key={segment.label}
        style={{width:(segment.count/total*100)+'%',backgroundColor:segment.color}}
      />)}
    </div>
    <div className="mt-4 grid grid-cols-3 gap-2">
      {segments.map(segment=><div key={segment.label}>
        <div className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{backgroundColor:segment.color}} />
          {segment.label}
        </div>
        <div className="mt-1 text-[22px] font-semibold tracking-tight tabular-nums">{segment.count.toLocaleString('pt-BR')}</div>
      </div>)}
    </div>
  </div>;
}

export function GoalRing({percent, caption}: {percent:number;caption?:string}) {
  const progress=Math.min(Math.max(Number.isFinite(percent)?percent:0,0),100);
  const radius=57;
  const circumference=2*Math.PI*radius;
  return <div className="relative mx-auto h-[158px] w-[158px]">
    <svg viewBox="0 0 158 158" width="158" height="158"
      className="h-full w-full" role="img"
      aria-label={'Meta atingida: '+Math.round(percent).toLocaleString('pt-BR')+' por cento'}>
      <circle cx="79" cy="79" r={radius} fill="none" stroke="rgb(var(--line))" strokeWidth="11" />
      <circle cx="79" cy="79" r={radius} fill="none" stroke="#DCEA1E" strokeWidth="11"
        strokeLinecap="round" strokeDasharray={circumference}
        strokeDashoffset={circumference*(1-progress/100)} transform="rotate(-90 79 79)" />
    </svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-[29px] font-semibold tracking-tight tabular-nums">{Math.round(percent)}%</span>
      <span className="text-[11px] text-muted">{caption??'da meta'}</span>
    </div>
  </div>;
}

export interface MonthlyTrendPoint {
  label:string;
  received:number;
  spent:number;
}

export function MonthlyTrend({data}: {data:MonthlyTrendPoint[]}) {
  const points=data.slice(-6);
  const hasData=points.some(point=>point.received>0||point.spent>0);
  if(!hasData) return <div className="flex min-h-[158px] items-center justify-center rounded-2xl bg-subtle/40 px-5 text-center">
    <p className="max-w-xs text-xs leading-6 text-muted">O gráfico começa a aparecer quando houver recebimentos e despesas registrados.</p>
  </div>;
  const maximum=Math.max(1,...points.flatMap(p=>[p.received,p.spent]));
  return <figure>
    <div className="flex h-[160px] items-end gap-3 border-b border-line pb-1 sm:gap-4" role="img"
      aria-label={points.map(p=>p.label+': recebido '+moneyCompact(p.received)+', despesas '+moneyCompact(p.spent)).join('; ')}>
      {points.map((point,index)=><div key={point.label+'-'+index} className="flex h-full min-w-0 flex-1 items-end justify-center gap-1 sm:gap-1.5">
        <div className="w-full max-w-[21px] rounded-t-md bg-[#DCEA1E]"
          style={{height:(point.received>0?Math.max(6,point.received/maximum*94):0)+'%'}}
          title={point.label+' · recebido '+moneyCompact(point.received)} />
        <div className="w-full max-w-[21px] rounded-t-md bg-fg/35"
          style={{height:(point.spent>0?Math.max(6,point.spent/maximum*94):0)+'%'}}
          title={point.label+' · despesas '+moneyCompact(point.spent)} />
      </div>)}
    </div>
    <div className="mt-2 flex gap-3 sm:gap-4">
      {points.map((point,index)=><span key={point.label+'-'+index} className="min-w-0 flex-1 text-center text-[10px] text-muted">{point.label}</span>)}
    </div>
    <figcaption className="mt-4 flex flex-wrap gap-4 text-[11px] text-muted">
      <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-[#DCEA1E]" /> Recebido</span>
      <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-fg/35" /> Despesas</span>
    </figcaption>
  </figure>;
}

export function ChannelBars({items}:{
  items:Array<{name:string;value:number|null;detail:string}>;
}) {
  const available=items.filter(i=>i.value!==null);
  const max=Math.max(1,...available.map(i=>Number(i.value??0)));
  return <div className="space-y-4">
    {items.map(item=><div key={item.name}>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
        <span className="font-medium">{item.name}</span>
        <span className="tabular-nums text-muted">{item.value===null?'—':item.value.toLocaleString('pt-BR')}</span>
      </div>
      <div className="h-[7px] overflow-hidden rounded-full bg-subtle">
        {item.value!==null&&<div className="h-full rounded-full bg-[#DCEA1E]"
          style={{width:(item.value===0?0:Math.max(2,item.value/max*100))+'%'}} />}
      </div>
      <p className="mt-1 text-[10px] text-muted">{item.detail}</p>
    </div>)}
  </div>;
}
