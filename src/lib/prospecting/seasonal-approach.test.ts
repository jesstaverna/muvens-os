import {describe,it,expect} from 'vitest';
import {seasonalApproach,APPROACH_OPT_OUT} from './seasonal-approach';
describe('modelo de abordagem',()=>{
 it('usa o próximo ano em dezembro e o nome real da empresa',()=>{expect(seasonalApproach('Empresa X',new Date(2026,11,4))).toContain('Pensando em 2027');expect(seasonalApproach('Empresa X',new Date(2026,11,4))).toContain('Empresa X');});
 it('não mantém uma referência vencida em janeiro',()=>{expect(seasonalApproach('Empresa X',new Date(2027,0,4))).not.toContain('2027');expect(APPROACH_OPT_OUT).toContain('não entrarei em contato novamente');});
});
