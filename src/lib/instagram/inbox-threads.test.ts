import { describe,it,expect } from 'vitest';
import { groupInboxEvents,type InboxEvent } from './inbox-threads';
const event=(id:string,kind:InboxEvent['kind'],actor:string|null,media:string|null,time:string):InboxEvent=>({id,kind,actor_id:actor,media_id:media,text:id,state:'received',received_at:time,occurred_at:null});
describe('Inbox grouping',()=>{
 it('groups Directs by contact in chronological order and keeps comments by publication',()=>{
 const rows=[event('2','message','a',null,'2026-11-29T12:01:00Z'),event('1','message','a',null,'2026-11-29T12:00:00Z'),event('3','comment','a','x','2026-11-29T12:02:00Z'),event('4','comment','a','y','2026-11-29T12:03:00Z')];
 const threads=groupInboxEvents(rows);expect(threads).toHaveLength(3);expect(threads.find(t=>t.kind==='message')?.items.map(e=>e.id)).toEqual(['1','2']);
 });
 it('never merges unidentified contacts',()=>{
 expect(groupInboxEvents([event('1','message',null,null,'2026-11-29'),event('2','message',null,null,'2026-11-29')])).toHaveLength(2);
 });
});
