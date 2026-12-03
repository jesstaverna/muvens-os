import {describe,it,expect} from 'vitest';
import {canEditPreparedPublication,parsePreparedSettings,publicationStatusAdvice} from './publication-queue-edit';

describe('draft-only publication editing',()=>{
  it('permits only unarmed and unclaimed preparations without Meta containers',()=>{
    const original={state:'prepared',armed_at:null,claimed_at:null,container_id:null,published_media_id:null,child_container_ids:[]};
    expect(canEditPreparedPublication(original)).toBe(true);
    for(const changed of [
      {...original,state:'creating'}, {...original,state:'container_ready'},
      {...original,state:'failed'}, {...original,state:'uncertain'},
      {...original,state:'published'}, {...original,state:'cancelled'},
      {...original,armed_at:'2026-12-02T12:00:00Z'},
      {...original,claimed_at:'2026-12-02T12:00:00Z'},
      {...original,container_id:'100'}, {...original,published_media_id:'200'},
      {...original,child_container_ids:['300']}
    ])expect(canEditPreparedPublication(changed)).toBe(false);
  });
  it('preserves a final caption, switches to manual and clears schedule',()=>{
    expect(parsePreparedSettings({mode:'manual',caption:'  Legenda pronta!\n#Muvens  ',date:'2026-12-04',time:'10:00'}))
      .toEqual({ok:true,settings:{publication_mode:'manual',scheduled_at:null,caption:'Legenda pronta!\n#Muvens'}});
  });
  it('converts Brasilia date and time to absolute ISO and rejects past times',()=>{
    const now=new Date('2026-12-02T14:00:00Z');
    expect(parsePreparedSettings({mode:'automatic',date:'2026-12-03',time:'09:30',caption:'Teste'},now))
      .toEqual({ok:true,settings:{publication_mode:'automatic',scheduled_at:'2026-12-03T12:30:00.000Z',caption:'Teste'}});
    expect(parsePreparedSettings({mode:'automatic',date:'2026-12-02',time:'10:59',caption:'Teste'},now).ok).toBe(false);
  });
  it('rejects invalid schedules and oversized or blank captions',()=>{
    expect(parsePreparedSettings({mode:'automatic',date:'2026-02-30',time:'20:00',caption:'Ok'}).ok).toBe(false);
    expect(parsePreparedSettings({mode:'automatic',date:'2026-12-10',time:'25:61',caption:'Ok'}).ok).toBe(false);
    expect(parsePreparedSettings({mode:'manual',caption:' '.repeat(10)}).ok).toBe(false);
    expect(parsePreparedSettings({mode:'manual',caption:'a'.repeat(2201)}).ok).toBe(false);
  });
  it('never presents failed or uncertain statuses as safe to retry',()=>{
    expect(publicationStatusAdvice('failed')).toContain('Confira o erro');
    expect(publicationStatusAdvice('uncertain')).toContain('Resultado externo não confirmado');
    expect(publicationStatusAdvice('prepared')).toBe(null);
  });
});
