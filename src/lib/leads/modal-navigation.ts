export type LeadView='kanban'|'lista'|'calendario';
export const PAID_LEAD_SOURCES=['Google Ads','Meta Ads','Facebook Ads','Instagram Ads'] as const;
export type LeadScope='paid'|'all';
export type LeadModalFilters={from:LeadView;q?:string;owner?:string;origin?:string;channel?:string;scope?:LeadScope};

export function leadView(value:string|undefined):LeadView{
  return value==='lista'||value==='calendario'?value:'kanban';
}

export function leadModalHref(id:string,filters:LeadModalFilters){
  const search=new URLSearchParams({from:filters.from});
  if(filters.q)search.set('q',filters.q.trim().slice(0,80));
  if(filters.owner)search.set('owner',filters.owner);
  if(['quote','sites','diagnostico','gmn','meta_gmn'].includes(filters.origin??''))search.set('origin',filters.origin!);
  if(filters.channel)search.set('channel',filters.channel);
  if(filters.scope==='paid')search.set('scope','paid');
  return '/crm/'+encodeURIComponent(id)+'?'+search.toString();
}

export function leadNeighbors<T extends {id:string}>(items:readonly T[],id:string){
  const index=items.findIndex(item=>item.id===id);
  return {
    previous:index>0?items[index-1]:null,
    next:index>=0&&index<items.length-1?items[index+1]:null
  };
}

/** URL de retorno seguro quando a ficha é aberta sem histórico de navegação. */
export function leadBoardHref(filters:LeadModalFilters):string{
 const qs=new URLSearchParams();
 if(filters.from!=='kanban')qs.set('view',filters.from);
 if(filters.q)qs.set('q',filters.q.trim().slice(0,80));
 if(filters.owner)qs.set('owner',filters.owner);
 if(['quote','sites','diagnostico','gmn','meta_gmn'].includes(filters.origin??''))qs.set('origin',filters.origin!);
 if(filters.channel)qs.set('channel',filters.channel);
 if(filters.scope==='paid')qs.set('scope','paid');
 const search=qs.toString();
 return '/crm'+(search?'?'+search:'');
}
