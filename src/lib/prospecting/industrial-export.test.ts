import {describe,it,expect} from 'vitest';
import {industrialCsv} from './industrial-export';
describe('industrial CSV',()=>{it('preserves UTF-8 and escapes spreadsheet formulas and quotes',()=>{const c=industrialCsv([{name:'=1+1',city:'Curitiba "PR"',status:'novo',blocked:false}]);expect(c.charCodeAt(0)).toBe(0xfeff);expect(c).toContain('"\'=1+1"');expect(c).toContain('"Curitiba ""PR"""');expect(c).toContain('não encontrado');expect(c).not.toContain('Posso preparar');});});
