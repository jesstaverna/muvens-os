import type {SupabaseClient} from '@supabase/supabase-js';
import {
  summarizeTaskCardMetrics,type TaskCardMetricMap,
  type TaskChecklistRow,type TaskTimeRow
} from './task-card-metrics';

// PostgREST responde com páginas; dividir IDs evita URLs muito longas e truncamento.
const TASK_BATCH=75;
const ROW_PAGE=500;

async function allRows<T>(
  supabase:SupabaseClient,
  table:'task_checklist_items'|'time_entries',
  columns:string,
  taskIds:string[]
):Promise<T[]>{
  const rows:T[]=[];
  for(let offset=0;;offset+=ROW_PAGE){
    const {data,error}=await supabase.from(table)
      .select(columns).in('task_id',taskIds)
      .order('id',{ascending:true})
      .range(offset,offset+ROW_PAGE-1);
    if(error)throw new Error('Task board metrics query failed');
    const batch=(data??[]) as unknown as T[];
    rows.push(...batch);
    if(batch.length<ROW_PAGE)break;
  }
  return rows;
}

/**
 * Somente leitura, sempre pelo cliente autenticado para respeitar RLS.
 * null = falha de consulta; nunca disfarçar ausência de acesso como 0 horas.
 */
export async function loadTaskCardMetrics(
  supabase:SupabaseClient,
  taskIds:readonly string[]
):Promise<TaskCardMetricMap|null>{
  if(!taskIds.length)return {};
  try{
    const batches:string[][]=[];
    for(let i=0;i<taskIds.length;i+=TASK_BATCH)
      batches.push(taskIds.slice(i,i+TASK_BATCH));

    const result=await Promise.all(batches.map(async ids=>{
      const [checklist,time]=await Promise.all([
        allRows<TaskChecklistRow>(supabase,'task_checklist_items','task_id,done',ids),
        allRows<TaskTimeRow>(supabase,'time_entries','task_id,minutes',ids),
      ]);
      return {checklist,time};
    }));
    return summarizeTaskCardMetrics(taskIds,
      result.flatMap(x=>x.checklist),
      result.flatMap(x=>x.time)
    );
  }catch{
    // A interface indica indisponibilidade. Nenhum dado falso é exibido.
    return null;
  }
}
