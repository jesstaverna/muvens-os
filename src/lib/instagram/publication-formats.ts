export type PublicationKind='image'|'carousel'|'reel';
export const FORMAT_LABELS:Record<PublicationKind,string>={image:'Estático',carousel:'Carrossel',reel:'Reels'};
export function publicationKind(format:string|null|undefined):PublicationKind|null{
 const v=(format??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 return v==='estatico'?'image':v==='carrossel'?'carousel':v==='reels'?'reel':null;
}
export function validPublicationNames(kind:PublicationKind,names:string[]):boolean{
 const expected=kind==='carousel'?names.length>=2&&names.length<=10:names.length===1;
 return expected&&new Set(names).size===names.length&&names.every(n=>n.length<=255&&(kind==='reel'?/^[a-zA-Z0-9._-]+\.mp4$/i:/^[a-zA-Z0-9._-]+\.jpe?g$/i).test(n));
}
export function validPublicationPaths(kind:PublicationKind,activityId:string,paths:string[]):boolean{
 const prefix='muvens/'+activityId+'/';
 return paths.every(p=>p.startsWith(prefix))&&validPublicationNames(kind,paths.map(p=>p.slice(prefix.length)));
}
