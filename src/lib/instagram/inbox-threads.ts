export type InboxEvent={id:string;kind:'comment'|'message';actor_id:string|null;media_id:string|null;text:string;state:string;received_at:string;occurred_at:string|null};
export function groupInboxEvents(events:InboxEvent[]){
 const groups=new Map<string,InboxEvent[]>();
 for(const event of events){
  const key=event.actor_id?JSON.stringify([event.kind,event.actor_id,event.kind==='comment'?event.media_id??event.id:null]):JSON.stringify([event.kind,event.id]);
  const group=groups.get(key)??[];group.push(event);groups.set(key,group);
 }
 const time=(e:InboxEvent)=>e.occurred_at??e.received_at;
 return [...groups.entries()].map(([key,items])=>{
  const ordered=items.slice().sort((a,b)=>time(a).localeCompare(time(b)));
  return {key,kind:ordered[0].kind,actor:ordered[0].actor_id,mediaId:ordered[0].media_id,items:ordered,latest:ordered[ordered.length-1],unread:ordered.filter(e=>e.state==='received').length};
 }).sort((a,b)=>time(b.latest).localeCompare(time(a.latest)));
}
