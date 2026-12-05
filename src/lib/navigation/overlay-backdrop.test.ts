import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

describe('Fechamento consistente das fichas modais',()=>{
 const components=[
  'src/components/DetailOverlay.tsx',
  'src/app/(app)/crm/LeadDetailOverlay.tsx',
  'src/app/(app)/prospeccao/ProspectDetailOverlay.tsx',
 ];
 for(const path of components){
  it(path+' fecha apenas ao clicar no fundo, sem bloquear o painel',()=>{
   const c=readFileSync(join(process.cwd(),path),'utf8');
   expect(c).toContain('aria-label="Fechar ficha clicando fora da janela"');
   expect(c).toContain('onClick={close} tabIndex={-1}');
   expect(c).toContain('className="relative z-10 flex');
   expect(c).toContain('role="dialog" aria-modal="true"');
  });
 }
});
