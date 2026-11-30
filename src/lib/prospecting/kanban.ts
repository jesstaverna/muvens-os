export const KANBAN_STAGES=[{key:'novo',label:'A analisar'},{key:'analisado',label:'Analisados'},{key:'aprovado',label:'Qualificados'},{key:'contatado',label:'Contatados'},{key:'respondeu',label:'Responderam'},{key:'convertido',label:'No CRM'},{key:'descartado',label:'Descartados'}] as const;
export type Stage=typeof KANBAN_STAGES[number]['key'];
export type BoardRow={id:string;name:string;source:string;status:string;lead_id?:string|null;score?:number|null;category?:string|null};
export function groupBoard(rows:BoardRow[]){return KANBAN_STAGES.map(s=>({...s,rows:rows.filter(r=>r.source!=='inbound'&&r.status===s.key)}));}
