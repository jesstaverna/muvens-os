import {it,expect} from 'vitest';
import {normalizeTimer,elapsedAt,readable} from './task-timer';
it('continua contando a partir do horário persistido, não do número de ticks',()=>{const t=normalizeTimer({elapsed:60000,startedAt:1000},10000);expect(elapsedAt(t,11000)).toBe(70000);expect(readable(elapsedAt(t,11000))).toBe('00:01:10');});
it('não soma tempo após pausa e recupera o formato antigo do cronômetro',()=>{const t=normalizeTimer({elapsed:70000,startedAt:null},100000);expect(elapsedAt(t,999999)).toBe(70000);expect(t.registeringUntil).toBe(0);});
it('limita horas ao intervalo aceito pelo banco',()=>{expect(elapsedAt(normalizeTimer({elapsed:90000000,startedAt:1},100),100)).toBe(86400000);});
