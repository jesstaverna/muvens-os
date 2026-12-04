export type LeadView='kanban'|'lista'|'calendario';
export type LeadModalFilters={from:LeadView;q?:string;owner?:string;origin?:string;channel?:string};

export function leadView(value:string|undefined):LeadView{
  return value==='lista'||value==='calendario'?value:'kanban';
}

export function leadModalHref(id:string,filters:LeadModalFilters){
  const search=new URLSearchParams({from:filters.from});
  if(filters.q)search.set('q',filters.q.trim().slice(0,80));
  if(filters.owner)search.set('owner',filters.owner);
  if(['sites','diagnostico','gmn','meta_gmn'].includes(filters.origin??''))search.set('origin',filters.origin!);
  if(filters.channel)search.set('channel',filters.channel);
  return '/crm/'+encodeURIComponent(id)+'?'+search.toString();
}

export function leadNeighbors<T extends {id:string}>(items:readonly T[],id:string){
  const index=items.findIndex(item=>item.id===id);
  return {
    previous:index>0?items[index-1]:null,
    next:index>=0&&index<items.length-1?items[index+1]:null
  };
}
