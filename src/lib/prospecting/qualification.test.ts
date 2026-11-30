import {describe,it,expect} from 'vitest';
import {qualificationSchema} from './qualification';
const base={fit:'unknown',interest:'unknown',timing:'unknown',next_action:'review',next_date:'',notes:''};
describe('Qualificação manual',()=>{it('preserva desconhecido sem inventar interesse',()=>expect(qualificationSchema.parse(base).next_date).toBeNull());it('rejeita datas inválidas e retorno sem interesse',()=>{expect(qualificationSchema.safeParse({...base,next_date:'2026-02-30'}).success).toBe(false);expect(qualificationSchema.safeParse({...base,interest:'not_interested',next_action:'follow_up'}).success).toBe(false);});});
