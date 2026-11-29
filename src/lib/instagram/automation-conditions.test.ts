import { describe,it,expect } from 'vitest';
import { flowSchema,simulateFlow } from './automation-schema';
const base={slug:'teste',name:'Teste',trigger:{kind:'message',keywords:['quero'],match:'contains',media_ids:[]},steps:[{type:'condition',condition:{keywords:['site'],match:'contains'},then:[{type:'direct_reply',text:'Sobre sites'}],otherwise:[{type:'direct_reply',text:'Sobre outros serviços'}]}]};
describe('Conditional draft branches',()=>{
 it('selects only the matching branch',()=>{const flow=flowSchema.parse(base);expect(simulateFlow(flow,{kind:'message',text:'quero site'}).steps).toEqual([{type:'direct_reply',text:'Sobre sites'}]);expect(simulateFlow(flow,{kind:'message',text:'quero ajuda'}).steps).toEqual([{type:'direct_reply',text:'Sobre outros serviços'}]);expect(simulateFlow(flow,{kind:'message',text:'oi'}).steps).toEqual([]);});
 it('rejects repeated reply on any executable path',()=>{expect(flowSchema.safeParse({...base,steps:[...base.steps,{type:'direct_reply',text:'Duplicado'}]}).success).toBe(false);});
});
