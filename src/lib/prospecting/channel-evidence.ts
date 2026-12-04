export const CHANNEL_KEYS=['site','google','social','presence','ads'] as const;
export type ChannelKey=typeof CHANNEL_KEYS[number];
export type ChannelEvidence={detail:string;source:string;checkedAt:string;status:'Revisar'|'Verificado em parte'};
export type ChannelEvidenceMap=Partial<Record<ChannelKey,ChannelEvidence>>;
export function readChannelEvidence(raw:unknown):ChannelEvidenceMap{
 const out:ChannelEvidenceMap={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const key of CHANNEL_KEYS){const r=(raw as Record<string,unknown>)[key];if(!r||typeof r!=='object')continue;
 const e=r as Partial<ChannelEvidence>;if(typeof e.detail!=='string'||!e.detail.trim()||e.detail.length>320||typeof e.source!=='string'||e.source.length>1000||typeof e.checkedAt!=='string'||!Number.isFinite(Date.parse(e.checkedAt))||!['Revisar','Verificado em parte'].includes(e.status??''))continue;
 try{const u=new URL(e.source);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.'))continue;out[key]={detail:e.detail.trim(),source:u.href,checkedAt:e.checkedAt,status:e.status!};}catch{}
 }return out;
}
