'use client';
import {useState} from 'react';
import {Link2,ExternalLink,Phone,Mail,MessageSquare,Globe,Target,Check} from 'lucide-react';
import {reportSharePath} from '@/lib/prospecting/short-report';
import {fmt} from '@/lib/prospecting/phone';
import {highScore} from '@/lib/prospecting/high-score';
export function ProspectQuickActions({token,phone,email,website,score,service,whatsapp=[],contactsAnchor}:{token?:string|null;phone?:string|null;email?:string|null;website?:string|null;score?:number|null;service?:string|null;whatsapp?:string[];contactsAnchor?:string}){
 const [copied,setCopied]=useState(false);const path=token?reportSharePath(token):null;
 const copy=async()=>{if(!path)return;const url=(process.env.NEXT_PUBLIC_APP_URL||window.location.origin).replace(/\/$/,'')+path;try{await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),1800);}catch{window.prompt('Copie o link:',url);}};
 const tone=score==null?'text-muted':highScore(score)?'text-emerald-400':score>=30?'text-amber-400':'text-red-400';
 let safeSite:string|null=null;try{const u=new URL(website??'');if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)safeSite=u.href;}catch{}
 return <section className="card !p-4 space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><p className={'text-xl font-semibold '+tone}>{score??'—'}/100 <span className="text-xs font-normal">{score==null?'Pendente':highScore(score)?'Alta prioridade':score>=30?'Média prioridade':'Baixa prioridade'}</span></p><p className="rounded-lg bg-subtle px-2 py-1 text-xs font-medium">{service??'Serviço a avaliar'}</p></div><div id={contactsAnchor} className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">{phone&&<a className="hover:underline" href={'tel:'+phone.replace(/[^+\d]/g,'')}><Phone className="inline h-3.5 w-3.5 mr-1"/>{fmt(phone.replace(/\D/g,''))}</a>}{email&&<a className="break-all hover:underline" href={'mailto:'+email}><Mail className="inline h-3.5 w-3.5 mr-1"/>{email}</a>}{safeSite&&<a href={safeSite} target="_blank" rel="noreferrer" className="hover:underline"><Globe className="inline h-3.5 w-3.5 mr-1"/>Site</a>}</div>{path&&<div className="flex flex-wrap gap-2"><button type="button" className="btn btn-primary btn-sm" onClick={copy}>{copied?<Check className="h-4 w-4"/>:<Link2 className="h-4 w-4"/>}{copied?'Link copiado':'Copiar link curto'}</button><a className="btn btn-sm" href={path+'?p=1'} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4"/>Ver diagnóstico</a></div>}</section>
}
