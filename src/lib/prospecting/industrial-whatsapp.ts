import {z} from 'zod';
import {sequenceState,type IndustrialSequence} from './industrial-sequence';
const date=z.string().datetime({offset:true});
const schema=z.object({phone:z.string().regex(/^55\d{10,11}$/),evidence:z.string().min(10).max(500),consentAt:date,enabled:z.boolean(),repliedAt:date.nullable(),revokedAt:date.nullable(),claim:z.object({stage:z.enum(['initial','followup3','followup7']),at:date,state:z.enum(['reserved','accepted','uncertain']),providerId:z.string().nullable()}).nullable()});
export type IndustrialWhatsapp=z.infer<typeof schema>;
export function whatsappBrazil(value:string){const s=value.replace(/\D/g,'');return /^55\d{10,11}$/.test(s)?s:/^\d{10,11}$/.test(s)?'55'+s:null;}
export function readIndustrialWhatsapp(raw:unknown){const r=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};const v=schema.safeParse(r.industrialWhatsapp);return v.success?v.data:null;}
export function whatsappStage(w:IndustrialWhatsapp|null,s:IndustrialSequence|null,blocked:boolean,now=new Date()){
 if(!w||!w.enabled||w.repliedAt||w.revokedAt||blocked||s&&s.channel!=='whatsapp'||w.claim&&w.claim.state!=='accepted')return null;
 const stage=sequenceState(s,false,now);
 if(stage!=='initial'&&stage!=='followup3'&&stage!=='followup7')return null;
 if(w.claim?.stage===stage)return null;
 return stage;
}
export function consentRecord(phone:string,evidence:string,now=new Date()):IndustrialWhatsapp|null{
 const number=whatsappBrazil(phone),note=evidence.trim();if(!number||note.length<10||note.length>500)return null;
 return {phone:number,evidence:note,consentAt:now.toISOString(),enabled:false,repliedAt:null,revokedAt:null,claim:null};
}
export function inboundPhones(raw:unknown,phoneId:string):{phone:string;at:string;optOut:boolean}[]{
 const r=raw as {object?:string;entry?:{changes?:{field?:string;value?:{metadata?:{phone_number_id?:string};messages?:{from?:string;timestamp?:string;type?:string;text?:{body?:string}}[]}}[]}[]};
 if(r?.object!=='whatsapp_business_account'||!Array.isArray(r.entry))return [];
 const out:{phone:string;at:string;optOut:boolean}[]=[];
 for(const e of r.entry)for(const c of Array.isArray(e?.changes)?e.changes:[]){if(c?.field!=='messages'||c.value?.metadata?.phone_number_id!==phoneId)continue;
 for(const m of Array.isArray(c.value.messages)?c.value.messages:[]){if(typeof m?.from!=='string'||!/^55\d{10,11}$/.test(m.from))continue;const t=Number(m.timestamp)*1000;if(!Number.isFinite(t)||t<=0||t>8640000000000000)continue;
 const body=typeof m.text?.body==='string'?m.text.body.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase():'';
 out.push({phone:m.from,at:new Date(t).toISOString(),optOut:/^(pare|parar|stop|sair|descadastrar|cancelar|nao quero mais|nao me contate)[.! ]*$/.test(body)});
 }}
 return out;
}
