import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import './ie-comparison.css';

const F = n => new Intl.NumberFormat('pt-BR').format(Math.round(n || 0));
const F1 = n => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n || 0);
const COLORS = ['#e11d48', '#f97316', '#2563eb', '#16a34a', '#7c3aed', '#0891b2', '#ca8a04', '#db2777', '#475569', '#65a30d', '#9333ea', '#0f766e'];
const METRICS = [
  { id: 'complaints', label: 'Reclamações formais', get: r => r.ra + r.procon + r.ouv },
  { id: 'ra', label: 'Reclame Aqui', get: r => r.ra },
  { id: 'procon', label: 'Procon', get: r => r.procon },
  { id: 'ouv', label: 'Ouvidoria', get: r => r.ouv },
  { id: 'chatbot', label: 'Chatbot', get: r => r.chatbot },
];

// Comparativo por IE de Canais Especiais: tabela ordenável + gráfico único com seletor de segmento
export default function SpecialIeComparison({ rows: data, raw, names, ieList, periodMonths, chartMonths, prevMonth, partialMonth }) {
  const [sort, setSort] = useState({ key: 'complaints', dir: -1 });
  const [metric, setMetric] = useState('complaints');

  const rows = useMemo(() => {
    const inPeriod = data.filter(x => periodMonths.includes(x.month) && ieList.includes(x.institution));
    const grand = inPeriod.reduce((a, b) => a + b.ra + b.procon + b.ouv, 0);
    return ieList.map(ie => {
      const r = inPeriod.filter(x => x.institution === ie);
      const sum = k => r.reduce((a, b) => a + b[k], 0);
      const complaints = sum('ra') + sum('procon') + sum('ouv');
      const prev = prevMonth ? data.find(x => x.month === prevMonth && x.institution === ie) : null;
      const prevC = prev ? prev.ra + prev.procon + prev.ouv : 0;
      return { ie, complaints, share: grand ? complaints / grand : 0, ra: sum('ra'), procon: sum('procon'), ouv: sum('ouv'), chatbot: sum('chatbot'), delta: prevC ? (complaints - prevC) / prevC : null };
    });
  }, [data, ieList, periodMonths, prevMonth]);

  const sorted = [...rows].sort((a, b) => { const x = a[sort.key], y = b[sort.key]; if (x == null) return 1; if (y == null) return -1; return typeof x === 'string' ? x.localeCompare(y, 'pt-BR') * sort.dir : (x - y) * sort.dir; });
  const tot = rows.reduce((a, b) => ({ complaints: a.complaints + b.complaints, ra: a.ra + b.ra, procon: a.procon + b.procon, ouv: a.ouv + b.ouv, chatbot: a.chatbot + b.chatbot }), { complaints: 0, ra: 0, procon: 0, ouv: 0, chatbot: 0 });
  const col = (key, label, title) => <th onClick={() => setSort(s => ({ key, dir: s.key === key ? -s.dir : (key === 'ie' ? 1 : -1) }))} className={sort.key === key ? 'sorted' : ''} title={title}>{label}{sort.key === key ? (sort.dir < 0 ? ' ▼' : ' ▲') : ''}</th>;

  const m = METRICS.find(x => x.id === metric);
  const chartData = chartMonths.map(mm => { const row = { m: names[mm].slice(0, 3) + (mm === partialMonth ? '*' : '') }; ieList.forEach(ie => { const rec = raw.find(x => x.month === mm && x.institution === ie); row[ie] = rec ? m.get(rec) : null; }); return row; });

  return <>
    <section className="ieTablePanel">
      <div className="ieTableHead"><div><h3>Comparativo por IE</h3><p>Reclamações formais = Reclame Aqui + Procon + Ouvidoria. O Chatbot aparece à parte e não entra no total. Clique no título de uma coluna para ordenar.</p></div></div>
      <div className="ieTableScroll"><table className="ieTable">
        <thead><tr>
          {col('ie', 'IE')}{col('complaints', 'Reclamações formais')}{col('share', '% do total')}{col('ra', 'Reclame Aqui')}{col('procon', 'Procon')}{col('ouv', 'Ouvidoria')}
          {prevMonth && col('delta', `vs ${names[prevMonth].slice(0, 3)}`, `Variação das reclamações formais em relação a ${names[prevMonth]}`)}
          {col('chatbot', 'Chatbot')}
        </tr></thead>
        <tbody>{sorted.map(r => <tr key={r.ie}>
          <td className="ieName">{r.ie}</td><td>{F(r.complaints)}</td>
          <td><div className="shareCell"><i style={{ width: `${Math.max(r.share * 100, r.complaints ? 1 : 0)}%` }} /><span>{F1(r.share * 100)}%</span></div></td>
          <td>{F(r.ra)}</td><td>{F(r.procon)}</td><td>{F(r.ouv)}</td>
          {prevMonth && <td className={r.delta == null ? '' : r.delta > 0 ? 'bad' : 'good'}>{r.delta == null ? '—' : `${r.delta >= 0 ? '▲' : '▼'} ${F1(Math.abs(r.delta * 100))}%`}</td>}
          <td className="sepCol">{F(r.chatbot)}</td>
        </tr>)}</tbody>
        <tfoot><tr>
          <td className="ieName">Total</td><td>{F(tot.complaints)}</td><td>100%</td><td>{F(tot.ra)}</td><td>{F(tot.procon)}</td><td>{F(tot.ouv)}</td>
          {prevMonth && <td />}<td className="sepCol">{F(tot.chatbot)}</td>
        </tr></tfoot>
      </table></div>
    </section>
    <section>
      <div className="ieChartHead">
        <div><h3>Evolução por IE</h3><p>Escolha o segmento.{partialMonth && chartMonths.includes(partialMonth) ? ` * ${names[partialMonth]} ainda está em andamento.` : ''}</p></div>
        <div className="ieMetricTabs">{METRICS.map(x => <button key={x.id} className={metric === x.id ? 'on' : ''} onClick={() => setMetric(x.id)}>{x.label}</button>)}</div>
      </div>
      <div style={{ height: 380 }}><ResponsiveContainer><LineChart data={chartData} margin={{ top: 20, right: 30, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" /><YAxis tickFormatter={F} allowDecimals={false} />
        <Tooltip formatter={(v, n) => [F(v), n]} itemSorter={x => -(x.value || 0)} /><Legend />
        {ieList.map((ie, i) => <Line key={ie} dataKey={ie} name={ie} stroke={COLORS[i % COLORS.length]} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />)}
      </LineChart></ResponsiveContainer></div>
    </section>
  </>;
}
