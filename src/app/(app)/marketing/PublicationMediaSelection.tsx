'use client';
import { useState } from 'react';
import { Field } from '@/components/ui';
import type { PublicationKind } from '@/lib/instagram/publication-formats';
export function PublicationMediaSelection({kind,files}:{kind:PublicationKind;files:{name:string}[]}){
 const [count,setCount]=useState(2);
 return <div className="space-y-2">{kind==='carousel'&&<Field label="Quantidade de cards"><select className="input" value={count} onChange={e=>setCount(Number(e.target.value))}>{Array.from({length:Math.max(0,Math.min(files.length,10)-1)},(_,i)=>i+2).map(n=><option key={n} value={n}>{n}</option>)}</select></Field>}{Array.from({length:kind==='carousel'?count:1},(_,i)=><Field key={i} label={kind==='carousel'?'Card '+(i+1):kind==='reel'?'Vídeo MP4':'Imagem JPG'}><select name="media" required className="input"><option value="">Selecione o arquivo</option>{files.map(f=><option key={f.name} value={f.name}>{f.name.replace(/^[0-9a-f-]{36}-/i,'')}</option>)}</select></Field>)}{kind==='carousel'&&<p className="text-xs text-muted">A ordem dos cards será preservada. Não repita a mesma imagem.</p>}</div>;
}
