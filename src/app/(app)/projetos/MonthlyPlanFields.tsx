import {Field} from '@/components/ui';
import {MONTHLY_FORMATS,monthlyTotals,type MonthlyPlan} from '@/lib/projects/monthly-plan';
export function MonthlyPlanFields({plan,period,editing=false}:{plan?:MonthlyPlan;period:string;editing?:boolean}){
 return <div className="space-y-4">
  {editing?<input type="hidden" name="monthly_period" value={plan?.period??period}/>:<Field label="Mês de referência"><input type="month" name="monthly_period" defaultValue={period} required className="input"/></Field>}
  <Field label="Estratégia do mês"><textarea name="monthly_strategy" rows={3} required maxLength={2000} defaultValue={plan?.strategy??''} className="input"/></Field>
  <Field label="Objetivos"><textarea name="monthly_objectives" rows={2} required maxLength={2000} defaultValue={plan?.objectives??''} className="input"/></Field>
  <Field label="Campanhas e serviços em destaque"><textarea name="monthly_campaigns" rows={2} maxLength={2000} defaultValue={plan?.campaigns??''} className="input"/></Field>
  <Field label="Canais e pilares editoriais"><input name="monthly_channels" maxLength={300} defaultValue={plan?.channels??''} className="input" placeholder="Instagram, LinkedIn, blog, e-mail…"/></Field>
  <div className="rounded-xl border border-line p-3"><h3 className="mb-3 text-sm font-semibold">Entregáveis do mês</h3>
   <div className="grid grid-cols-[1fr_80px_80px] gap-2 items-center text-xs"><span>Formato</span><span>Previstos</span><span>Concluídos</span>
    {MONTHLY_FORMATS.map(([key,label])=><div key={key} className="contents"><label htmlFor={'planned_'+key}>{label}</label><input id={'planned_'+key} name={'planned_'+key} type="number" min={0} max={999} defaultValue={plan?.deliverables[key]?.planned??0} className="input !px-2" aria-label={label+' previstos'}/>{editing?<input name={'done_'+key} type="number" min={0} max={999} defaultValue={plan?.deliverables[key]?.done??0} className="input !px-2" aria-label={label+' concluídos'}/>:<span className="text-muted">0</span>}</div>)}
   </div><div className="mt-3"><Field label="Descrição de outros formatos"><input name="monthly_other" maxLength={120} defaultValue={plan?.otherFormat??''} className="input"/></Field></div>
  </div>
 </div>;
}
export function MonthlyPlanSummary({plan}:{plan:MonthlyPlan}){
 const totals=monthlyTotals(plan);
 return <div className="space-y-3 text-sm">
  <div><p className="text-xs font-semibold text-muted">Estratégia</p><p className="whitespace-pre-wrap break-words">{plan.strategy}</p></div>
  <div><p className="text-xs font-semibold text-muted">Objetivos</p><p className="whitespace-pre-wrap break-words">{plan.objectives}</p></div>
  {plan.campaigns&&<div><p className="text-xs font-semibold text-muted">Campanhas e serviços</p><p className="whitespace-pre-wrap break-words">{plan.campaigns}</p></div>}
  {plan.channels&&<div><p className="text-xs font-semibold text-muted">Canais e pilares</p><p>{plan.channels}</p></div>}
  <div className="rounded-xl border border-line p-3">
   <div className="flex justify-between gap-2 text-xs font-semibold"><span>Entregáveis</span><span>{totals.done}/{totals.planned}</span></div>
   <div className="my-2 h-2 rounded-full bg-subtle"><div className="h-2 rounded-full bg-lime" style={{width:(totals.planned?totals.done/totals.planned*100:0)+'%'}}/></div>
   {MONTHLY_FORMATS.filter(([k])=>plan.deliverables[k]?.planned>0).map(([k,label])=><div key={k} className="flex justify-between gap-2 border-t border-line py-2 text-xs"><span>{k==='outros'?plan.otherFormat:label}</span><span className="tabular-nums">{plan.deliverables[k].done}/{plan.deliverables[k].planned}</span></div>)}
   {!totals.planned&&<p className="text-xs text-muted">Nenhum entregável previsto.</p>}
  </div>
 </div>;
}
