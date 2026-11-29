import { createAdminClient } from '@/lib/supabase/admin';
import { requireModule } from '@/lib/session';
import { EDITORIAL_PLAN_IDS } from '@/lib/editorial';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';
import { MediaUpload } from './MediaUpload';

export async function EditorialMedia({ id }: { id: string }) {
  const { supabase, profile } = await requireModule('marketing');
  if (profile.role !== 'admin') return null;
  const { data, error } = await supabase.from('marketing_activities').select('id').eq('id', id).eq('plan_id', EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').maybeSingle();
  if (error || !data) return null;
  const folder = 'muvens/' + data.id;
  const admin = createAdminClient().storage.from(EDITORIAL_MEDIA_BUCKET);
  const result = await admin.list(folder,{limit:100,sortBy:{column:'created_at',order:'desc'}});
  if (result.error) return <p className="mt-4 text-xs text-muted">Armazenamento privado de mídias ainda indisponível.</p>;
  const files = await Promise.all((result.data ?? []).filter(f=>f.id && f.name).map(async f=>{
    const signed = await admin.createSignedUrl(folder+'/'+f.name,600);
    return { name:f.name.replace(/^[0-9a-f-]{36}-/i,''),url:signed.data?.signedUrl, key:f.name };
  }));
  return <section className="mt-5 rounded-xl border border-line p-4">
    <h3 className="text-sm font-semibold">Artes e vídeos</h3>
    {files.length ? <ul className="mt-3 space-y-2">{files.map(f=><li key={f.key} className="break-all text-sm">{f.url?<a href={f.url} target="_blank" rel="noopener noreferrer" className="underline">{f.name}</a>:f.name}</li>)}</ul>:<p className="mt-2 text-xs text-muted">Nenhuma mídia anexada.</p>}
    <MediaUpload id={id}/>
    <p className="mt-2 text-xs text-muted">Arquivos privados. Links temporários para revisão. Não publicados no Instagram.</p>
  </section>;
}
