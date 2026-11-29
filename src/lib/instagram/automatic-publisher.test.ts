import { describe,it,expect,vi,afterEach } from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('./publication-runner',()=>({advancePublication:vi.fn()}));
import { processDuePublications } from './automatic-publisher';
import { advancePublication } from './publication-runner';
import type { SupabaseClient } from '@supabase/supabase-js';
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
describe('Automatic publishing safeguards',()=>{
 it('is disabled unless both flags are explicitly enabled',async()=>{
  vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.stubEnv('INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED','false');
  const db={from:vi.fn()} as unknown as SupabaseClient;
  expect(await processDuePublications(db)).toEqual({enabled:false,processed:0});
  expect(db.from).not.toHaveBeenCalled();expect(advancePublication).not.toHaveBeenCalled();
 });
 it('requires a confirmed manual post first',async()=>{
  vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.stubEnv('INSTAGRAM_AUTOMATIC_PUBLISH_ENABLED','true');
  const q={select:vi.fn(),eq:vi.fn(),not:vi.fn(),limit:vi.fn(async()=>({data:[],error:null}))};
  q.select.mockReturnValue(q);q.eq.mockReturnValue(q);q.not.mockReturnValue(q);
  const db={from:vi.fn(()=>q)} as unknown as SupabaseClient;
  expect(await processDuePublications(db)).toMatchObject({enabled:false,processed:0,reason:'manual_validation_required'});
  expect(advancePublication).not.toHaveBeenCalled();
 });
});
