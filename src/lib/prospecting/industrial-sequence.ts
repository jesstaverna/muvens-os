import {z} from 'zod';
const date=z.string().datetime({offset:true});
const schema=z.object({channel:z.enum(['linkedin','whatsapp','email']),initialAt:date,followup3At:date.nullable(),followup7At:date.nullable(),stoppedAt:date.nullable()});
export type IndustrialSequence=z.infer<typeof schema>;
export function readIndustrialSequence(raw:unknown):IndustrialSequence|null{
 const r=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 const p=schema.safeParse(r.industrialSequence);return p.success?p.data:null;
}
export function sequenceState(s:IndustrialSequence|null,blocked:boolean,now=new Date()){
 if(blocked||s?.stoppedAt)return 'stopped' as const;
 if(!s)return 'initial' as const;
 if(s.followup7At)return 'complete' as const;
 const days=(now.getTime()-Date.parse(s.initialAt))/86400000;
 if(days>=7&&!s.followup7At)return 'followup7' as const;
 if(days>=3&&!s.followup3At)return 'followup3' as const;
 return 'waiting' as const;
}
export function advanceSequence(s:IndustrialSequence|null,action:string,channel:string,blocked:boolean,now=new Date()):IndustrialSequence|null{
 const state=sequenceState(s,blocked,now),at=now.toISOString();
 if(action==='stop'&&s&&!s.stoppedAt)return {...s,stoppedAt:at};
 if(blocked)return null;
 if(action==='initial'&&state==='initial'&&['linkedin','whatsapp','email'].includes(channel))return {channel:channel as IndustrialSequence['channel'],initialAt:at,followup3At:null,followup7At:null,stoppedAt:null};
 if(!s)return null;
 if(action==='followup3'&&state==='followup3')return {...s,followup3At:at};
 if(action==='followup7'&&state==='followup7')return {...s,followup7At:at};
 return null;
}
export const SEQUENCE_LABELS={initial:'Primeiro contato pendente',waiting:'Aguardando prazo',followup3:'Follow-up D+3 disponível',followup7:'Follow-up D+7 disponível',complete:'Sequência concluída',stopped:'Sequência interrompida'} as const;
