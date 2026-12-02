/** Agrupamento do quadro por responsável principal (sem duplicar tarefas colaborativas). */
export type TaskBoardPerson={id:string;name:string};
export type TaskWithOwner={id:string;assignee_id:string|null;assignee?:string|null};

export type PersonColumn={
  key:string;
  label:string;
  personId:string|null;
  taskIds:string[];
};

export function personColumns(tasks:TaskWithOwner[],people:TaskBoardPerson[]):PersonColumn[]{
  const sorted=[...people].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const seen=new Set(sorted.map(person=>person.id));
  const missing=new Map<string,string>();
  for(const task of tasks){
    if(task.assignee_id&&!seen.has(task.assignee_id)&&!missing.has(task.assignee_id)){
      missing.set(task.assignee_id,task.assignee?.trim()||'Integrante indisponível');
    }
  }
  const all=[...sorted,...[...missing].map(([id,name])=>({id,name}))];
  const columns:PersonColumn[]=all.map(person=>({
    key:'person:'+person.id,label:person.name,personId:person.id,
    taskIds:tasks.filter(task=>task.assignee_id===person.id).map(task=>task.id)
  }));
  columns.push({
    key:'unassigned',label:'Sem responsável',personId:null,
    taskIds:tasks.filter(task=>!task.assignee_id).map(task=>task.id)
  });
  return columns;
}

export function initials(value:string):string{
  const parts=value.trim().split(/\s+/).filter(Boolean);
  if(!parts.length)return '—';
  return (parts.length===1?parts[0].slice(0,2):parts[0][0]+parts[parts.length-1][0])
    .toLocaleUpperCase('pt-BR');
}
