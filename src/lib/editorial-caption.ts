/** Recupera somente a seção LEGENDA do briefing existente, sem gerar ou reescrever copy. */
const HEADINGS=new Set([
  'COPY / ROTEIRO','DIREÇÃO','PROMPT GEMINI','COMANDO CLAUDE',
  'LEGENDA','MANYCHAT','CHECKLIST'
]);

export function editorialCaption(description:string|null|undefined):string {
  if(!description)return '';
  let started=false;
  const lines:string[]=[];
  for(const line of description.replace(/\r\n?/g,'\n').split('\n')){
    const heading=line.trim();
    if(!started){
      if(heading==='LEGENDA')started=true;
      continue;
    }
    if(HEADINGS.has(heading))break;
    lines.push(line);
  }
  return lines.join('\n').trim();
}
