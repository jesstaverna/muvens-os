import { describe,it,expect } from 'vitest';
import { flowSchema,importSchema,simulateFlow } from './automation-schema';
const raw={slug:'diagnostico',name:'Diagnóstico',trigger:{kind:'comment',keywords:['MAPA'],match:'exact',media_ids:['123']},steps:[{type:'private_reply',text:'Olá!'}]};
describe('automation draft and simulator',()=>{
 it('validates explicit version and rejects repeated slugs',()=>{expect(importSchema.safeParse({version:1,flows:[raw]}).success).toBe(true);expect(importSchema.safeParse({version:1,flows:[raw,raw]}).success).toBe(false);});
 it('matches normalized keyword and specific media without sending',()=>{const flow=flowSchema.parse(raw);expect(simulateFlow(flow,{kind:'comment',text:' mapa ',mediaId:'123'}).matched).toBe(true);expect(simulateFlow(flow,{kind:'comment',text:'mapa',mediaId:'999'}).matched).toBe(false);expect(simulateFlow(flow,{kind:'comment',text:'quero mapa',mediaId:'123'}).matched).toBe(false);});
 it('rejects incompatible and repeated replies',()=>{expect(flowSchema.safeParse({...raw,steps:[{type:'direct_reply',text:'Oi'}]}).success).toBe(false);expect(flowSchema.safeParse({...raw,steps:[...raw.steps,...raw.steps]}).success).toBe(false);});
});
