import { describe,it,expect } from 'vitest';
import { migrationFlowSchema } from './migration-draft';
import { projectMigrationSequence } from './migration-sequence';
const original={source_id:'one',source_status:'active',source_type:'automation',slug:'one',name:'Teste',triggers:[{kind:'comment',keywords:['SITE']}],public_replies:['A','B','C'],messages:[{id:'1',timing:'immediate',text:'Receba aqui'},{id:'2',timing:'followup',text:'Primeira',wait_for:'contact_reply',delay_seconds:60},{id:'3',timing:'followup',text:'Segunda',delay_seconds:60},{id:'4',timing:'followup',text:'Terceira',delay_seconds:60}]};
describe('Migration sequence projection',()=>{
 it('waits for inbound reply, then projects intervals relative to previous step',()=>{
 const flow=migrationFlowSchema.parse(original);
 expect(projectMigrationSequence(flow,'comment',[]).steps.map(s=>s.status)).toEqual(['preview','waiting','waiting','waiting']);
 expect(projectMigrationSequence(flow,'comment',[{kind:'contact_reply',at:120}]).steps.map(s=>s.at)).toEqual([0,180,240,300]);
 });
 it('never treats a button click alone as permission for more messages',()=>{
 const flow=migrationFlowSchema.parse({...original,messages:[original.messages[0],{id:'2',timing:'followup',text:'Oi',wait_for:'button_click',delay_seconds:0}]});
 expect(projectMigrationSequence(flow,'comment',[{kind:'button_click',at:10}]).steps[1].status).toBe('waiting');
 });
 it('blocks expired windows and unknown intervals',()=>{
 const flow=migrationFlowSchema.parse({...original,messages:[original.messages[0],{id:'2',timing:'followup',text:'Oi',delay_seconds:86400}]});
 expect(projectMigrationSequence(flow,'message',[]).steps[1].status).toBe('blocked');
 const unknown=migrationFlowSchema.parse({...original,messages:[original.messages[0],{id:'2',timing:'followup',text:'Oi'}]});
 expect(projectMigrationSequence(unknown,'message',[]).steps[1].status).toBe('blocked');
 });
 it('does not consume one simulated reply for two independent waits',()=>{
 const flow=migrationFlowSchema.parse({...original,messages:[original.messages[0],{id:'2',timing:'followup',text:'Oi',wait_for:'contact_reply'},{id:'3',timing:'followup',text:'Oi',wait_for:'contact_reply'}]});
 expect(projectMigrationSequence(flow,'comment',[{kind:'contact_reply',at:10}]).steps.map(s=>s.status)).toEqual(['preview','preview','waiting']);
 });
 it('preserves unresolved graph conditions and stops at explicit condition',()=>{
 const flow=migrationFlowSchema.parse({...original,source_graph:{nodes:[]},messages:[original.messages[0],{id:'2',timing:'followup',text:'Oi',conditions:{tag:'x'}}]});
 const result=projectMigrationSequence(flow,'comment',[]);
 expect(result.graphReview).toBe(true);expect(result.steps[1].status).toBe('blocked');
 });
});
