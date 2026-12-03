import {describe,it,expect} from 'vitest';
import {consentRecord,whatsappStage,inboundPhones} from './industrial-whatsapp';
describe('industrial WhatsApp eligibility',()=>{
 it('requires recorded opt-in and explicit activation',()=>{const w=consentRecord('(41) 99999-9999','Autorização registrada no formulário')!;expect(w.phone).toBe('5541999999999');expect(whatsappStage(w,null,false)).toBeNull();expect(whatsappStage({...w,enabled:true},null,false)).toBe('initial');expect(consentRecord('123','x')).toBeNull();});
 it('blocks after any reply, revocation or uncertain send',()=>{const w={...consentRecord('41999999999','Autorização registrada')!,enabled:true};expect(whatsappStage({...w,repliedAt:new Date().toISOString()},null,false)).toBeNull();expect(whatsappStage({...w,claim:{stage:'initial',at:new Date().toISOString(),state:'uncertain',providerId:null}},null,false)).toBeNull();expect(whatsappStage(w,null,true)).toBeNull();});
 it('only processes inbound messages for configured phone ID',()=>{const p={object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'123'},messages:[{from:'5541999999999',timestamp:'1796644800',text:{body:'Não quero mais'}}]}}]}]};expect(inboundPhones(p,'wrong')).toEqual([]);expect(inboundPhones(p,'123')[0]?.optOut).toBe(true);});
});
