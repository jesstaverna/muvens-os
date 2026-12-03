import {z} from 'zod';

/** Edição limitada aos metadados operacionais do card; sem tocar nas demais propriedades. */
export const quickTaskPriority=z.enum(['baixa','media','alta','urgente']);

const validIsoDay=(day:string)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const date=new Date(day+'T12:00:00Z');
  return Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===day;
};
const dateOrNull=z.string().nullable().refine(day=>day===null||validIsoDay(day),'Prazo inválido.');

export const quickTaskSnapshot=z.object({
  status:z.string().min(1).max(40),
  assignee_id:z.string().uuid().nullable(),
  due_on:dateOrNull,
  priority:quickTaskPriority,
}).strict();

export const quickTaskChange=z.object({
  assignee_id:z.string().uuid().nullable(),
  due_on:dateOrNull,
  priority:quickTaskPriority,
}).strict();

export type QuickTaskSnapshot=z.infer<typeof quickTaskSnapshot>;
export type QuickTaskChange=z.infer<typeof quickTaskChange>;

export const quickTaskCanEdit=(status:string)=>status!=='entregue'&&status!=='cancelada';

export function hasQuickTaskChanges(expected:QuickTaskSnapshot,change:QuickTaskChange){
  return expected.assignee_id!==change.assignee_id||
    expected.due_on!==change.due_on||expected.priority!==change.priority;
}
