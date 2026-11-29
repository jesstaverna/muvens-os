import Link from 'next/link';
import { CalendarDays, Image as ImageIcon, Clapperboard, Copy, Plus, LockKeyhole } from 'lucide-react';
import { requireModule } from '@/lib/session';
import { createAdminClient } from '@/lib/supabase/admin';
import { EDITORIAL_PLAN_IDS, editorialStatus } from '@/lib/editorial';
import { EDITORIAL_MEDIA_BUCKET } from '@/lib/editorial-media';
import type { InstagramBrand } from '@/lib/instagram/connection';

export async function PlannedFeed({brand}:{brand:InstagramBrand}) {
  const {supabase,profile}=await requireModule('marketing');
  if(profile.role!=='admin') return null;
  if(brand!=='muvens') return <section className="card"><h3 className="font-semibold">Nenhum plano vinculado</h3><p className="mt-2 text-sm text-muted">O calendário da Guria do Design ainda não tem um planejamento vinculado ao feed. As mídias da Muvens não são compartilhadas.</p></section>;
  const {data,error}=await supabase.from('marketing_activities').select('id,title,planned_on,format,status,description').eq('plan_id',EDITORIAL_PLAN_IDS.muvens).eq('kind','conteudo').not('planned_on','is',null).in('status',['ideia','planejado','em_producao','em_revisao','aprovado']).order('planned_on',{ascending:true}).order('id').limit(18);
  if(error) return <p className="card text-sm text-muted">Não foi possível consultar o planejamento.</p>;
  if(!data?.length) return <p className="card text-sm text-muted">Nenhum conteúdo em planejamento neste calendário.</p>;
  let bucket: ReturnType<ReturnType<typeof createAdminClient>['storage']['from']> | null=null;
  try {bucket=createAdminClient().storage.from(EDITORIAL_MEDIA_BUCKET);} catch {}
  const items=await Promise.all(data.map(async a=>{
    let preview:string|undefined;
    let count:number|undefined;
    try {
      if(bucket) {
        const folder='muvens/'+a.id;
        const files=await bucket.list(folder,{limit:100,sortBy:{column:'created_at',order:'asc'}});
        if(!files.error) {
          const assets=(files.data??[]).filter(f=>f.id&&f.name);
          count=assets.length;
          // First attached image is a provisional cover; videos stay as placeholders.
          const cover=assets.find(f=>/\.(jpe?g|png|webp)$/i.test(f.name));
          if(cover) {const signed=await bucket.createSignedUrl(folder+'/'+cover.name,600);preview=signed.data?.signedUrl;}
        }
      }
    } catch {}
    return {...a,preview,count};
  }));
  // The first planned post will move down as later posts are published.
  const previewOrder=[...items].reverse();
  return <section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Prévia dos próximos conteúdos</h3><p className="mt-1 text-xs text-muted">Ordem projetada: mais recente no topo, conforme a data prevista. Até 18 conteúdos não publicados.</p></div>
      <Link href="/marketing?brand=muvens&tab=calendar" className="btn btn-sm"><CalendarDays className="h-4 w-4"/>Calendário</Link>
    </div>
    <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3 sm:grid-cols-3">{previewOrder.map(a=>{
      const format=a.format??'Conteúdo';const Icon=/reels|vídeo|video/i.test(format)?Clapperboard:/carrossel/i.test(format)?Copy:ImageIcon;
      return <article key={a.id} className="overflow-hidden rounded-xl border border-line bg-surface">
        <Link href={'/marketing/midias/'+a.id} className="relative block aspect-[4/5] overflow-hidden bg-subtle" title="Abrir mídias do conteúdo">
          {a.preview?<img src={a.preview} alt={a.title} className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer"/>:<div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center text-muted"><Icon className="h-7 w-7" strokeWidth={1.5}/><span className="text-xs">{a.count===0?'Adicionar arte':a.count===undefined?'Mídias indisponíveis':'Sem capa de imagem'}</span>{a.count===0&&<Plus className="h-4 w-4"/>}</div>}
          <span className="absolute right-2 top-2 rounded-md bg-black/75 p-1.5 text-white"><Icon className="h-4 w-4"/></span>
        </Link>
        <div className="space-y-2 p-3"><span className={'badge '+editorialStatus(a.status).tone}>{editorialStatus(a.status).label}</span><p className="line-clamp-2 text-sm font-medium">{a.title}</p><p className="text-xs text-muted">{a.planned_on?.split('-').reverse().join('/')} · {format}</p><Link className="text-xs underline" href={'/marketing/midias/'+a.id}>{a.count===undefined?'Abrir mídias':a.count+' arquivo(s)'}</Link></div>
      </article>;
    })}</div>
    <p className="mt-4 flex items-center gap-2 text-xs text-muted"><LockKeyhole className="h-3.5 w-3.5"/>Prévia privada. A primeira imagem anexada é usada como capa provisória; vídeos sem imagem de capa não têm miniatura. Nenhum conteúdo foi agendado ou publicado.</p>
  </section>;
}
