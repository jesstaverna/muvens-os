import {describe,expect,it} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';

/** Em rotas paralelas, as páginas estáticas devem ganhar do segmento (.)[id]. */
describe('Rotas estáticas em módulos com ficha modal',()=>{
  const routes=[
    ['crm','novo'],
    ['prospeccao','piloto'],
    ['prospeccao','industrial']
  ] as const;
  for(const [module,slug] of routes){
    it(module+'/'+slug+' não deve ser confundido com ID de registro',()=>{
      const base=join(process.cwd(),'src/app/(app)',module);
      expect(existsSync(join(base,slug,'page.tsx'))).toBe(true);
      const modal=join(base,'@modal','(.)'+slug,'page.tsx');
      expect(existsSync(modal)).toBe(true);
      expect(readFileSync(modal,'utf8')).toContain('return null');
    });
  }
});
