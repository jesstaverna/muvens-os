import {describe,expect,it} from 'vitest';
import {initials,personColumns} from './task-board-people';

describe('TaskBoard by person',()=>{
  const people=[{id:'p2',name:'Zara'} ,{id:'p1',name:'Ana'}];
  const tasks=[
    {id:'t1',assignee_id:'p2',assignee:'Zara'},
    {id:'t2',assignee_id:'p1',assignee:'Ana'},
    {id:'t3',assignee_id:null,assignee:null},
    {id:'t4',assignee_id:'p1',assignee:'Ana'}
  ];
  it('groups by primary assignee in alphabetical order and keeps unassigned',()=>{
    const cols=personColumns(tasks,people);
    expect(cols.map(x=>x.label)).toEqual(['Ana','Zara','Sem responsável']);
    expect(cols.map(x=>x.taskIds)).toEqual([['t2','t4'],['t1'],['t3']]);
    expect(cols.flatMap(x=>x.taskIds).sort()).toEqual(tasks.map(x=>x.id).sort());
  });
  it('does not lose tasks assigned to a deactivated team member',()=>{
    const cols=personColumns([{id:'t5',assignee_id:'old',assignee:'Pessoa desativada'}],people);
    expect(cols.find(x=>x.personId==='old')?.taskIds).toEqual(['t5']);
    expect(cols.find(x=>x.personId==='old')?.label).toBe('Pessoa desativada');
  });
  it('does not duplicate shared tasks or mutate staff ordering',()=>{
    const cols=personColumns(tasks,people);
    expect(cols.flatMap(x=>x.taskIds)).toHaveLength(tasks.length);
    expect(people[0].name).toBe('Zara');
  });
  it('handles an empty team and no assignments',()=>{
    expect(personColumns([{id:'a',assignee_id:null}],[]))
      .toEqual([{key:'unassigned',label:'Sem responsável',personId:null,taskIds:['a']}]);
  });
  it('formats avatar initials consistently',()=>{
    expect(initials('Ana Beatriz Martins')).toBe('AM');
    expect(initials('Pedro')).toBe('PE');
    expect(initials(' ')).toBe('—');
  });
});
