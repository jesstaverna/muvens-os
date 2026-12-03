import {describe,expect,it} from 'vitest';
import {
  parseProspectModalSource,prospectModalHref,prospectNeighbors
} from './modal-navigation';

describe('Prospect overlay navigation',()=>{
  it('builds local links for radar, kanban and filtered prospect lists',()=>{
    expect(prospectModalHref('a-1','radar')).toBe('/prospeccao/a-1?from=radar');
    expect(prospectModalHref('a-1','kanban')).toBe('/prospeccao/a-1?from=kanban');
    expect(prospectModalHref('a-1','prospectos')).toBe('/prospeccao/a-1?from=prospectos');
  });
  it('rejects unknown navigation sources',()=>{
    expect(parseProspectModalSource('https://evil.example')).toBe('radar');
    expect(parseProspectModalSource(undefined)).toBe('radar');
    expect(parseProspectModalSource('kanban')).toBe('kanban');
  });
  it('navigates only within retrieved records',()=>{
    const people=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
    expect(prospectNeighbors(people,'b')).toEqual({previous:people[0],next:people[2]});
    expect(prospectNeighbors(people,'a')).toEqual({previous:null,next:people[1]});
    expect(prospectNeighbors(people,'missing')).toEqual({previous:null,next:null});
  });
});
