import { createHash } from 'node:crypto';
type Brand='muvens'|'guria';
const accounts:Record<string,Brand>={'17841461877688828':'muvens','17841448834596397':'guria'};
export type InboundEvent={brand:Brand;event_key:string;kind:'comment'|'message';external_id:string;actor_id:string|null;media_id:string|null;text:string;occurred_at:string|null};
const record=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const array=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const identifier=(v:unknown):string|null=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,256}$/.test(v)?v:null;
function stamp(v:unknown):string|null{
 if(typeof v!=='number'||!Number.isFinite(v)||v<0)return null;
 const d=new Date(v<1e12?v*1000:v);
 return Number.isFinite(d.getTime())?d.toISOString():null;
}
export function normalizeInstagramEvents(payload:unknown):InboundEvent[]{
 const root=record(payload);if(root.object!=='instagram')return [];
 const events=new Map<string,InboundEvent>();
 for(const entryValue of array(root.entry)){
  const entry=record(entryValue),account=identifier(entry.id);
  if(!account||!Object.hasOwn(accounts,account))continue;
  const brand=accounts[account];
  function append(kind:InboundEvent['kind'],id:string|null,actor:string|null,media:string|null,text:unknown,time:unknown){
   if(!id||actor===account||typeof text!=='string'||!text.trim())return;
   const event_key=createHash('sha256').update(JSON.stringify([brand,kind,id])).digest('hex');
   events.set(event_key,{brand,event_key,kind,external_id:id,actor_id:actor,media_id:media,text:text.slice(0,4000),occurred_at:stamp(time)});
  }
  for(const c of array(entry.changes)){
   const change=record(c),v=record(change.value);
   if(change.field!=='comments')continue;
   append('comment',identifier(v.id),identifier(record(v.from).id),identifier(record(v.media).id),v.text,entry.time);
  }
  for(const m of array(entry.messaging)){
   const e=record(m),message=record(e.message);
   if(message.is_echo===true||message.is_deleted===true||identifier(record(e.recipient).id)!==account)continue;
   append('message',identifier(message.mid),identifier(record(e.sender).id),null,message.text,e.timestamp??entry.time);
  }
 }
 return [...events.values()];
}
