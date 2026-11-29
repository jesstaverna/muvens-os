'use client';
import { useState } from 'react';
import { Clapperboard, Copy, Heart, Image as ImageIcon, MessageCircle, ExternalLink } from 'lucide-react';
import type { RecentPost } from '@/lib/instagram/connection';

function Preview({post}:{post:RecentPost}) {
  const [failed,setFailed] = useState(false);
  const Icon = post.type === 'VIDEO' ? Clapperboard : post.type === 'CAROUSEL_ALBUM' ? Copy : ImageIcon;
  return <div className="relative aspect-[4/5] overflow-hidden bg-subtle">
    {post.thumbnail && !failed ? <img src={post.thumbnail} alt={post.caption?.slice(0,100) || 'Publicação do Instagram'} className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/> : <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center text-muted"><Icon className="h-8 w-8" strokeWidth={1.3}/><span className="text-xs">Prévia indisponível</span></div>}
    <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[10px] font-medium text-white"><Icon className="h-3.5 w-3.5"/>{post.productType === 'REELS' ? 'Reels' : post.type === 'VIDEO' ? 'Vídeo' : post.type === 'CAROUSEL_ALBUM' ? 'Carrossel' : 'Post'}</span>
  </div>;
}
export function VisualFeed({posts}:{posts:RecentPost[]}) {
  const [filter,setFilter]=useState('all');
  const filtered=posts.filter(p=>filter==='all'||p.type===filter);
  return <section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{[['all','Todos'],['IMAGE','Estáticos'],['CAROUSEL_ALBUM','Carrosséis'],['VIDEO','Vídeos / Reels']].map(([value,label])=><button type="button" key={value} onClick={()=>setFilter(value)} aria-pressed={filter===value} className={'rounded-lg border px-3 py-1.5 text-xs font-medium '+(filter===value?'border-transparent bg-lime text-black':'border-line text-muted')}>{label}</button>)}</div><span className="text-xs text-muted">{filtered.length} publicações recentes</span></div>
    {filtered.length ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">{filtered.map(post=><article key={post.id} className="overflow-hidden rounded-xl border border-line bg-surface"><Preview post={post}/><div className="space-y-2 p-3">
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted"><span className="flex items-center gap-1"><Heart className="h-4 w-4"/>{post.likes?.toLocaleString('pt-BR')??'—'}</span><span className="flex items-center gap-1"><MessageCircle className="h-4 w-4"/>{post.comments?.toLocaleString('pt-BR')??'—'}</span><span className="ml-auto">{new Date(post.timestamp).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</span></div>
      <details><summary className="cursor-pointer text-xs font-medium">Ver legenda</summary><p className="mt-2 whitespace-pre-wrap break-words text-xs text-muted">{post.caption||'Sem legenda'}</p></details>
      {post.url&&<a href={post.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-medium"><ExternalLink className="h-3.5 w-3.5"/>Ver no Instagram</a>}
    </div></article>)}</div>:<p className="card text-sm text-muted">Nenhuma publicação neste filtro.</p>}
  </section>;
}
