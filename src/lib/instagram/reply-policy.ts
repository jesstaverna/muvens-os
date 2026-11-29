export type ReplyKind='comment_reply'|'private_reply'|'direct_reply';
export type ReplyEvent={kind:'comment'|'message';external_id:string;actor_id:string|null;occurred_at:string|null;state:string};
export function replyRequest(kind:ReplyKind,event:ReplyEvent,content:string,accountId:string,now=Date.now()){
 const numeric=(v:unknown):v is string=>typeof v==='string'&&/^\d{1,32}$/.test(v);
 const age=now-Date.parse(event.occurred_at??'');
 if(!numeric(accountId)||!numeric(event.actor_id)||event.actor_id===accountId||event.state==='ignored'||!Number.isFinite(age)||age<0||!content.trim()||content.length>1000)return null;
 if(kind==='direct_reply'){
  if(event.kind!=='message'||age>=24*3600000)return null;
  return {path:accountId+'/messages',body:{recipient:{id:event.actor_id},message:{text:content}}};
 }
 if(event.kind!=='comment'||!numeric(event.external_id)||age>=7*86400000)return null;
 return kind==='private_reply'?{path:accountId+'/messages',body:{recipient:{comment_id:event.external_id},message:{text:content}}}:{path:event.external_id+'/replies',body:{message:content}};
}
