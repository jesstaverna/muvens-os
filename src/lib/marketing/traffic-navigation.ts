/** Old links keep their selected account, period, and campaign. Never redirect outside the app. */
export function legacyTrafficHref(sp:{tab?:string;brand?:string;days?:string;[key:string]:unknown}):string|null{
 if(sp.tab!=='ads'&&sp.tab!=='google-ads')return null;
 const google=sp.tab==='google-ads';
 const q=new URLSearchParams({brand:sp.brand==='guria'?'guria':'muvens',platform:google?'google':'meta'});
 const keys=google?['gperiod','gsince','guntil','gaccount','gstatus','campaign','ctab','gview']:['period','since','until','status','campaign'];
 for(const key of keys)if(typeof sp[key]==='string'&&sp[key])q.set(key,sp[key] as string);
 if(!google&&!q.has('period')&&['7','14','28'].includes(sp.days??''))q.set('period',sp.days!);
 return '/trafego?'+q.toString();
}
