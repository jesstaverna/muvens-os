export const PILOT_NICHES=['Escritórios de contabilidade','Clínicas odontológicas','Clínicas de estética','Empresas de engenharia'] as const;
export const PILOT_CITIES=['Curitiba, PR','Londrina, PR','Maringá, PR','Cascavel, PR','Ponta Grossa, PR'] as const;
export function pilotDay(now:Date){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function pilotTarget(day:string){
 const n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
 const index=((n%20)+20)%20;
 return {niche:PILOT_NICHES[index%PILOT_NICHES.length],city:PILOT_CITIES[index%PILOT_CITIES.length]};
}
export function validPilotLimit(v:unknown){return typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=20;}
export function validPilotScore(v:unknown){return typeof v==='number'&&Number.isInteger(v)&&v>=61&&v<=100;}
