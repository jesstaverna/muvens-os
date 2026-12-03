import {describe,expect,it} from 'vitest';
import {highScore,highScoreOnly} from './high-score';

describe('Exibição de prospectos com nota verde acima de 60',()=>{
  it('exige mais de 60, inclusive no caso de notas decimais',()=>{
    expect(highScore(59)).toBe(false);
    expect(highScore(60)).toBe(false);
    expect(highScore(60.1)).toBe(true);
    expect(highScore(61)).toBe(true);
    expect(highScore(100)).toBe(true);
    expect(highScore(null)).toBe(false);
    expect(highScore(undefined)).toBe(false);
    expect(highScore(Number.NaN)).toBe(false);
  });
  it('filtra a visualização sem modificar os prospectos originais',()=>{
    const rows=[{id:'a',score:45},{id:'b',score:60},{id:'c',score:62},{id:'d',score:null},{id:'e',score:68}];
    expect(highScoreOnly(rows).map(row=>row.id)).toEqual(['c','e']);
    expect(rows).toHaveLength(5);
  });
});
