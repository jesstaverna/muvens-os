export type TimerState={elapsed:number;startedAt:number|null;registeringUntil:number};
const LIMIT=86400000;
export function normalizeTimer(value:unknown,now:number):TimerState{
 const item=(value??{}) as Partial<TimerState>;
 return {elapsed:typeof item.elapsed==='number'&&Number.isFinite(item.elapsed)?Math.max(0,Math.min(LIMIT,item.elapsed)):0,
 startedAt:typeof item.startedAt==='number'&&Number.isFinite(item.startedAt)&&item.startedAt>0&&item.startedAt<=now?item.startedAt:null,
 registeringUntil:typeof item.registeringUntil==='number'&&Number.isFinite(item.registeringUntil)&&item.registeringUntil>now?Math.min(item.registeringUntil,now+120000):0};
}
export function elapsedAt(t:TimerState,now:number){return Math.min(LIMIT,Math.max(0,t.elapsed+(t.startedAt===null?0:Math.max(0,now-t.startedAt))));}
export function readable(ms:number){const s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).join(':');}
