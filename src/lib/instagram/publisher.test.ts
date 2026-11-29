import { describe,it,expect,vi,afterEach } from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('./connection',()=>({checkInstagramBrand:vi.fn(async()=>({status:'connected',host:'graph.facebook.com',profile:{id:'123'}}))}));
import { createImageContainer,publishImageContainer } from './publisher';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks();});
describe('Instagram publisher adapter',()=>{
 it('fails closed without explicit enabling',async()=>{
  vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','');
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  expect(await publishImageContainer('muvens','123')).toMatchObject({ok:false,reason:'disabled'});
  expect(fetcher).not.toHaveBeenCalled();
 });
 it('only accepts signed editorial storage URLs',async()=>{
  vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://project.supabase.co');
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  expect(await createImageContainer('muvens','https://example.com/photo.jpg','caption')).toMatchObject({ok:false,reason:'invalid'});
  expect(fetcher).not.toHaveBeenCalled();
 });
 it('uses selected account token, sends no token in the URL and creates only a container',async()=>{
  vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://project.supabase.co');vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN','test-token');
  const fetcher=vi.fn(async(url:string,init:RequestInit)=>{
   expect(url).toBe('https://graph.facebook.com/v27.0/123/media');
   expect((init.headers as Record<string,string>).Authorization).toBe('Bearer test-token');
   expect((init.body as URLSearchParams).get('caption')).toBe('caption');
   return new Response(JSON.stringify({id:'456'}),{status:200});
  });vi.stubEnv('INSTAGRAM_GRAPH_VERSION','v27.0');vi.stubGlobal('fetch',fetcher);
  expect(await createImageContainer('muvens','https://project.supabase.co/storage/v1/object/sign/editorial-media/muvens/image.jpg?token=signed','caption')).toEqual({ok:true,value:'456'});
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it('never retries an uncertain publish request',async()=>{
  vi.stubEnv('INSTAGRAM_PUBLISH_ENABLED','true');vi.stubEnv('INSTAGRAM_MUVENS_ACCESS_TOKEN','test-token');
  const fetcher=vi.fn(async()=>{throw new Error('timeout')});vi.stubGlobal('fetch',fetcher);
  expect(await publishImageContainer('muvens','456')).toMatchObject({ok:false,reason:'uncertain'});
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
});
