import { describe,it,expect } from 'vitest';
import { replyRequest,type ReplyEvent } from './reply-policy';
const now=Date.parse('2026-11-29T12:00:00Z');
const event:ReplyEvent={kind:'comment',external_id:'123',actor_id:'456',occurred_at:new Date(now-1000).toISOString(),state:'received'};
describe('Reply safety',()=>{
 it('addresses private replies by comment ID',()=>{expect(replyRequest('private_reply',event,'Oi','789',now)).toEqual({path:'789/messages',body:{recipient:{comment_id:'123'},message:{text:'Oi'}}});});
 it('blocks cold Direct and expired messages',()=>{expect(replyRequest('direct_reply',event,'Oi','789',now)).toBeNull();expect(replyRequest('direct_reply',{...event,kind:'message',occurred_at:new Date(now-25*3600000).toISOString()},'Oi','789',now)).toBeNull();});
 it('blocks stale or missing comment timestamps and ignored contacts',()=>{expect(replyRequest('private_reply',{...event,occurred_at:new Date(now-8*86400000).toISOString()},'Oi','789',now)).toBeNull();expect(replyRequest('private_reply',{...event,occurred_at:null},'Oi','789',now)).toBeNull();expect(replyRequest('comment_reply',{...event,state:'ignored'},'Oi','789',now)).toBeNull();});
});
