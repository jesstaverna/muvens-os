// A marca interna é o cadastro da Muvens, não a flag de visibilidade no portal.
export function isMuvensTask(clientId:string|null|undefined){return clientId==='7f12f038-a259-4287-b549-5e5e8c7f6ee9';}
type Tag={id:string;name:string;color:string};
export function productionTags(clientId:string|null|undefined,tags:Tag[]):Tag[]{
 if(!isMuvensTask(clientId)||tags.some(t=>t.name.trim().toLowerCase()==='demanda interna'))return tags;
 return [{id:'internal-muvens',name:'Demanda interna',color:'#A855F7'},...tags];
}
type ProductionLink={kind:string;label:string|null;url:string;from_client:boolean;created_at:string};
export function productionLinks(rows:ProductionLink[]):{doc?:string;af?:string}{
 const result:{doc?:string;af?:string}={};
 for(const row of [...rows].sort((a,b)=>a.created_at.localeCompare(b.created_at))){
  if(row.from_client||!/^https?:\/\//i.test(row.url))continue;
  const label=row.label?.trim().toUpperCase();
  if(label==='DOC'&&row.kind==='referencia')result.doc=row.url;
  if(label==='AF'&&row.kind==='entrega')result.af=row.url;
 }
 return result;
}
