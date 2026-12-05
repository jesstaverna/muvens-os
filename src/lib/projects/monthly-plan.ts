export const MONTHLY_FORMATS=[
 ['carrossel','Carrosséis'],['estatico','Posts estáticos'],['reels','Reels'],
 ['stories','Stories'],['email','E-mails marketing'],['blog','Blogposts'],['outros','Outros formatos']
] as const;
export type MonthlyFormat=typeof MONTHLY_FORMATS[number][0];
export type MonthlyPlan={period:string;strategy:string;objectives:string;campaigns:string;channels:string;otherFormat:string;deliverables:Record<MonthlyFormat,{planned:number;done:number}>};
export function validPeriod(v:string){return /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);}
export function monthlyTitle(period:string){return 'Planejamento mensal — '+new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(period+'-01T12:00:00Z'));}
export function parseMonthlyPlan(fd:FormData):MonthlyPlan|null{
 const str=(key:string)=>String(fd.get(key)??'').trim();
 const period=str('monthly_period'),strategy=str('monthly_strategy'),objectives=str('monthly_objectives'),campaigns=str('monthly_campaigns'),channels=str('monthly_channels'),otherFormat=str('monthly_other');
 if(!validPeriod(period)||!strategy||!objectives||[strategy,objectives,campaigns].some(x=>x.length>2000)||channels.length>300||otherFormat.length>120)return null;
 const deliverables={} as MonthlyPlan['deliverables'];
 for(const [key] of MONTHLY_FORMATS){
  const p=str('planned_'+key)||'0',d=str('done_'+key)||'0';
  if(!/^\d{1,3}$/.test(p)||!/^\d{1,3}$/.test(d)||Number(d)>Number(p))return null;
  deliverables[key]={planned:Number(p),done:Number(d)};
 }
 if(deliverables.outros.planned>0&&!otherFormat)return null;
 return {period,strategy,objectives,campaigns,channels,otherFormat,deliverables};
}
export function monthlyTotals(plan:MonthlyPlan){return MONTHLY_FORMATS.reduce((a,[key])=>({planned:a.planned+(plan.deliverables[key]?.planned??0),done:a.done+(plan.deliverables[key]?.done??0)}),{planned:0,done:0});}
