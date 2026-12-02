export type QuestionnaireScore={lead_id:string;score:number|null;fit:string|null;answered_at:string|null};
export function crmQuestionnaireScores(rows:QuestionnaireScore[]){
 const map=new Map<string,{points:number;label:string;priority:boolean}>();
 for(const r of rows){if(!r.answered_at||typeof r.score!=='number'||!Number.isInteger(r.score)||r.score<0||r.score>100||map.has(r.lead_id))continue;
 const priority=r.fit==='quente'&&r.score>=70;map.set(r.lead_id,{points:r.score,label:priority?'Prioritário':r.fit==='frio'?'Frio':'A revisar',priority});}
 return map;
}
