/** Link direto entre o quadro editorial e a preparação correspondente. */
export function editorialScheduleHref(activityId:string):string{
  const params=new URLSearchParams({brand:'muvens',tab:'schedule',selected:activityId});
  return '/marketing?'+params.toString()+'#publication-'+encodeURIComponent(activityId);
}
