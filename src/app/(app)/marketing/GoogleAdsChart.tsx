/** Gráfico de linha em SVG (sem dependências, sem JS no cliente). Pontos nulos interrompem a linha. */
export function GoogleAdsChart({ data, label, format, color = 'rgb(var(--ok))' }: { data: Array<{ date: string; value: number | null }>; label: string; format: (v: number) => string; color?: string }) {
  const w = 640, h = 150, p = { l: 8, r: 8, t: 14, b: 22 };
  const vals = data.map(d => d.value).filter((v): v is number => v !== null);
  if (data.length < 2 || !vals.length) return <div className="grid h-[150px] place-items-center text-sm text-muted">Sem dados diários suficientes para o gráfico.</div>;
  const max = Math.max(...vals, 0) || 1;
  const x = (i: number) => p.l + (w - p.l - p.r) * (i / (data.length - 1));
  const y = (v: number) => p.t + (h - p.t - p.b) * (1 - v / max);
  const segs: string[] = []; let cur = '';
  data.forEach((d, i) => { if (d.value === null) { if (cur) segs.push(cur); cur = ''; } else cur += (cur ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(d.value).toFixed(1); });
  if (cur) segs.push(cur);
  const br = (s: string) => s.slice(8, 10) + '/' + s.slice(5, 7);
  return <figure><svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={label}>
    <line x1={p.l} x2={w - p.r} y1={y(0)} y2={y(0)} stroke="rgb(var(--line))" />
    <text x={p.l} y={p.t - 3} fontSize="10" fill="rgb(var(--muted))">{format(max)}</text>
    {segs.map((d, i) => <path key={i} d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />)}
    {data.length <= 31 && data.map((d, i) => d.value !== null && <circle key={d.date} cx={x(i)} cy={y(d.value)} r="2.5" fill={color}><title>{br(d.date)}: {format(d.value)}</title></circle>)}
    <text x={p.l} y={h - 6} fontSize="10" fill="rgb(var(--muted))">{br(data[0].date)}</text>
    <text x={w - p.r} y={h - 6} fontSize="10" textAnchor="end" fill="rgb(var(--muted))">{br(data[data.length - 1].date)}</text>
  </svg><figcaption className="sr-only">{label}</figcaption></figure>;
}
