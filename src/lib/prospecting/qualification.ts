import { z } from 'zod';
export const FIT={unknown:'A confirmar',good:'Boa aderência',partial:'Aderência parcial',poor:'Sem aderência'} as const;
export const INTEREST={unknown:'Não confirmado',interested:'Interesse confirmado',not_now:'Não é o momento',not_interested:'Sem interesse'} as const;
export const TIMING={unknown:'Não informado',now:'Agora / curto prazo',later:'Mais adiante'} as const;
export const ACTION={review:'Revisar diagnóstico',contact:'Preparar contato',follow_up:'Retornar contato',meeting:'Agendar reunião',none:'Nenhuma ação'} as const;
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const t=new Date(v+'T00:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===v;},'Data inválida');
export const qualificationSchema=z.object({fit:z.enum(['unknown','good','partial','poor']),interest:z.enum(['unknown','interested','not_now','not_interested']),timing:z.enum(['unknown','now','later']),next_action:z.enum(['review','contact','follow_up','meeting','none']),next_date:z.union([date,z.literal('')]).transform(v=>v||null),notes:z.string().trim().max(2000)}).superRefine((v,ctx)=>{if(v.next_action==='none'&&v.next_date)ctx.addIssue({code:'custom',path:['next_date'],message:'Remova a data se não houver próxima ação.'});if(v.interest==='not_interested'&&['contact','follow_up','meeting'].includes(v.next_action))ctx.addIssue({code:'custom',path:['next_action'],message:'Respeite a falta de interesse: não programe novo contato.'});});
export type Qualification=z.output<typeof qualificationSchema>;
