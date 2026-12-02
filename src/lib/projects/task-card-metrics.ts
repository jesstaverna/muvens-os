/** Indicadores REAIS dos cards; ausência de dados não é progresso fictício. */
export interface TaskCardMetrics {
  checklistDone:number;
  checklistTotal:number;
  recordedMinutes:number;
  timeEntries:number;
}
export type TaskCardMetricMap=Record<string,TaskCardMetrics>;
export type TaskChecklistRow={task_id:string;done:boolean};
export type TaskTimeRow={task_id:string;minutes:number};

/** Conta itens e soma apontamentos visíveis pelas permissões da sessão. */
export function summarizeTaskCardMetrics(
  taskIds:readonly string[],
  items:readonly TaskChecklistRow[],
  entries:readonly TaskTimeRow[],
):TaskCardMetricMap{
  const metrics:TaskCardMetricMap=Object.fromEntries(
    taskIds.map(id=>[id,{checklistDone:0,checklistTotal:0,recordedMinutes:0,timeEntries:0}])
  );
  for(const item of items){
    const current=metrics[item.task_id];
    if(!current)continue;
    current.checklistTotal++;
    if(item.done)current.checklistDone++;
  }
  for(const entry of entries){
    const current=metrics[entry.task_id];
    if(!current)continue;
    current.timeEntries++;
    if(Number.isFinite(entry.minutes)&&entry.minutes>0)
      current.recordedMinutes+=entry.minutes;
  }
  return metrics;
}

export function checklistPercent(metric:TaskCardMetrics):number|null {
  return metric.checklistTotal>0
    ?Math.round(100*metric.checklistDone/metric.checklistTotal)
    :null;
}
