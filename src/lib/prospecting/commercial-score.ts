import {z} from 'zod';
export const DIMENSIONS=[
 {key:'digital',label:'Necessidade digital',max:35,guide:'Site, SEO, conversão, identidade e Perfil da Empresa: 0 nenhuma; 18 moderada; 35 grave.'},
 {key:'commercial',label:'Potencial comercial',max:25,guide:'Ticket e capacidade de investimento verificados: 0 baixa; 13 média; 25 alta.'},
 {key:'regional',label:'Demanda do nicho e região',max:20,guide:'Pesquisa regional de demanda e concorrência: 0 baixa; 10 média; 20 alta.'},
 {key:'maturity',label:'Maturidade da empresa',max:10,guide:'Operação, atividade e estrutura comercial verificadas: 0 baixa; 5 média; 10 alta.'},
 {key:'contact',label:'Facilidade de contato',max:10,guide:'Canal comercial e decisor verificados: 0 nenhum; 5 canal ativo; 10 decisor acessível.'},
] as const;
export const INTENT=[
 {key:'diagnostic',label:'Solicitou diagnóstico espontaneamente',points:30},
 {key:'proposal',label:'Solicitou orçamento ou proposta',points:20},
 {key:'budget',label:'Orçamento compatível confirmado',points:10},
 {key:'decider',label:'Responsável pela decisão confirmado',points:5},
] as const;
const points=(max:number)=>z.number().int().min(0).max(max).nullable().default(null);
export const scoreEvidenceSchema=z.object({
 digital:points(35),commercial:points(25),regional:points(20),maturity:points(10),contact:points(10),
 diagnostic:z.boolean().default(false),proposal:z.boolean().default(false),budget:z.boolean().default(false),decider:z.boolean().default(false),
 evidence:z.string().trim().max(3000).default(''),
}).superRefine((v,ctx)=>{if((DIMENSIONS.some(d=>v[d.key]!==null)||INTENT.some(d=>v[d.key]))&&v.evidence.length<10)ctx.addIssue({code:'custom',path:['evidence'],message:'Registre as fontes e evidências da pontuação (mínimo de 10 caracteres).'});});
export type ScoreEvidence=z.output<typeof scoreEvidenceSchema>;
export function readScoreEvidence(raw:unknown):ScoreEvidence{const p=scoreEvidenceSchema.safeParse(raw??{});return p.success?p.data:scoreEvidenceSchema.parse({});}
export function parseScoreEvidence(fd:FormData){
 const values:Record<string,unknown>={evidence:fd.get('score_evidence_notes')??''};
 for(const d of DIMENSIONS){const v=fd.get('score_'+d.key);values[d.key]=typeof v==='string'&&v.trim()!==''?Number(v):null;}
 for(const i of INTENT)values[i.key]=fd.get('intent_'+i.key)==='on';
 return scoreEvidenceSchema.safeParse(values);
}
export function opportunityScore(e:ScoreEvidence){
 const known=DIMENSIONS.reduce((n,d)=>n+(e[d.key]===null?0:d.max),0);
 const points=DIMENSIONS.reduce((n,d)=>n+(e[d.key]??0),0);
 const score=known===100?points:null;
 return {score,known,points,label:score===null?'Evidências pendentes':score>80?'Prioritária':score>60?'Qualificada':score>40?'Morna':score>20?'Baixa prioridade':'Não prioritária'};
}
export function leadScore(e:ScoreEvidence,interest?:string,timing?:string){
 const points=INTENT.reduce((n,d)=>n+(e[d.key]?d.points:0),0)+(interest==='interested'?25:0)+(timing==='now'?10:0);
 const hot=interest==='interested'&&points>=70;
 return {points,hot,label:interest==='not_interested'?'Sem interesse':interest==='not_now'?'Não é o momento':hot?'Lead quente':interest==='interested'?'Interesse confirmado':'Intenção não confirmada'};
}
