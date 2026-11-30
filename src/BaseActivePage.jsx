import React, { useMemo, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, Cell } from 'recharts';
import { activeBase } from './data';
import MultiSelectFilter from './MultiSelectFilter';
import './base-active.css';

const SERIES = [
  { key: 'PUCRS Online', label: 'PUCRS', color: '#f97316' }, { key: 'FAAP Online', label: 'FAAP', color: '#2563eb' },
  { key: 'FIA Online', label: 'FIA', color: '#7c3aed' }, { key: 'FSL Digital', label: 'FSL', color: '#db2777' },
  { key: 'UNESC Digital', label: 'UNESC', color: '#0d9488' }, { key: 'PUCSP Digital', label: 'PUC-SP', color: '#0891b2' },
  { key: 'Santa Casa Online', label: 'Santa Casa', color: '#ca8a04' }, { key: 'IMPACTA Digital', label: 'IMPACTA', color: '#65a30d' },
  { key: 'UNINASSAU', label: 'UNINASSAU', color: '#64748b' },
];
const F = n => Number(Math.round(n || 0)).toLocaleString('pt-BR');
const P = (n, d = 1) => `${n >= 0 ? '+' : ''}${Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const Spark = ({ vals, color }) => { const v = vals.filter(x => x != null); if (v.length < 2) return null; const min = Math.min(...v), max = Math.max(...v), w = 90, h = 26; const pts = vals.map((x, i) => x == null ? null : `${(i / (vals.length - 1)) * w},${h - 2 - (max === min ? h / 2 : (x - min) / (max - min) * (h - 4))}`).filter(Boolean).join(' '); return <svg width={w} height={h}><polyline points={pts} fill="none" stroke={color} strokeWidth="2" /></svg>; };

export default function BaseActivePage() {
  const rowsAll = [...activeBase].sort((a, b) => a.order - b.order);
  const [from, setFrom] = useState(0), [to, setTo] = useState(rowsAll.length - 1);
  const rows = rowsAll.slice(from, to + 1);
  const available = SERIES.filter(s => rowsAll.some(r => r[s.key] != null));
  const [sel, setSel] = useState([]), [mode, setMode] = useState('volume');
  const series = sel.length ? available.filter(s => sel.includes(s.label)) : available;
  const last = rows[rows.length - 1], prev = rowsAll[to - 1] || null, first = rows[0];   /* "último mês" compara com o mês anterior ao fim do período, mesmo fora do filtro */
  const sum = (r, list = series) => list.reduce((s, x) => s + (r[x.key] || 0), 0);
  const firstIdx = s => rows.findIndex(r => r[s.key] != null);
  const existing = series.filter(s => firstIdx(s) === 0), newcomers = series.filter(s => firstIdx(s) > 0);

  const total = sum(last), totalPrev = prev ? sum(prev) : null;
  const organic = sum(first, existing) ? (sum(last, existing) / sum(first, existing) - 1) * 100 : 0;
  const withNew = sum(first) ? (total / sum(first) - 1) * 100 : 0;
  const monthly = rows.slice(1).map((r, i) => sum(r, existing) / sum(rows[i], existing) - 1);
  const avgMonthly = monthly.length ? monthly.reduce((s, x) => s + x, 0) / monthly.length * 100 : 0;

  const table = series.filter(s => last[s.key] != null).map(s => {
    const fi = firstIdx(s), start = rows[fi]?.[s.key], now = last[s.key], before = prev?.[s.key];
    return { ...s, now, share: total ? now / total * 100 : 0, gain: now - start, growth: start ? (now / start - 1) * 100 : null, startP: rows[fi]?.period, isNew: fi > 0, lastGain: before != null ? now - before : null, lastPct: before ? (now / before - 1) * 100 : null, vals: rows.map(r => r[s.key] ?? null) };
  }).sort((a, b) => b.now - a.now);

  const growthBars = [...table].filter(t => t.growth != null && !t.isNew).sort((a, b) => b.growth - a.growth);
  const adds = rows.slice(1).map((r, i) => { const o = { p: r.period, total: 0, pad: 1e-3 }; series.forEach(s => { const a = r[s.key], b = rows[i][s.key]; const v = a == null || b == null ? 0 : a - b;   /* mês de entrada de uma IE nova não conta como novos alunos */ o[s.label] = v; o.total += v; }); return o; });
  const share = rows.map(r => { const t = sum(r); const o = { p: r.period }; series.forEach(s => { o[s.label] = t ? +((r[s.key] || 0) / t * 100).toFixed(1) : 0; }); return o; });
  const lines = rows.map(r => { const o = { p: r.period }; series.forEach(s => { const v = r[s.key], st = rows[firstIdx(s)]?.[s.key]; o[s.label] = v == null ? null : mode === 'volume' ? v : +((v / st - 1) * 100).toFixed(1); }); return o; });
  const pucrs = table.find(t => t.label === 'PUCRS'), pFirst = first['PUCRS Online'] / sum(first) * 100;

  return <div className="baPage">
    <div className="baNote">Observação: a base de ativos de Graduação e a base GPO não estão incluídas nos dados apresentados. Série disponível de {rowsAll[0].period} a {rowsAll[rowsAll.length - 1].period}.</div>
    <div className="baFilters">
      <label className="baSel">De<select value={from} onChange={e => { const v = Number(e.target.value); setFrom(v); if (v > to) setTo(v); }}>{rowsAll.map((r, i) => <option key={r.period} value={i}>{r.period}</option>)}</select></label>
      <label className="baSel">Até<select value={to} onChange={e => { const v = Number(e.target.value); setTo(v); if (v < from) setFrom(v); }}>{rowsAll.map((r, i) => <option key={r.period} value={i}>{r.period}</option>)}</select></label>
      {(from > 0 || to < rowsAll.length - 1) && <button className="baReset" onClick={() => { setFrom(0); setTo(rowsAll.length - 1); }}>Período completo</button>}
      <MultiSelectFilter label="IE" options={available.map(s => s.label)} value={sel} onChange={setSel} allLabel="Todas" />
    </div>

    <div className="baCards">
      <div><small>Base atual</small><b>{F(total)}</b><span>alunos ativos em {last.period}</span></div>
      <div className="ok"><small>Crescimento no período</small><b>{rows.length > 1 ? P(organic) : '—'}</b><span>{rows.length < 2 ? 'escolha mais de um mês no período' : ''}{rows.length > 1 && <>{existing.length} IEs presentes desde {first.period}</>}{newcomers.length ? ` · com ${newcomers.map(n => n.label).join(', ')}: ${P(withNew)}` : ''}</span></div>
      <div className="blue"><small>Novos alunos no último mês</small><b>{prev ? (total - totalPrev >= 0 ? '+' : '') + F(total - totalPrev) : '—'}</b><span>{prev ? `${P(totalPrev ? (total / totalPrev - 1) * 100 : 0)} de ${prev.period} para ${last.period}` : 'sem mês anterior'}</span></div>
      <div className="mute"><small>Crescimento médio por mês</small><b>{rows.length > 1 ? P(avgMonthly) : '—'}</b><span>{rows.length > 1 ? `média mensal das IEs presentes desde ${first.period}` : 'escolha mais de um mês no período'}</span></div>
    </div>

    <section className="baPanel">
      <h3>Base por IE</h3><p>Base atual, participação e crescimento de cada IE. "Ganho no período" conta a partir do primeiro mês com dado da IE.</p>
      <div className="baScroll"><table className="baTable">
        <thead><tr><th>IE</th><th>Base em {last.period}</th><th>% da base</th><th>Ganho no período</th><th>Crescimento</th><th>Último mês</th><th>Tendência</th></tr></thead>
        <tbody>{table.map(t => <tr key={t.key}><td className="name"><i style={{ background: t.color }} />{t.label}{t.isNew && <span className="new">nova desde {t.startP}</span>}</td>
          <td className="strong">{F(t.now)}</td>
          <td><div className="baShare"><em style={{ width: `${Math.max(t.share, 1)}%`, background: t.color }} /><span>{t.share.toFixed(1).replace('.', ',')}%</span></div></td>
          <td>+{F(t.gain)}</td><td className={t.growth >= 50 ? 'hot' : ''}>{t.growth == null ? '—' : P(t.growth, 0)}</td>
          <td>{t.lastGain == null ? '—' : <>{(t.lastGain >= 0 ? '+' : '') + F(t.lastGain)} <small>({P(t.lastPct)})</small></>}</td>
          <td><Spark vals={t.vals} color={t.color} /></td></tr>)}</tbody>
        <tfoot><tr><td className="name">Total</td><td>{F(total)}</td><td>100%</td><td>+{F(total - sum(first))}</td><td>{P(withNew, 0)}</td><td>{prev ? (total - totalPrev >= 0 ? '+' : '') + F(total - totalPrev) : '—'}</td><td /></tr></tfoot>
      </table></div>
    </section>

    <div className="baGrid">
      <section className="baPanel">
        <h3>Crescimento no período</h3><p>Quanto a base de cada IE cresceu de {first.period} a {last.period}.{newcomers.length ? ` ${newcomers.map(n => n.label).join(', ')} ${newcomers.length > 1 ? 'ficam' : 'fica'} de fora por ter entrado depois (veja na tabela).` : ''}</p>
        <div style={{ height: Math.max(240, growthBars.length * 38) }}><ResponsiveContainer><BarChart data={growthBars} layout="vertical" margin={{ left: 10, right: 60 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide /><YAxis type="category" dataKey="label" width={90} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v, n, p) => [`${P(v, 0)} (${F(p.payload.gain)} alunos a mais)`, 'Crescimento']} />
          <Bar dataKey="growth" radius={[0, 6, 6, 0]} isAnimationActive={false}>{growthBars.map(t => <Cell key={t.key} fill={t.color} />)}<LabelList dataKey="growth" position="right" formatter={v => P(v, 0)} style={{ fontSize: 12, fontWeight: 700, fill: '#334155' }} /></Bar>
        </BarChart></ResponsiveContainer></div>
      </section>
      <section className="baPanel">
        <h3>De onde vêm os novos alunos</h3><p>Alunos adicionados à base em cada mês, por IE. O total do mês aparece no topo.{newcomers.length ? ` A base inicial de ${newcomers.map(n => `${n.label} (${F(rows[firstIdx(n)][n.key])} em ${rows[firstIdx(n)].period})`).join(', ')} não conta como novos alunos.` : ''}</p>
        <div style={{ height: Math.max(240, growthBars.length * 38) }}><ResponsiveContainer><BarChart data={adds} margin={{ top: 22, right: 10, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="p" tick={{ fontSize: 11 }} /><YAxis tickFormatter={F} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v, n) => n === 'pad' ? [null, null] : [F(v), n]} itemSorter={x => -(x.value || 0)} />
          {series.map(s => <Bar key={s.key} dataKey={s.label} stackId="a" fill={s.color} isAnimationActive={false} />)}
          <Bar dataKey="pad" stackId="a" fill="transparent" legendType="none" isAnimationActive={false}><LabelList dataKey="total" position="top" formatter={F} style={{ fontSize: 10, fontWeight: 700, fill: '#0f172a' }} /></Bar>
        </BarChart></ResponsiveContainer></div>
      </section>
    </div>

    <section className="baPanel">
      <div className="baHead"><div><h3>Evolução da base por IE</h3><p>{mode === 'volume' ? 'Alunos ativos por mês.' : 'Crescimento acumulado (%) desde o primeiro mês com dado de cada IE. Permite comparar IEs de tamanhos diferentes.'}</p></div>
        <div className="baTabs"><button className={mode === 'volume' ? 'on' : ''} onClick={() => setMode('volume')}>Volume</button><button className={mode === 'pct' ? 'on' : ''} onClick={() => setMode('pct')}>Crescimento (%)</button></div></div>
      <div style={{ height: 380 }}><ResponsiveContainer><LineChart data={lines} margin={{ top: 20, right: 30, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="p" /><YAxis tickFormatter={v => mode === 'volume' ? F(v) : `${v}%`} />
        <Tooltip formatter={(v, n) => [mode === 'volume' ? F(v) : P(v), n]} itemSorter={x => -(x.value || 0)} /><Legend />
        {series.map(s => <Line key={s.key} dataKey={s.label} stroke={s.color} strokeWidth={s.label === 'PUCRS' ? 3 : 2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />)}
      </LineChart></ResponsiveContainer></div>
    </section>

    {series.length > 1 && <section className="baPanel">
      <h3>Composição da base</h3><p>Participação de cada IE no total de alunos ativos, mês a mês.{pucrs && series.some(s => s.label === 'PUCRS') ? ` A PUCRS passou de ${pFirst.toFixed(0)}% para ${pucrs.share.toFixed(0)}% da base.` : ''}</p>
      <div style={{ height: 320 }}><ResponsiveContainer><BarChart data={share} margin={{ top: 10, right: 10, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="p" /><YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} allowDataOverflow tickFormatter={v => `${v}%`} />
        <Tooltip formatter={(v, n) => [`${String(v).replace('.', ',')}%`, n]} itemSorter={x => -(x.value || 0)} /><Legend />
        {series.map(s => <Bar key={s.key} dataKey={s.label} stackId="c" fill={s.color} isAnimationActive={false} />)}
      </BarChart></ResponsiveContainer></div>
    </section>}
  </div>;
}
