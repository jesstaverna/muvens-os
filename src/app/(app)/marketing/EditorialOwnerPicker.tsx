'use client';

import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {UserRound,UsersRound} from 'lucide-react';
import {assignEditorialOwner} from './editorial-owner-actions';

export type EditorialStaffMember={id:string;name:string};

export function editorialOwnerName(id:string|null|undefined,people:EditorialStaffMember[]){
  if(!id)return 'Sem responsável';
  return people.find(person=>person.id===id)?.name??'Integrante indisponível';
}

export function EditorialOwnerPicker({
  activityId,ownerId,people,canEdit,available=true,
}:{
  activityId:string;
  ownerId:string|null;
  people:EditorialStaffMember[];
  canEdit:boolean;
  available?:boolean;
}){
  const router=useRouter();
  const [current,setCurrent]=useState(ownerId??'');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [isError,setIsError]=useState(false);

  useEffect(()=>{
    setCurrent(ownerId??'');
    setMessage('');
    setIsError(false);
  },[activityId,ownerId]);

  const name=editorialOwnerName(current||null,people);
  const missing=!!current&&!people.some(person=>person.id===current);

  async function change(next:string){
    if(busy||next===current)return;
    const previous=current;
    setCurrent(next);
    setBusy(true);
    setMessage('');
    setIsError(false);
    try{
      const result=await assignEditorialOwner(activityId,previous||null,next||null);
      if(!result.ok){
        setCurrent(previous);
        setIsError(true);
      }else router.refresh();
      setMessage(result.message);
    }catch{
      setCurrent(previous);
      setIsError(true);
      setMessage('Não foi possível salvar a atribuição. Tente novamente.');
    }finally{setBusy(false);}
  }

  return <section aria-label="Responsável editorial" className="border-t border-line pt-4">
    <div className="flex items-center gap-2 text-[11px] font-semibold text-muted">
      <UsersRound className="h-4 w-4" aria-hidden/> Responsável editorial
    </div>
    <div className="mt-2 flex min-w-0 items-center gap-2">
      <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-lime/25 bg-lime/15 text-[11px] font-bold text-fg">
        {current&&name!=='Integrante indisponível'?name.slice(0,1).toLocaleUpperCase('pt-BR'):<UserRound className="h-4 w-4" />}
      </span>
      <p className="min-w-0 truncate text-[13px] font-medium" title={name}>{name}</p>
    </div>
    {canEdit&&available&&<label className="mt-3 block text-[11px] text-muted">
      Atribuir a uma pessoa
      <select aria-label="Atribuir responsável editorial" className="input mt-1 !w-full !py-2 !text-xs"
        value={current} disabled={busy||people.length===0}
        onChange={event=>void change(event.target.value)}>
        <option value="">Sem responsável</option>
        {missing&&<option value={current} disabled>Integrante indisponível</option>}
        {people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
      </select>
    </label>}
    {canEdit&&available&&people.length===0&&<p className="mt-2 text-[11px] text-muted">Nenhum integrante ativo disponível. Cadastre a equipe para atribuir este conteúdo.</p>}
    {canEdit&&!available&&<p role="status" className="mt-2 text-[11px] text-muted">A atribuição estará disponível após a atualização do banco editorial.</p>}
    <p className="mt-2 text-[11px] leading-5 text-muted">A lista acompanha os integrantes ativos do Muvens OS. O responsável editorial não altera a pessoa atribuída à tarefa de produção.</p>
    {busy&&<p role="status" className="mt-2 text-[11px] text-muted">Salvando responsável...</p>}
    {message&&<p role={isError?'alert':'status'} className={'mt-2 text-[11px] '+(isError?'text-warn':'text-muted')}>{message}</p>}
  </section>;
}
