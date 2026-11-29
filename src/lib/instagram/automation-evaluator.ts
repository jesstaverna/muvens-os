import { flowSchema,simulateFlow,type AutomationFlow } from './automation-schema';
export type Candidate={id:string;brand:string;definition:unknown};
export type SimulationEvent={kind:'comment'|'message';text:string;mediaId?:string};
export function evaluateDrafts(brand:string,candidates:Candidate[],event:SimulationEvent){
 const results=candidates.filter(c=>c.brand===brand).flatMap(c=>{
  const flow=flowSchema.safeParse(c.definition);
  return flow.success?[{id:c.id,flow:flow.data,result:simulateFlow(flow.data,event)}]:[];
 });
 const matches=results.filter(r=>r.result.matched);
 const responseCount=matches.filter(r=>r.result.steps.some(s=>s.type!=='crm_tag')).length;
 return {results,matches,conflict:responseCount>1};
}
export function simulationRecord(flow:AutomationFlow,event:SimulationEvent,conflict=false){
 const result=simulateFlow(flow,event);
 return {status:result.matched?(conflict?'conflict':'matched'):'no_match',result:{...result,conflict:result.matched&&conflict,simulation_only:true}};
}
