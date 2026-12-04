'use client';
import {useEffect,useState} from 'react';
import styles from './diagnostic-motion.module.css';

const format=(value:number,decimals:number)=>value.toLocaleString('pt-BR',{minimumFractionDigits:decimals,maximumFractionDigits:decimals});

/** SSR sempre apresenta o dado final; animação é puramente visual e não anuncia valores intermediários. */
export function MetricNumber({value,decimals=0,suffix=''}:{value:number;decimals?:number;suffix?:string}){
 const [shown,setShown]=useState(value);
 useEffect(()=>{
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0;
  const run=()=>{
   cancelAnimationFrame(frame);
   if(motion.matches||!Number.isFinite(value)||value<=0){setShown(value);return;}
   const start=performance.now();
   const tick=(now:number)=>{
    const t=Math.min(1,(now-start)/800);
    setShown(value*(1-Math.pow(1-t,3)));
    if(t<1)frame=requestAnimationFrame(tick);else setShown(value);
   };
   frame=requestAnimationFrame(tick);
  };
  run();motion.addEventListener('change',run);
  return()=>{cancelAnimationFrame(frame);motion.removeEventListener('change',run);};
 },[value]);
 return <><span className="sr-only">{format(value,decimals)}{suffix}</span><span aria-hidden="true">{format(shown,decimals)}{suffix}</span></>;
}

/** A aba acompanha a leitura sem alterar o hash automaticamente ao rolar. */
export function DiagnosticNav({items}:{items:string[][]}){
 const [active,setActive]=useState(items[0]?.[0]??'');
 useEffect(()=>{
  let frame=0;
  const update=()=>{
   let current=items[0]?.[0]??'';
   for(const [id] of items){const el=document.getElementById(id);if(el&&el.getBoundingClientRect().top<=115)current=id;}
   setActive(current);
  };
  const onScroll=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll);window.addEventListener('hashchange',onScroll);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',onScroll);window.removeEventListener('hashchange',onScroll);};
 },[items]);
 return <nav aria-label="Seções do diagnóstico" className="sticky top-0 z-20 border-b border-neutral-200 bg-white"><div className="mx-auto flex max-w-6xl gap-5 overflow-x-auto whitespace-nowrap px-5 text-sm font-medium sm:px-8">{items.map(([id,label])=><a key={id} href={'#'+id} aria-current={active===id?'location':undefined} className={styles.navLink} onClick={e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  setActive(id);
  const el=document.getElementById(id);if(!el)return;
  e.preventDefault();window.history.pushState(null,'','#'+id);el.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
 }}>{label}</a>)}</div></nav>;
}
