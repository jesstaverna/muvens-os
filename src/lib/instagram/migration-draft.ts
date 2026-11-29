import { z } from 'zod';
const text=z.string().min(1).max(12000);
const short=z.string().min(1).max(256);
const opaque=z.record(z.unknown());
const button=z.object({label:short,type:short,url:z.string().max(4096).optional(),target_step_id:short.optional(),payload:z.string().max(4096).optional()}).strict();
const media=z.object({type:short,url:z.string().max(4096).optional(),source_id:short.optional(),caption:z.string().max(12000).optional()}).strict();
const trigger=z.object({kind:short,keywords:z.array(z.string().max(256)).max(100).optional(),match:short.optional(),publication_ids:z.array(short).max(200).optional(),publication_urls:z.array(z.string().max(4096)).max(200).optional(),conditions:opaque.optional()}).strict();
const message=z.object({
 id:short,timing:z.enum(['immediate','followup','other']),text:z.string().max(12000).optional(),delay_seconds:z.number().int().min(0).max(31536000).nullable().optional(),
 wait_for:z.enum(['contact_reply','button_click','time','none','unknown']).optional(),cta:z.string().max(4096).optional(),
 buttons:z.array(button).max(30).optional(),media:z.array(media).max(30).optional(),conditions:opaque.optional()
}).strict();
export const migrationFlowSchema=z.object({
 source_id:short,source_status:z.literal('active'),source_type:z.literal('automation'),
 slug:z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),name:z.string().min(1).max(120),category:z.string().max(120).optional(),
 triggers:z.array(trigger).min(1).max(30),public_replies:z.array(text).max(30),messages:z.array(message).max(200),
 source_graph:opaque.optional(),metrics:opaque.optional(),notes:z.string().max(12000).optional()
}).strict().superRefine((flow,ctx)=>{
 if(new Set(flow.messages.map(m=>m.id)).size!==flow.messages.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:'IDs de mensagens duplicados.'});
});
export type MigrationFlow=z.infer<typeof migrationFlowSchema>;
function sensitive(v:unknown,depth=0):boolean{
 if(depth>30)return true;
 if(typeof v==='string')return /(?:[?&](?:access_token|client_secret|api_key)=)/i.test(v);
 if(Array.isArray(v))return v.some(x=>sensitive(x,depth+1));
 if(v&&typeof v==='object')return Object.entries(v).some(([k,x])=>/^(?:access[_-]?token|refresh[_-]?token|client[_-]?secret|authorization|password|api[_-]?key|secret)$/i.test(k)||sensitive(x,depth+1));
 return false;
}
export const migrationBatchSchema=z.object({
 version:z.literal(2),source:z.literal('manychat'),brand:z.enum(['muvens','guria']),flows:z.array(migrationFlowSchema).min(1).max(50)
}).strict().superRefine((batch,ctx)=>{
 if(new Set(batch.flows.map(f=>f.source_id)).size!==batch.flows.length||new Set(batch.flows.map(f=>f.slug)).size!==batch.flows.length)ctx.addIssue({code:z.ZodIssueCode.custom,message:'Identificador de origem ou slug duplicado no lote.'});
 if(sensitive(batch))ctx.addIssue({code:z.ZodIssueCode.custom,message:'Remova credenciais e tokens do arquivo antes da importação.'});
});
export function migrationChecklist(flow:MigrationFlow){
 const immediate=flow.messages.filter(m=>m.timing==='immediate');
 const followups=flow.messages.filter(m=>m.timing==='followup');
 const hasCTA=(m:typeof immediate[number])=>!!m.cta?.trim()||!!m.buttons?.length;
 const last=followups[followups.length-1];
 return {
  threePublicReplies:flow.public_replies.length===3&&new Set(flow.public_replies.map(t=>t.trim())).size===3,
  immediateWithCTA:immediate.length===1&&hasCTA(immediate[0]),
  threeFollowups:followups.length===3,
  finalDestination:!!last?.buttons?.some(b=>!!b.url?.trim()||!!b.target_step_id?.trim()),
  timingSpecified:flow.messages.every(m=>m.timing!=='followup'||(m.delay_seconds!==null&&m.delay_seconds!==undefined)||m.wait_for==='contact_reply'||m.wait_for==='button_click')
 };
}
