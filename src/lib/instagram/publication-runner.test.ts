import { describe,it,expect,vi,afterEach } from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('./publisher',()=>({createImageContainer:vi.fn(),publishImageContainer:vi.fn(),readContainerStatus:vi.fn()}));
import { advancePublication } from './publication-runner';
import { createImageContainer,publishImageContainer,readContainerStatus } from './publisher';
import type { SupabaseClient } from '@supabase/supabase-js';
const id='12345678-1234-1234-1234-123456789012';
const activity='22345678-1234-1234-1234-123456789012';
function database(state:string,claim=true){
 const row={id,activity_id:activity,brand:'muvens',platform:'instagram',publication_mode:'manual',scheduled_at:null,state,caption:'Teste',media_path:'muvens/'+activity+'/arte.jpg',container_id:'456'};
 const updates:Record<string,unknown>[]=[];
 const chain=(data:unknown)=>{const q={select:vi.fn(),eq:vi.fn(),ilike:vi.fn(),maybeSingle:vi.fn(async()=>({data,error:null}))};q.select.mockReturnValue(q);q.eq.mockReturnValue(q);q.ilike.mockReturnValue(q);return q;};
 const db={from:vi.fn((table:string)=>({...chain(table==='marketing_activities'?{id:activity}:row),update:vi.fn((v:Record<string,unknown>)=>{updates.push(v);return chain({id});})})),rpc:vi.fn(async()=>({data:claim?[row]:[],error:null})),storage:{from:vi.fn(()=>({createSignedUrl:vi.fn(async()=>({data:{signedUrl:'https://storage.test'},error:null}))}))}};
 return {db:db as unknown as SupabaseClient,updates};
}
afterEach(()=>{vi.unstubAllEnvs();vi.resetAllMocks();});
describe('Publication queue runner',()=>{
 it('never calls database or Meta when disabled',async()=>{vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','');const {db}=database('prepared');expect((await advancePublication(db,id,'manual')).state).toBe('disabled');expect(db.from).not.toHaveBeenCalled();});
 it('does not publish if the exclusive claim is lost',async()=>{vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.mocked(readContainerStatus).mockResolvedValue({ok:true,value:'FINISHED'});const {db}=database('container_ready',false);expect((await advancePublication(db,id,'manual')).state).toBe('busy');expect(publishImageContainer).not.toHaveBeenCalled();});
 it('records container before publication',async()=>{vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.mocked(createImageContainer).mockResolvedValue({ok:true,value:'456'});const {db,updates}=database('prepared');expect((await advancePublication(db,id,'manual')).state).toBe('container_ready');expect(updates[0]).toMatchObject({state:'container_ready',container_id:'456'});expect(publishImageContainer).not.toHaveBeenCalled();});
 it('records ambiguous publication without retrying',async()=>{vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.mocked(readContainerStatus).mockResolvedValue({ok:true,value:'FINISHED'});vi.mocked(publishImageContainer).mockResolvedValue({ok:false,reason:'uncertain',detail:'Timeout'});const {db,updates}=database('container_ready');expect((await advancePublication(db,id,'manual')).state).toBe('uncertain');expect(updates[0]).toMatchObject({state:'uncertain',last_error:'Timeout'});expect(publishImageContainer).toHaveBeenCalledTimes(1);});
});
