export type AnalyticsDays=7|14|28;
export function analyticsDays(value:unknown):AnalyticsDays{return value==='7'?7:value==='14'?14:28;}
export function analyticsWindow(days:AnalyticsDays,offset=0,now=new Date()){
 const end=new Date(now);end.setUTCHours(0,0,0,0);end.setUTCDate(end.getUTCDate()-offset*days);
 const start=new Date(end);start.setUTCDate(start.getUTCDate()-days);
 return {start,end,since:start.toISOString().slice(0,10),until:new Date(end.getTime()-86400000).toISOString().slice(0,10)};
}
export function changePercent(current:number|undefined,previous:number|undefined){
 if(current===undefined||previous===undefined||previous<=0)return undefined;
 return (current-previous)/previous*100;
}
export function rankedPosts<T extends {likes?:number;comments?:number}>(posts:T[]){
 return posts.filter(p=>p.likes!==undefined&&p.comments!==undefined).slice().sort((a,b)=>(b.likes!+b.comments!)-(a.likes!+a.comments!));
}
