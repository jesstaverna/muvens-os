export function calendarMonth(value:string):boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && Number(value.slice(0,4))>=1900 && Number(value.slice(0,4))<=2100;
}
export function shiftCalendarMonth(month:string,offset:number) {
  const [year,m]=month.split('-').map(Number);
  return new Date(Date.UTC(year,m-1+offset,1)).toISOString().slice(0,7);
}
export function calendarDays(month:string):Array<string|null> {
  const [year,m]=month.split('-').map(Number);
  const first=new Date(Date.UTC(year,m-1,1));
  const offset=(first.getUTCDay()+6)%7;
  const n=new Date(Date.UTC(year,m,0)).getUTCDate();
  const cells:Array<string|null>=Array(offset).fill(null);
  for(let day=1;day<=n;day++) cells.push(month+'-'+String(day).padStart(2,'0'));
  while(cells.length%7) cells.push(null);
  return cells;
}
export function brasiliaMonth(now=new Date()) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit'}).formatToParts(now);
  return parts.find(p=>p.type==='year')?.value+'-'+parts.find(p=>p.type==='month')?.value;
}
