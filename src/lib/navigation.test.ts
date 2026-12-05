import {describe,expect,it} from 'vitest';
import {GROUP_ORDER,SECONDARY_GROUP,NAV_ORDER,MODULES,canAccess,type Role} from './permissions';

describe('MUVENS OS navigation IA',()=>{
  const primary=MODULES.filter(item=>item.phase===1||item.done);
  it('keeps exactly one home and fixed admin settings',()=>{
    expect(MODULES.filter(item=>item.key==='dashboard')).toHaveLength(1);
    expect(MODULES.find(item=>item.key==='dashboard')?.href).toBe('/dashboard');
    expect(MODULES.find(item=>item.key==='configuracoes')?.href).toBe('/configuracoes');
    expect(MODULES.find(item=>item.key==='configuracoes')?.group).toBe('Sistema');
  });
  it('keeps all operational features accessible inside four main groups or secondary tools',()=>{
    expect(GROUP_ORDER).toHaveLength(4);
    for(const item of primary){
      if(item.key==='dashboard'||item.key==='configuracoes')continue;
      expect([...GROUP_ORDER,SECONDARY_GROUP]).toContain(item.group);
    }
    expect(new Set(MODULES.map(item=>item.key)).size).toBe(MODULES.length);
    expect(new Set(MODULES.map(item=>item.href)).size).toBe(MODULES.length);
  });
  it('prioritizes operational production without hiding marketing',()=>{
    const module=(key:string)=>MODULES.find(item=>item.key===key);
    expect(module('projetos')?.group).toBe('Operação');
    expect(module('calendario')?.group).toBe('Operação');
    expect(module('clientes')?.group).toBe('Comercial');
    expect(module('inteligencia-mercado')?.group).toBe(SECONDARY_GROUP);
    expect(module('contratos')?.group).toBe('Gestão');
    expect(NAV_ORDER.slice(0,4)).toEqual(['projetos','calendario','crm','prospeccao']);
    expect(module('prospeccao')?.group).toBe('Comercial');
    expect(module('marketing')?.group).toBe('Marketing');
    expect(module('marketing')?.done).toBe(true);
    expect(module('trafego')?.group).toBe('Marketing');
    expect(module('financeiro')?.group).toBe('Gestão');
    expect(module('brand')?.group).toBe('Mais ferramentas');
  });
  it('separates unavailable modules without revoking direct access',()=>{
    const planned=MODULES.filter(item=>item.phase>1&&!item.done);
    expect(planned.map(item=>item.key).sort()).toEqual(['atendimento-ia','ia','relatorios']);
    expect(canAccess('admin','marketing')).toBe(true);
    expect(canAccess('designer','marketing')).toBe(false);
    expect(canAccess('trafego','trafego')).toBe(true);
    const roles:Role[]=['admin','comercial','financeiro','designer','trafego','cliente'];
    for(const role of roles){
      for(const item of MODULES){
        expect(canAccess(role,item.key)).toBe(item.roles.includes(role));
      }
    }
  });
});
