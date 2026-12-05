export type ProspectModalSource='radar'|'kanban'|'prospectos'|'fila';

export function parseProspectModalSource(value:string|undefined):ProspectModalSource{
  return ['radar','kanban','prospectos','fila'].includes(value??'')
    ? value as ProspectModalSource : 'radar';
}

/** Links locais seguros; contexto original da aba é preservado pelo histórico. */
export function prospectModalHref(id:string,source:ProspectModalSource):string{
  const query=new URLSearchParams({from:source});
  return '/prospeccao/'+encodeURIComponent(id)+'?'+query.toString();
}

export type ProspectNavItem={id:string;name:string};
export function prospectNeighbors(items:readonly ProspectNavItem[],id:string){
  const index=items.findIndex(item=>item.id===id);
  return {
    previous:index>0?items[index-1]:null,
    next:index>=0&&index<items.length-1?items[index+1]:null
  };
}

/** Fallback ao voltar para a seção da Prospecção sem histórico anterior. */
export function prospectBoardHref(source:ProspectModalSource):string{
 switch(source){
  case 'kanban':return '/prospeccao?tab=kanban';
  case 'prospectos':return '/prospeccao?tab=prospectos&grp=todos';
  case 'fila':return '/prospeccao?tab=fila';
  default:return '/prospeccao?tab=radar';
 }
}
