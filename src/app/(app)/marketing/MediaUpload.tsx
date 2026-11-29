'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { Upload } from 'lucide-react';
import { requestEditorialUpload } from './media-actions';
import { EDITORIAL_MEDIA_BUCKET, MEDIA_TYPES, validEditorialMedia } from '@/lib/editorial-media';

export function MediaUpload({ id }: { id: string }) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const router = useRouter();
  async function upload(file: File | undefined) {
    if (!file || busy) return;
    if (!validEditorialMedia(file.name,file.type,file.size)) { setMessage('Use JPG, PNG, WebP, MP4 ou MOV de até 50 MB.'); return; }
    setBusy(true); setMessage('');
    try {
      const signed = await requestEditorialUpload(id,file.name,file.type,file.size);
      if ('error' in signed) { setMessage(signed.error ?? 'Upload indisponível.'); return; }
      const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{ auth:{persistSession:false,autoRefreshToken:false} });
      const { error } = await client.storage.from(EDITORIAL_MEDIA_BUCKET).uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});
      if (error) { setMessage('Não foi possível enviar o arquivo. Verifique o tamanho e tente novamente.'); return; }
      setMessage('Arquivo enviado.'); router.refresh();
    } catch { setMessage('Falha no envio. Tente novamente.'); }
    finally { setBusy(false); }
  }
  return <div className="mt-3">
    <label className="btn btn-sm cursor-pointer"><Upload className="h-4 w-4"/>{busy?'Enviando…':'Anexar arte ou vídeo'}<input className="sr-only" type="file" disabled={busy} accept={MEDIA_TYPES.join(',')} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void upload(file);}}/></label>
    <p className="mt-2 text-xs text-muted">JPG, PNG, WebP, MP4 ou MOV · até 50 MB por arquivo</p>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
  </div>;
}
