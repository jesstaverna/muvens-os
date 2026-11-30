export type Prospect={id:string;source:string;status:string;lead_id:string|null;analyzed_at:string|null;analysis_error:string|null;report_first_viewed_at:string|null};
export type Message={prospect_id:string;status:string;channel:string;sent_at:string|null};
export type Proposal={id:string;lead_id:string|null;status:string;sent_at:string|null;total_value:number|null};
export type Contract={id:string;proposal_id:string|null;status:string;signed_at:string|null;total_value:number|null};
export type QualificationRow={prospect_id:string;fit:string;interest:string};
const sum=(r:{total_value:number|null}[])=>r.reduce((s,x)=>s+Number(x.total_value??0),0);
export function commercialResults(input:{prospects:Prospect[];messages:Message[];leadIds:string[];proposals:Proposal[];contracts:Contract[];qualifications:QualificationRow[]}){
 const ps=input.prospects.filter(p=>p.source!=='inbound');
 const ids=new Set(ps.map(p=>p.id));
 const sent=input.messages.filter(m=>ids.has(m.prospect_id)&&m.status==='enviada'&&!!m.sent_at);
 const contacted=new Set(sent.map(m=>m.prospect_id));
 // Current status alone is not historical evidence of an outreach message.
 const leads=new Set(input.leadIds.filter(id=>ps.some(p=>p.lead_id===id)));
 const proposals=input.proposals.filter(p=>p.lead_id&&leads.has(p.lead_id));
 const sentProps=proposals.filter(p=>!!p.sent_at);
 const accepted=proposals.filter(p=>p.status==='aceita');
 const propIds=new Set(proposals.map(p=>p.id));
 const signed=input.contracts.filter(c=>c.proposal_id&&propIds.has(c.proposal_id)&&c.status==='assinado'&&!!c.signed_at);
 const quals=input.qualifications.filter(q=>ids.has(q.prospect_id));
 const responseNow=ps.filter(p=>p.status==='respondeu').length;
 return {found:ps.length,analyzed:ps.filter(p=>p.analyzed_at&&!p.analysis_error).length,analysisErrors:ps.filter(p=>p.analysis_error).length,
 goodFit:quals.filter(q=>q.fit==='good').length,interested:quals.filter(q=>q.interest==='interested').length,
 contacted:contacted.size,email:sent.filter(m=>m.channel==='email').length,whatsapp:sent.filter(m=>m.channel==='whatsapp_manual').length,
 responseNow,opened:ps.filter(p=>p.report_first_viewed_at).length,leads:leads.size,linkedProspects:ps.filter(p=>p.lead_id&&leads.has(p.lead_id)).length,
 sentProposals:sentProps.length,accepted:accepted.length,openValue:sum(proposals.filter(p=>['enviada','visualizada','em_negociacao'].includes(p.status))),
 signed:signed.length,signedValue:sum(signed),acceptedValue:sum(accepted)};
}
