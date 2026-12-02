import {beforeEach,describe,expect,it,vi} from 'vitest';

const mocks=vi.hoisted(()=>({
  requireModule:vi.fn(),
  revalidatePath:vi.fn()
}));
vi.mock('@/lib/session',()=>({requireModule:mocks.requireModule}));
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidatePath}));

import {listEditorialComments,postEditorialComment} from './editorial-comment-actions';

const activityId='6ff4206c-2e8d-43a3-aac0-d1aa62e81faf';
const viewer='05924a22-1987-4712-9395-3f1a6d731a6f';
const other='8f21f731-382f-48e6-9c94-d4a9cd41a5c2';

function makeQuery(){
  const q={select:vi.fn(),eq:vi.fn(),order:vi.fn(),limit:vi.fn(),in:vi.fn(),maybeSingle:vi.fn(),insert:vi.fn()};
  q.select.mockReturnValue(q);
  q.eq.mockReturnValue(q);
  q.order.mockReturnValue(q);
  return q;
}
function setup({role='admin',activityExists=true}: {role?:string;activityExists?:boolean}={}){
  const activity=makeQuery(),comments=makeQuery(),profiles=makeQuery();
  activity.maybeSingle.mockResolvedValue({data:activityExists?{id:activityId}:null,error:null});
  comments.limit.mockResolvedValue({data:[
    {id:'new',author_id:viewer,body:'Nova mensagem',created_at:'2026-12-02T15:10:00Z'},
    {id:'old',author_id:other,body:'Mensagem anterior',created_at:'2026-12-02T14:00:00Z'}
  ],error:null});
  comments.insert.mockResolvedValue({error:null});
  profiles.in.mockResolvedValue({data:[
    {id:viewer,full_name:'Pessoa A'},
    {id:other,full_name:'Pessoa B'}
  ],error:null});
  const from=vi.fn((table:string)=>{
    if(table==='marketing_activities')return activity;
    if(table==='editorial_comments')return comments;
    if(table==='profiles')return profiles;
    throw Error('Unexpected table: '+table);
  });
  mocks.requireModule.mockResolvedValue({profile:{role,id:viewer,active:true},supabase:{from}});
  return {activity,comments,profiles,from};
}

beforeEach(()=>vi.clearAllMocks());

describe('editorial comments',()=>{
  it('loads the 150 newest messages and presents them oldest first',async()=>{
    const {comments,profiles}=setup();
    const result=await listEditorialComments(activityId);
    expect(result.ok).toBe(true);
    expect(comments.order).toHaveBeenCalledWith('created_at',{ascending:false});
    expect(comments.limit).toHaveBeenCalledWith(150);
    expect(result.comments?.map(x=>x.id)).toEqual(['old','new']);
    expect(result.comments?.map(x=>x.author_name)).toEqual(['Pessoa B','Pessoa A']);
    expect(result.viewer_id).toBe(viewer);
    expect(profiles.in).toHaveBeenCalledWith('id',[other,viewer]);
  });

  it('blocks non-admin readers and invalid content identifiers',async()=>{
    const {from}=setup({role:'designer'});
    expect((await listEditorialComments(activityId)).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
    setup();
    expect((await listEditorialComments('invalid')).ok).toBe(false);
  });

  it('does not read comments for activities outside the MUVENS plan',async()=>{
    const {comments}=setup({activityExists:false});
    const result=await listEditorialComments(activityId);
    expect(result.ok).toBe(false);
    expect(comments.limit).not.toHaveBeenCalled();
  });

  it('writes trimmed internal comments after checking plan and authorization',async()=>{
    const {activity,comments}=setup();
    const result=await postEditorialComment(activityId,'  Enviar a nova arte  ');
    expect(result.ok).toBe(true);
    expect(activity.eq).toHaveBeenCalledWith('plan_id','faa64499-52e2-44fd-9688-83a06a34b23a');
    expect(comments.insert).toHaveBeenCalledWith({
      activity_id:activityId,author_id:viewer,body:'Enviar a nova arte'
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/marketing');
  });

  it('rejects empty or oversized messages without touching the comments table',async()=>{
    const {comments}=setup();
    expect((await postEditorialComment(activityId,' '.repeat(10))).ok).toBe(false);
    expect((await postEditorialComment(activityId,'x'.repeat(4001))).ok).toBe(false);
    expect(comments.insert).not.toHaveBeenCalled();
  });
});
