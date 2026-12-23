import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from 'recharts';

const F = n => new Intl.NumberFormat('pt-BR').format(Math.round(n || 0));
const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const CORES = ['#f97316', '#2563eb', '#16a34a', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#64748b'];
const br = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
// dia sem atendimento por folga, férias, atestado etc. não entra na linha (fica um vão)
const trabalhou = r => r && !(r.status && !r.total);

// Evolução dos atendimentos (WhatsApp + e-mail) dos agentes escolhidos no filtro
export default function AgentTrend({ data, agents, months = [] }) {
  const ultimo = useMemo(() => data.reduce((m, r) => (r.date > m ? r.date : m), ''), [data]);
  const fimDoMes = d => new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate() === +d.slice(8, 10);
  const rows = useMemo(() => data.filter(r => agents.includes(r.name) && (!months.length || months.includes(r.month))), [data, agents, months]);
  const nMonths = new Set(rows.map(r => r.date.slice(0, 7))).size;
  const [view, setView] = useState(null);
  const modo = view || (nMonths > 2 ? 'mes' : 'dia');
  if (!rows.length) return null;

  const nomes = agents.filter(a => rows.some(r => r.name === a));
  const solo = nomes.length === 1 ? nomes[0] : null;
  const idx = new Map(rows.map(r => [`${r.name}|${r.date}`, r]));
  let serie;
  if (modo === 'dia') {
    serie = [...new Set(rows.map(r => r.date))].sort().map(d => {
      const p = { x: br(d), date: d };
      nomes.forEach(n => { const r = idx.get(`${n}|${d}`); p[n] = trabalhou(r) ? r.total : null; if (r && !trabalhou(r)) p[`${n}_st`] = r.status; });
      return p;
    });
  } else {
    serie = [...new Set(rows.map(r => r.date.slice(0, 7)))].sort().map(m => {
      const p = { x: `${MES[+m.slice(5) - 1]}/${m.slice(2, 4)}${m === ultimo.slice(0, 7) && !fimDoMes(ultimo) ? '*' : ''}` };
      nomes.forEach(n => { const rs = rows.filter(r => r.name === n && r.date.startsWith(m)); p[n] = rs.length ? rs.reduce((s, r) => s + r.total, 0) : null; });
      return p;
    });
  }

  // mesma regra do % de meta do mapa de calor: só os dias com atendimento
  const dias = solo ? rows.filter(r => r.name === solo && r.total > 0) : [];
  const meta = solo ? Math.round(dias.reduce((s, r) => s + (r.meta || 0), 0) / (dias.length || 1)) : null;
  const total = dias.reduce((s, r) => s + r.total, 0);
  const naMeta = dias.filter(r => r.meta && r.total >= r.meta).length;
  const melhor = dias.reduce((m, r) => (!m || r.total > m.total ? r : m), null);

  const Dica = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return <div className="trendTip"><b>{modo === 'dia' ? label : label.replace('*', ' (em andamento)').replace('/', ' de 20')}</b>
      {nomes.map((n, i) => <div key={n}><i style={{ background: CORES[i % CORES.length] }} />{n}: <strong>{p[n] == null ? (p[`${n}_st`] || 'sem registro') : F(p[n])}</strong></div>)}
      {solo && modo === 'dia' && p[solo] != null && meta ? <small>Meta diária: {F(meta)}</small> : null}</div>;
  };

  return <section className="trendPanel">
    <div className="heatTitle">
      <div><span>EVOLUÇÃO DOS ATENDIMENTOS</span><h3>{solo || `${nomes.length} agentes`}</h3>
        <small>WhatsApp + e-mail, {modo === 'dia' ? 'por dia. Folgas, férias e ausências ficam como vão na linha' : `total de cada mês${serie.some(p => p.x.endsWith('*')) ? '. * mês em andamento' : ''}`}.</small></div>
      <div className="heatToggle"><small>Ver por</small>
        <button className={modo === 'dia' ? 'on' : ''} onClick={() => setView('dia')}>Dia</button>
        <button className={modo === 'mes' ? 'on' : ''} onClick={() => setView('mes')}>Mês</button></div>
    </div>
    {solo && <div className="trendStats">
      <div><small>Atendimentos no período</small><b>{F(total)}</b></div>
      <div><small>Média por dia com atendimento</small><b>{F(dias.length ? total / dias.length : 0)}</b>{meta ? <em>meta {F(meta)}</em> : null}</div>
      <div><small>Dias na meta</small><b>{naMeta} <span>de {dias.length}</span></b></div>
      <div><small>Melhor dia</small><b>{melhor ? F(melhor.total) : '–'}</b>{melhor ? <em>{br(melhor.date)}</em> : null}</div>
    </div>}
    <div style={{ height: 320, padding: '8px 16px 12px 0' }}>
      <ResponsiveContainer><LineChart data={serie} margin={{ top: 18, right: 24, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="x" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={14} />
        <YAxis tick={{ fontSize: 11 }} allowDecimals={false} tickFormatter={F} />
        <Tooltip content={<Dica />} />
        {nomes.length > 1 && <Legend />}
        {solo && modo === 'dia' && meta ? <ReferenceLine y={meta} stroke="#16a34a" strokeDasharray="6 4" label={{ value: `Meta ${F(meta)}`, position: 'insideTopRight', fill: '#16a34a', fontSize: 11, fontWeight: 700 }} /> : null}
        {nomes.map((n, i) => <Line key={n} type={modo === 'dia' ? 'linear' : 'monotone'} dataKey={n} name={n} stroke={CORES[i % CORES.length]} strokeWidth={2.5}
          dot={serie.length <= 45 ? { r: 3 } : false} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />)}
      </LineChart></ResponsiveContainer>
    </div>
  </section>;
}
