'use client';
import {useEffect,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {recordTaskActivity} from './actions';
/** Conta abertura real da ficha, nunca prefetch do Next.js. */
export function TaskActivityTracker({taskId}:{taskId:string}){
 const seen=useRef<string|null>(null);
 const router=useRouter();
 useEffect(()=>{
  if(seen.current===taskId)return;
  seen.current=taskId;
  void recordTaskActivity(taskId,'aberta').then(result=>{if(result.ok)router.refresh();}).catch(()=>{});
 },[taskId,router]);
 return null;
}
