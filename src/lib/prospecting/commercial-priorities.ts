export type PriorityLead={id:string;name:string;company:string|null;last_contact_at:string|null;next_action:string|null;next_action_at:string|null;created_at:string;form_origin:string|null};
export type HumanInteraction={lead_id:string;created_at:string;kind:string};
export type PriorityQualification={lead_id:string;score:number|null;fit:string|null;answered_at:string|null};
export type PriorityItem={id:string;title:string;description:string;href:string;kind:'hot'|'due'|'inbound';at:string};
export function commercialPriorities(leads:PriorityLead[],quals:PriorityQualification[],now:Date,interactions:HumanInteraction[]=[]){
 const latest=new Map<string,PriorityQualification>();
 for(const q of [...quals].sort((a,b)=>(b.answered_at??'').localeCompare(a.answered_at??'')))if(q.answered_at&&!latest.has(q.lead_id))latest.set(q.lead_id,q);
 const contacts=new Map<string,string>();for(const i of interactions){if(!['ligacao','whatsapp','email','reuniao'].includes(i.kind))continue;const previous=contacts.get(i.lead_id);if(!previous||Date.parse(i.created_at)>Date.parse(previous))contacts.set(i.lead_id,i.created_at);}
 const items:PriorityItem[]=[];
 for(const l of leads){
  const q=latest.get(l.id),contact=contacts.get(l.id);
  const base={id:l.id,title:l.company?l.name+' · '+l.company:l.name,href:'/crm/'+l.id};
  if(l.next_action_at&&l.next_action&&Date.parse(l.next_action_at)<=now.getTime())items.push({...base,kind:'due',description:l.next_action,at:l.next_action_at});
  else if(q?.fit==='quente'&&typeof q.score==='number'&&q.score>=70&&q.answered_at&&(!contact||Date.parse(contact)<Date.parse(q.answered_at)))items.push({...base,kind:'hot',description:'Questionário respondido · '+q.score+'/100',at:q.answered_at});
  else if(['sites','diagnostico','gmn','meta_gmn'].includes(l.form_origin??'')&&!contact)items.push({...base,kind:'inbound',description:'Novo pedido pelo formulário · aguardando primeiro contato',at:l.created_at});
 }
 const weight={due:0,hot:1,inbound:2};
 return items.sort((a,b)=>weight[a.kind]-weight[b.kind]||a.at.localeCompare(b.at)||a.id.localeCompare(b.id));
}
