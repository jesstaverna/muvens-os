import type {SupabaseClient} from '@supabase/supabase-js';
type Patch=Record<string,unknown>;
/** Share the existing internal RLS-protected qualification row. Use a compare-and-swap
 * to prevent concurrent commercial and industrial forms from losing each other's fields. */
export async function patchQualification(db:SupabaseClient,id:string,userId:string|null,patch:Patch,merge:(previous:Patch)=>Patch){
 const {data:old,error}=await db.from('prospect_qualifications').select('updated_at,score_evidence').eq('prospect_id',id).maybeSingle();
 if(error)return false;
 const raw=old?.score_evidence;
 const previous=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Patch:{};
 const score_evidence=merge(previous);
 const values={...patch,score_evidence,updated_by:userId,updated_at:new Date().toISOString()};
 if(old){const result=await db.from('prospect_qualifications').update(values).eq('prospect_id',id).eq('updated_at',old.updated_at).select('prospect_id').maybeSingle();return !result.error&&!!result.data;}
 const result=await db.from('prospect_qualifications').insert({prospect_id:id,...values}).select('prospect_id').single();
 return !result.error&&!!result.data;
}
