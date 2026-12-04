'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
export function SyncButton() {
  const router = useRouter(), [pending, start] = useTransition(), [msg, setMsg] = useState<string | null>(null);
  return <span className="inline-flex flex-col items-end gap-1">
    <button type="button" className="btn btn-sm" disabled={pending} onClick={() => start(async () => {
      setMsg(null);
      try { const r = await fetch('/api/google-ads/sync', { method: 'POST' }); const b = await r.json().catch(() => ({})); setMsg(r.ok ? 'Sincronizado.' : b.error ?? 'Falha na sincronização.'); } catch { setMsg('Falha de rede.'); }
      router.refresh();
    })}><RefreshCw className={'h-3.5 w-3.5 ' + (pending ? 'animate-spin' : '')} aria-hidden /> {pending ? 'Sincronizando…' : 'Sincronizar agora'}</button>
    {msg && <span role="status" className="text-xs text-muted">{msg}</span>}
  </span>;
}
