// Pessoas de decisão citadas em páginas PÚBLICAS do site. Só registra o que aparece no texto; nunca deduz.
export interface Person { role: 'comercial' | 'compras' | 'direcao'; title: string; name?: string }

const ROLES: { role: Person['role']; re: RegExp }[] = [
  { role: 'compras', re: /gerente\s+de\s+compras|diretor(?:a)?\s+de\s+(?:compras|suprimentos)|coordenador(?:a)?\s+de\s+compras|comprador(?:a)?|analista\s+de\s+compras|supply\s+chain|suprimentos/i },
  { role: 'comercial', re: /diretor(?:a)?\s+comercial|diretor(?:a)?\s+de\s+vendas|gerente\s+comercial|head\s+(?:of\s+)?(?:sales|comercial)|cro\b/i },
  { role: 'direcao', re: /diretor(?:a)?[\s-]+(?:geral|executivo|presidente)|\bceo\b|fundador(?:a)?|co-?fundador(?:a)?|s[óo]cio(?:-| )(?:diretor|fundador|propriet[áa]rio)|propriet[áa]rio(?:a)?|presidente|\bdono\b/i },
];
const NAME = /([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+(?:d[aeo]s?|e)\s+|\s+)[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+)?)/;

/** Exige nome e cargo próximos, com separador explícito, no mesmo bloco textual.
 * Não trata menções isoladas de cargos ou palavras de serviços como decisores. */
export function extractPeople(html: string): Person[] {
 const text=html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ').replace(/<\/?(?:p|div|section|article|li|h[1-6]|br|td|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ');
 const out:Person[]=[];const seen=new Set<string>();
 const bad=/\b(?:rua|alameda|avenida|presumido|lucro|simples|nacional|contabilidade|serviços|contato|empresa|tributário|fiscal|compras|comercial)\b/i;
 for(const block of text.split(/\n+/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean)){
  for(const {role,re} of ROLES){
   const rolePattern='(?:'+re.source+')';
   // Cargo case-insensitive; o nome mantém capitalização para evitar extrair texto livre.
   const match=new RegExp(rolePattern,'i').exec(block);
   if(!match)continue;
   const title=match[0];const before=block.slice(0,match.index).trim();const after=block.slice(match.index+title.length).trim();
   const name=before.match(new RegExp('^'+NAME.source+'\\s*[,–—|:-]\\s*$'))?.[1]??after.match(new RegExp('^\\s*[,–—|:-]\\s*'+NAME.source+'$'))?.[1];
   if(!name||bad.test(name))continue;
   const key=role+name.toLowerCase();if(seen.has(key))continue;seen.add(key);out.push({role,title,name});
  }
  if(out.length>=8)break;
 }
 return out.slice(0,8);
}
