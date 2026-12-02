import {describe,expect,it} from 'vitest';
import {leadModalHref,leadNeighbors,leadView} from './modal-navigation';

describe('Contextual CRM lead navigation',()=>{
  it('preserves Kanban, list and calendar context plus filters',()=>{
    const href=leadModalHref('abc',{from:'kanban',q:'Uma empresa & outra',owner:'u-1',origin:'sites'});
    const url=new URL(href,'https://example.org');
    expect(url.pathname).toBe('/crm/abc');
    expect(url.searchParams.get('from')).toBe('kanban');
    expect(url.searchParams.get('q')).toBe('Uma empresa & outra');
    expect(url.searchParams.get('owner')).toBe('u-1');
    expect(url.searchParams.get('origin')).toBe('sites');
  });
  it('rejects invalid origins and view names',()=>{
    expect(leadView('external')).toBe('kanban');
    expect(leadView('lista')).toBe('lista');
    expect(leadView('calendario')).toBe('calendario');
    expect(leadModalHref('abc',{from:'lista',origin:'external'})).not.toContain('origin=');
  });
  it('only navigates among actually retrieved leads',()=>{
    const items=[{id:'a'},{id:'b'},{id:'c'}];
    expect(leadNeighbors(items,'b')).toEqual({previous:items[0],next:items[2]});
    expect(leadNeighbors(items,'a')).toEqual({previous:null,next:items[1]});
    expect(leadNeighbors(items,'unknown')).toEqual({previous:null,next:null});
  });
});
