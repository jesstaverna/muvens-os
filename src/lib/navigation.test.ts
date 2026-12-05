import {describe,expect,it} from 'vitest';
import {GROUP_ORDER,MODULES,canAccess,type Role} from './permissions';

describe('MUVENS OS navigation IA',()=>{
  const primary=MODULES.filter(item=>item.phase===1||item.done);
  it('keeps exactly one home and fixed admin settings',()=>{
    expect(MODULES.filter(item=>item.key==='dashboard')).toHaveLength(1);
    expect(MODULES.find(item=>item.key==='dashboard')?.href).toBe('/dashboard');
    expect(MODULES.find(item=>item.key==='configuracoes')?.href).toBe('/configuracoes');
    expect(MODULES.find(item=>item.key==='configuracoes')?.group).toBe('Sistema');
  });
  it('keeps all operational features accessible inside five groups',()=>{
    expect(GROUP_ORDER).toHaveLength(5);
    for(const item of primary){
      if(item.key==='dashboard'||item.key==='configuracoes')continue;
      expect(GROUP_ORDER).toContain(item.group);
    }
    expect(new Set(MODULES.map(item=>item.key)).size).toBe(MODULES.length);
    expect(new Set(MODULES.map(item=>item.href)).size).toBe(MODULES.length);
  });
  it('prioritizes operational production without hiding marketing',()=>{
    const module=(key:string)=>MODULES.find(item=>item.key===key);
    expect(module('projetos')?.group).toBe('Meu trabalho');
    expect(module('calendario')?.group).toBe('Meu trabalho');
    expect(module('clientes')?.group).toBe('Clientes e comercial');
    expect(module('inteligencia-mercado')?.group).toBe('Clientes e comercial');
    expect(module('prospeccao')?.group).toBe('Clientes e comercial');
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

import {navigationSections,searchNavigation,isNavigationActive} from './navigation';
describe('Acesso rápido sem módulos duplicados',()=>{
 function forRole(role:Role){return MODULES.filter(m=>m.roles.includes(role)).map(m=>({...m,phase:m.done?1:m.phase}));}
 it('preserves every allowed operational destination once',()=>{
  for(const role of ['admin','comercial','financeiro','designer','trafego'] as Role[]){
   const items=forRole(role);const {daily,groups,home,settings,planned}=navigationSections(items);
   const destinations=[...daily,...groups.flatMap(g=>g.items),...(home?[home]:[]),...(settings?[settings]:[]),...planned];
   expect(destinations.map(d=>d.key).sort()).toEqual(items.map(i=>i.key).sort());
  }
 });
 it('shows three daily destinations and groups marketing without hiding access',()=>{
  const items=forRole('admin');
  expect(navigationSections(items).daily.map(i=>i.key)).toEqual(['projetos','calendario','crm']);
  expect(navigationSections(items).daily.find(i=>i.key==='crm')?.label).toBe('Central Comercial');
  const legacy=navigationSections(items).groups.find(g=>g.name==='Clientes e comercial')?.items.find(i=>i.key==='prospeccao');
  expect(legacy?.href).toBe('/prospeccao?tab=prospectos&grp=todos&min=0');
  expect(isNavigationActive('/prospeccao',legacy!.href)).toBe(true);
  const marketing=navigationSections(items).groups.find(group=>group.name==='Marketing');
  expect(marketing?.items.map(item=>item.key)).toEqual(['marketing','trafego']);
  expect(searchNavigation(items,'Marketing').map(item=>item.key)).toContain('marketing');
  expect(searchNavigation(items,'Tráfego').map(item=>item.key)).toContain('trafego');
  expect(searchNavigation(items,'prospeccao').map(i=>i.key)).toContain('prospeccao');
  expect(searchNavigation(items,'relatorios')).toHaveLength(0);
  expect(isNavigationActive('/projetos/conteudos','/projetos')).toBe(true);
 });
});
