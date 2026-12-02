import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { METRIC_TONES, type MetricTone } from './metric-tones';

export function MetricTile({
  label,value,hint,icon:Icon,tone,
}:{
  label:string;
  value:ReactNode;
  hint?:ReactNode;
  icon:LucideIcon;
  tone:MetricTone;
}){
  const palette=METRIC_TONES[tone];
  return <div className="card relative h-full overflow-hidden !p-4">
    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-[3px] ${palette.accent}`} />
    <div className="flex items-center justify-between gap-2">
      <span className={`text-xs font-semibold ${palette.title}`}>{label}</span>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${palette.icon}`}>
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </span>
    </div>
    <div className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
    {hint&&<p className="mt-1 text-xs text-muted">{hint}</p>}
  </div>;
}
