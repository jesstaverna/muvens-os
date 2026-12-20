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

export type FollowerMovement = { follows?: number; unfollows?: number; net?: number };

/** Only count explicit buckets returned by Instagram. Missing is not zero. */
export function parseFollowerMovement(payload: unknown): FollowerMovement {
 const object = (v: unknown): Record<string,unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string,unknown> : {};
 const root=object(payload);
 if(root.error||!Array.isArray(root.data))return {};
 const metrics=root.data.map(object).filter(m=>m.name==='follows_and_unfollows');
 if(metrics.length!==1)return {};
 const total=object(metrics[0].total_value);
 if(!Array.isArray(total.breakdowns))return {};
 const groups=total.breakdowns.map(object).filter(b=>Array.isArray(b.dimension_keys)&&b.dimension_keys.length===1&&b.dimension_keys[0]==='follow_type');
 if(groups.length!==1||!Array.isArray(groups[0].results))return {};
 const rows=groups[0].results.map(object);
 const bucket=(label:string)=>{
   const matches=rows.filter(r=>Array.isArray(r.dimension_values)&&r.dimension_values.length===1&&r.dimension_values[0]===label);
   const value=matches.length===1?matches[0].value:undefined;
   return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:undefined;
 };
 const follows=bucket('FOLLOWER'),unfollows=bucket('NON_FOLLOWER');
 // Unknown or malformed categories prevent claiming a complete net movement.
 const complete=rows.every(r=>Array.isArray(r.dimension_values)&&r.dimension_values.length===1&&
   (r.dimension_values[0]==='FOLLOWER'||r.dimension_values[0]==='NON_FOLLOWER'||(r.dimension_values[0]==='UNKNOWN'&&r.value===0)));
 return {follows,unfollows,net:complete&&follows!==undefined&&unfollows!==undefined?follows-unfollows:undefined};
}
