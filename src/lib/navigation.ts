import {GROUP_ORDER} from './permissions';

export type NavigationItem={key:string;label:string;href:string;icon:string;phase:number;group:string};
const DAILY_KEYS=['projetos','calendario','crm'] as const;
const DAILY_LABELS:Record<string,string>={
  projetos:'Projetos e tarefas',calendario:'Agenda',crm:'Central Comercial',
  prospeccao:'Prospecção anterior',marketing:'Marketing',trafego:'Tráfego pago',
};

export function navigationSections<T extends NavigationItem>(items:readonly T[]){
  const operational=items.filter(item=>item.phase===1);
  const daily=DAILY_KEYS.flatMap(key=>{
    const item=operational.find(item=>item.key===key);
    return item?[{...item,label:DAILY_LABELS[key]}]:[];
  });
  const dailyKeys=new Set(daily.map(item=>item.key));
  const groups=GROUP_ORDER.map(name=>({
    name,items:operational.filter(item=>item.group===name&&!dailyKeys.has(item.key)).map(item=>item.key==='prospeccao'?{...item,label:DAILY_LABELS.prospeccao,href:'/prospeccao?tab=prospectos&grp=todos&min=0'}:item)
  })).filter(group=>group.items.length>0);
  return {daily,groups,home:operational.find(item=>item.key==='dashboard'),
    settings:operational.find(item=>item.key==='configuracoes'),
    planned:items.filter(item=>item.phase>1)};
}

export function isNavigationActive(pathname:string,href:string){
  const path=href.split('?')[0];
  return pathname===path||pathname.startsWith(path+'/');
}

export function searchNavigation(items:readonly NavigationItem[],query:string){
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const term=normalize(query.trim());
  const {home,daily,groups,settings}=navigationSections(items);
  const ordered=[...(home?[home]:[]),...daily,...groups.flatMap(group=>group.items),...(settings?[settings]:[])];
  if(!term)return ordered.slice(0,6);
  return ordered.filter(item=>normalize(item.label+' '+item.key+' '+(items.find(original=>original.key===item.key)?.label??'')).includes(term)).slice(0,6);
}
