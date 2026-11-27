import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import './ie-comparison.css';

const F = n => new Intl.NumberFormat('pt-BR').format(Math.round(n || 0));
const F1 = n => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n || 0);
const S = t => { if (!t) return 0; const [h, m, s] = String(t).split(':').map(Number); return h * 3600 + m * 60 + s; };
const T = n => { n = Math.round(n || 0); return `${String(Math.floor(n / 3600)).padStart(2, '0')}:${String(Math.floor(n % 3600 / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
// Média ponderada pelo volume de WhatsApp (TPR e TMC são medidos só no WhatsApp)
export const wAvg = (rows, key) => { const r = rows.filter(x => x[key] && x.whatsapp > 0); const w = r.reduce((a, b) => a + b.whatsapp, 0); return w ? r.reduce((a, b) => a + S(b[key]) * b.whatsapp, 0) / w : null; };
// Eixo de tempo com marcações redondas (1, 2, 5, 10, 15... minutos)
export const timeTicks = max => { const steps = [60, 120, 300, 600, 900, 1200, 1800, 3600, 7200]; const step = steps.find(s => max / s <= 5) || 7200; const t = []; for (let v = 0; v <= max + step * .001; v += step) t.push(v); if (t[t.length - 1] < max) t.push(t[t.length - 1] + step); return t; };
export const fmtMin = v => v >= 3600 ? `${Math.floor(v / 3600)}h${String(Math.round(v % 3600 / 60)).padStart(2, '0')}` : `${Math.round(v / 60)} min`;

const COLORS = ['#e11d48', '#f97316', '#2563eb', '#16a34a', '#7c3aed', '#0891b2', '#ca8a04', '#db2777', '#475569', '#65a30d', '#9333ea', '#0f766e'];
const METRICS = [
  { id: 'total', label: 'Atendimentos', get: r => r.total },
  { id: 'whatsapp', label: 'WhatsApp', get: r => r.whatsapp },
  { id: 'email', label: 'E-mail', get: r => r.email },
  { id: 'rate', label: 'Por mil ativos', get: r => r.active ? r.total / r.active * 1000 : null, dec: true },
  { id: 'tpr', label: 'TPR', get: r => r.tpr ? S(r.tpr) : null, time: true },
  { id: 'tmc', label: 'TMC', get: r => r.tmc ? S(r.tmc) : null, time: true },
];

export default function IeComparison({ ies, names, ieList, periodMonths, chartMonths, prevMonth, palette }) {
  const [sort, setSort] = useState({ key: 'total', dir: -1 });
  const [metric, setMetric] = useState('total');

  const rows = useMemo(() => {
    const inPeriod = ies.filter(x => periodMonths.includes(x.month) && ieList.includes(x.institution));
    const grand = inPeriod.reduce((a, b) => a + b.total, 0);
    const lastM = Math.max(...periodMonths);
    return ieList.map(ie => {
      const r = inPeriod.filter(x => x.institution === ie);
      const total = r.reduce((a, b) => a + b.total, 0);
      const act = r.filter(x => x.active);
      const prev = prevMonth ? ies.find(x => x.month === prevMonth && x.institution === ie) : null;
      return {
        ie, total,
        whatsapp: r.reduce((a, b) => a + b.whatsapp, 0),
        email: r.reduce((a, b) => a + b.email, 0),
        share: grand ? total / grand : 0,
        delta: prev && prev.total ? (total - prev.total) / prev.total : null,
        tpr: wAvg(r, 'tpr'), tmc: wAvg(r, 'tmc'),
        active: r.find(x => x.month === lastM)?.active ?? act[act.length - 1]?.active ?? null,
        rate: act.length ? act.reduce((a, b) => a + b.total, 0) / act.reduce((a, b) => a + b.active, 0) * 1000 : null,
      };
    });
  }, [ies, ieList, periodMonths, prevMonth]);

  const sorted = [...rows].sort((a, b) => { const x = a[sort.key], y = b[sort.key]; if (x == null) return 1; if (y == null) return -1; return typeof x === 'string' ? x.localeCompare(y, 'pt-BR') * sort.dir : (x - y) * sort.dir; });
  const tot = rows.reduce((a, b) => ({ total: a.total + b.total, whatsapp: a.whatsapp + b.whatsapp, email: a.email + b.email }), { total: 0, whatsapp: 0, email: 0 });
  const allRows = ies.filter(x => periodMonths.includes(x.month) && ieList.includes(x.institution));
  const allAct = allRows.filter(x => x.active);
  const col = (key, label, title) => <th onClick={() => setSort(s => ({ key, dir: s.key === key ? -s.dir : (key === 'ie' ? 1 : -1) }))} className={sort.key === key ? 'sorted' : ''} title={title}>{label}{sort.key === key ? (sort.dir < 0 ? ' ▼' : ' ▲') : ''}</th>;

  const m = METRICS.find(x => x.id === metric);
  const chartData = chartMonths.map(mm => { const row = { m: names[mm].slice(0, 3) }; ieList.forEach(ie => { const rec = ies.find(x => x.month === mm && x.institution === ie); const v = rec ? m.get(rec) : null; row[ie] = v == null ? null : v; }); return row; });
  const maxV = Math.max(0, ...chartData.flatMap(r => ieList.map(ie => r[ie] || 0)));
  const fmt = v => v == null ? '—' : m.time ? T(v) : m.dec ? F1(v) : F(v);

  return <>
    <section className="ieTablePanel">
      <div className="ieTableHead">
        <div><h3>Comparativo por IE</h3><p>Clique no título de uma coluna para ordenar. TPR e TMC são do WhatsApp, ponderados pelo volume. "Por mil ativos" mostra quantos atendimentos a IE gera, por mês, para cada mil alunos ativos.</p></div>
      </div>
      <div className="ieTableScroll"><table className="ieTable">
        <thead><tr>
          {col('ie', 'IE')}{col('total', 'Atendimentos')}{col('share', '% do total')}{col('whatsapp', 'WhatsApp')}{col('email', 'E-mail')}
          {prevMonth && col('delta', `vs ${names[prevMonth].slice(0, 3)}`, `Variação de atendimentos em relação a ${names[prevMonth]}`)}
          {col('tpr', 'TPR')}{col('tmc', 'TMC')}{col('active', 'Base ativa')}{col('rate', 'Por mil ativos', 'Atendimentos por mês para cada mil alunos ativos')}
        </tr></thead>
        <tbody>{sorted.map(r => <tr key={r.ie}>
          <td className="ieName">{r.ie}</td>
          <td>{F(r.total)}</td>
          <td><div className="shareCell"><i style={{ width: `${Math.max(r.share * 100, r.total ? 1 : 0)}%` }} /><span>{F1(r.share * 100)}%</span></div></td>
          <td>{F(r.whatsapp)}</td><td>{F(r.email)}</td>
          {prevMonth && <td className={r.delta == null ? '' : r.delta >= 0 ? 'up' : 'down'}>{r.delta == null ? '—' : `${r.delta >= 0 ? '▲' : '▼'} ${F1(Math.abs(r.delta * 100))}%`}</td>}
          <td>{r.tpr == null ? '—' : T(r.tpr)}</td><td>{r.tmc == null ? '—' : T(r.tmc)}</td>
          <td>{r.active == null ? '—' : F(r.active)}</td><td>{r.rate == null ? '—' : F1(r.rate)}</td>
        </tr>)}</tbody>
        <tfoot><tr>
          <td className="ieName">Total</td><td>{F(tot.total)}</td><td>100%</td><td>{F(tot.whatsapp)}</td><td>{F(tot.email)}</td>
          {prevMonth && <td />}
          <td>{wAvg(allRows, 'tpr') == null ? '—' : T(wAvg(allRows, 'tpr'))}</td><td>{wAvg(allRows, 'tmc') == null ? '—' : T(wAvg(allRows, 'tmc'))}</td>
          <td>{F(rows.reduce((a, b) => a + (b.active || 0), 0))}</td>
          <td>{allAct.length ? F1(allAct.reduce((a, b) => a + b.total, 0) / allAct.reduce((a, b) => a + b.active, 0) * 1000) : '—'}</td>
        </tr></tfoot>
      </table></div>
    </section>
    <section>
      <div className="ieChartHead">
        <div><h3>Evolução por IE</h3><p>Escolha o indicador. "Por mil ativos" deixa IEs de tamanhos diferentes comparáveis.</p></div>
        <div className="ieMetricTabs">{METRICS.map(x => <button key={x.id} className={metric === x.id ? 'on' : ''} onClick={() => setMetric(x.id)}>{x.label}</button>)}</div>
      </div>
      <div style={{ height: 380 }}><ResponsiveContainer><LineChart data={chartData} margin={{ top: 20, right: 30, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" />
        <YAxis tickFormatter={m.time ? fmtMin : F} ticks={m.time ? timeTicks(maxV) : undefined} domain={m.time ? [0, 'dataMax'] : [0, 'auto']} />
        <Tooltip formatter={(v, n) => [fmt(v), n]} itemSorter={x => -(x.value || 0)} /><Legend />
        {ieList.map((ie, i) => <Line key={ie} dataKey={ie} name={ie} stroke={COLORS[i % COLORS.length]} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />)}
      </LineChart></ResponsiveContainer></div>
    </section>
  </>;
}
