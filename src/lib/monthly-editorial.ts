import {calendarMonth} from './editorial-calendar';

export const MONTHLY_CONTENT_PATH='/projetos/conteudos';
export function monthlyContentHref(params:Record<string,unknown>={}){
  const query=new URLSearchParams();
  for(const key of ['brand','month','view','selected','format','status','ok','err'] as const){
    const value=params[key];
    if(typeof value!=='string'||!value)continue;
    if(key==='month'&&!calendarMonth(value))continue;
    if(key==='view'&&value!=='month'&&value!=='list')continue;
    query.set(key,value);
  }
  return MONTHLY_CONTENT_PATH+(query.size?'?'+query.toString():'');
}
export function summarizeFormats(items:readonly {format:string|null;channel?:string|null}[]){
  const counts=new Map<string,number>();
  for(const item of items){
    const key=item.format?.trim()||item.channel?.trim()||'Sem formato';
    counts.set(key,(counts.get(key)??0)+1);
  }
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
}
