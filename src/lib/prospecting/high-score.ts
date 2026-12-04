/** Filtro de exibição (não modifica, descarta ou remove registros da base). */
export const MIN_VISIBLE_PROSPECT_SCORE=60;

/** O limite é estrito: 60 não entra; 60,1 entra quando a nota for decimal. */
export function highScore(score:number|null|undefined):boolean{
  return typeof score==='number'&&Number.isFinite(score)&&score>MIN_VISIBLE_PROSPECT_SCORE;
}
export function highScoreOnly<T extends {score?:number|null}>(rows:readonly T[]):T[]{
  return rows.filter(row=>highScore(row.score));
}
