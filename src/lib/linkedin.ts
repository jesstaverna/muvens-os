export const STAGES = {
  novo: 'Novo', conexao_enviada: 'Conexão enviada', conectado: 'Conectado',
  respondeu: 'Respondeu', oportunidade: 'Oportunidade', descartado: 'Descartado',
} as const;
export const KINDS = {visit:'Visita',connect:'Convite',message:'Mensagem',followup:'Follow-up'} as const;
export type Stage = keyof typeof STAGES;
export type Kind = keyof typeof KINDS;
export type LiLead = {id:string; full_name:string; role:string|null; company:string|null; linkedin_url:string; email:string|null; stage:Stage};
export type LiStep = {id:string;cadence_id:string;position:number;kind:Kind;delay_days:number;template:string|null};
export type LiCadence = {id:string;name:string;description:string|null;active:boolean};
export type LiSettings = {id:number;daily_invites_limit:number;daily_messages_limit:number;window_start_hour:number;window_end_hour:number;weekdays_only:boolean;min_delay_seconds:number;max_delay_seconds:number;require_approval:boolean;sending_enabled:boolean};
export function renderTemplate(template:string, name:string, company:string|null) {
  return template.replaceAll('{{primeiro_nome}}',name.trim().split(/\s+/)[0]||'').replaceAll('{{empresa}}',company||'');
}
export function normalizeLinkedIn(raw:string) {
  const u=new URL(raw.trim().match(/^https?:\/\//i)?raw.trim():'https://'+raw.trim());
  if (!['https:','http:'].includes(u.protocol)||!/(^|\.)linkedin\.com$/i.test(u.hostname)||u.username||u.password||u.port||!/^\/in\/[^/]+\/?$/.test(u.pathname)) throw new Error('URL de perfil LinkedIn inválida');
  return 'https://www.linkedin.com'+u.pathname.replace(/\/$/,'').toLowerCase();
}
export function parseCSV(text:string) {
  text=text.replace(/^\uFEFF/,'');
  const header=text.split(/\r?\n/)[0];
  const delimiter=header.includes(';')?';':',';
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(!quoted&&c===delimiter){row.push(field.trim());field='';}
    else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field.trim());if(row.some(Boolean))rows.push(row);row=[];field='';}
    else field+=c;
  }
  if(quoted)throw new Error('CSV com aspas não fechadas.');
  row.push(field.trim());if(row.some(Boolean))rows.push(row);
  const columns=rows.shift()?.map(x=>x.toLowerCase())??[];
  for(const k of ['nome','cargo','empresa','linkedin_url','email'])if(!columns.includes(k))throw new Error('Coluna obrigatória ausente: '+k);
  if(rows.length>5000)throw new Error('Importe até 5.000 linhas por arquivo.');
  const leads=new Map<string,{full_name:string;role:string|null;company:string|null;linkedin_url:string;email:string|null}>();
  let invalid=0,duplicates=0;
  for(const r of rows){const get=(key:string)=>r[columns.indexOf(key)]||'';try{
      if(!get('nome'))throw new Error('Nome vazio');
      const linkedin_url=normalizeLinkedIn(get('linkedin_url'));
      if(leads.has(linkedin_url)){duplicates++;continue;}
      leads.set(linkedin_url,{full_name:get('nome'),role:get('cargo')||null,company:get('empresa')||null,linkedin_url,email:get('email')||null});
    }catch{invalid++;}}
  return {rows:[...leads.values()],invalid,duplicates};
}
export function brasilDay(now=new Date()){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const start=new Date(day+'T00:00:00-03:00');
  return {start:start.toISOString(),end:new Date(start.getTime()+86400000).toISOString()};
}
