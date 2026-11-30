import React, { useMemo, useState } from 'react';
import { BarChart, Bar, LineChart, Line, ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, ReferenceLine, ReferenceArea, Cell } from 'recharts';
import { whatsappAgentData, emailAgentIeData } from './agentData';
import { performanceHistory } from './performanceHistory';
import MultiSelectFilter from './MultiSelectFilter';
import './agent-indicators.css';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const F = n => Number(Math.round(n || 0)).toLocaleString('pt-BR');
const F1 = n => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const T = s => { if (s == null) return '—'; s = Math.round(s); return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const MIN = s => s == null ? '—' : s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.round(s % 3600 / 60)).padStart(2, '0')}` : `${F1(s / 60)} min`;
const MINWA = 30;   // mínimo de atendimentos de WhatsApp para comparar tempos
const W = (rows, k) => { const q = rows.filter(x => x[k] != null && x.volume > 0); const v = q.reduce((a, x) => a + x.volume, 0); return v ? q.reduce((a, x) => a + x[k] * x.volume, 0) / v : null; };

// Nome de exibição igual ao da Performance Geral (primeiro nome)
const SPECIAL = { 'bruna huppes': 'Bruna Huppes', 'marina sena': 'Stela', 'maria stela souza sena': 'Stela', 'stela': 'Stela', 'manuela de paulo paiva': 'Manu', 'joao lucas de souza goncalves mazzei': 'João', 'joao': 'João' };
const key = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const NAME = n => SPECIAL[key(n)] || String(n || '').trim().split(/\s+/)[0].replace(/^./, c => c.toUpperCase());
const IE_NAME = { 'SÍRIO': 'FSL', 'SIRIO': 'FSL', 'SANTA CASA': 'Santa Casa', 'IE PARCEIRA': 'IE Parceira', 'UNINASSAU': 'UNINASSAU' };
const IE = s => IE_NAME[String(s).toUpperCase()] || s;

const teamOf = (() => { const m = new Map(performanceHistory.map(x => [`${x.name}|${x.date}`, x.team])); return (name, date, fallback) => m.get(`${name}|${date}`) || fallback || 'Relacionamento'; })();

const WA = whatsappAgentData.map(x => { const agent = NAME(x[3]); return { date: x[0], month: x[1], m: MONTHS.indexOf(x[1]) + 1, ie: IE(x[2]), agent, volume: x[4], tpr: x[5], tmc: x[6], team: teamOf(agent, x[0]) }; });
const EM = emailAgentIeData.map(x => { const agent = NAME(x[3]); return { date: x[0], month: x[1], m: MONTHS.indexOf(x[1]) + 1, ie: IE(x[2]), agent, volume: x[4], team: teamOf(agent, x[0], x[5]) }; });

function stats(wa, em) {
  const vol = wa.reduce((a, x) => a + x.volume, 0), evol = em.reduce((a, x) => a + x.volume, 0);
  const days = new Set([...wa.filter(x => x.volume > 0).map(x => x.date), ...em.filter(x => x.volume > 0).map(x => x.date)]).size;
  return { wa: vol, em: evol, total: vol + evol, days, perDay: days ? (vol + evol) / days : 0, tpr: W(wa, 'tpr'), tmc: W(wa, 'tmc') };
}

export default function AgentIndicatorsPage() {
  const months = [...new Set([...WA, ...EM].map(x => x.month))].sort((a, b) => MONTHS.indexOf(a) - MONTHS.indexOf(b));
  const agentsAll = [...new Set([...WA, ...EM].map(x => x.agent))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const iesAll = [...new Set([...WA, ...EM].map(x => x.ie))].sort();
  const [ms, setMs] = useState([]), [as, setAs] = useState([]), [is, setIs] = useState([]), [teams, setTeams] = useState([]);
  const [sort, setSort] = useState({ k: 'total', d: -1 }), [open, setOpen] = useState(null), [focus, setFocus] = useState(null);

  const pass = (x, skip = '') => (skip.includes('month') || !ms.length || ms.includes(x.month)) && (skip.includes('agent') || !as.length || as.includes(x.agent)) && (!is.length || is.includes(x.ie)) && (!teams.length || teams.includes(x.team));
  const wa = useMemo(() => WA.filter(x => pass(x)), [ms, as, is, teams]);
  const em = useMemo(() => EM.filter(x => pass(x)), [ms, as, is, teams]);
  const team = stats(wa, em);

  // média do time por IE (para comparar cada agente com a fila que ele atende)
  const ieAvg = useMemo(() => { const o = {}; [...new Set(wa.map(x => x.ie))].forEach(ie => { const r = wa.filter(x => x.ie === ie); o[ie] = { tpr: W(r, 'tpr'), tmc: W(r, 'tmc') }; }); return o; }, [wa]);
  const expected = (rows, k) => { const q = rows.filter(x => x.volume > 0 && ieAvg[x.ie]?.[k] != null); const v = q.reduce((a, x) => a + x.volume, 0); return v ? q.reduce((a, x) => a + ieAvg[x.ie][k] * x.volume, 0) / v : null; };

  // mês anterior (só quando um mês está filtrado)
  const prevMonth = ms.length === 1 && MONTHS.indexOf(ms[0]) > 0 ? MONTHS[MONTHS.indexOf(ms[0]) - 1] : null;

  const rows = useMemo(() => [...new Set([...wa, ...em].map(x => x.agent))].map(agent => {
    const w = wa.filter(x => x.agent === agent), e = em.filter(x => x.agent === agent), s = stats(w, e);
    const eTpr = expected(w, 'tpr'), eTmc = expected(w, 'tmc');
    const ieList = [...new Set([...w, ...e].filter(x => x.volume > 0).map(x => x.ie))];
    let delta = null;
    if (prevMonth) { const p = stats(WA.filter(x => x.agent === agent && x.month === prevMonth && pass(x, 'month')), EM.filter(x => x.agent === agent && x.month === prevMonth && pass(x, 'month'))); if (p.total) delta = (s.total - p.total) / p.total; }
    const teamsOf = [...new Set([...w, ...e].map(x => x.team))];
    return { agent, team: teamsOf.length > 1 ? 'Ambas' : teamsOf[0], ...s, ies: ieList, dTpr: s.wa >= MINWA && s.tpr != null && eTpr ? s.tpr / eTpr - 1 : null, dTmc: s.wa >= MINWA && s.tmc != null && eTmc ? s.tmc / eTmc - 1 : null, delta,
      byIe: ieList.map(ie => { const wi = w.filter(x => x.ie === ie), ei = e.filter(x => x.ie === ie), si = stats(wi, ei); return { ie, ...si, avgTpr: ieAvg[ie]?.tpr, avgTmc: ieAvg[ie]?.tmc }; }).sort((a, b) => b.total - a.total) };
  }).filter(r => r.total > 0), [wa, em, ieAvg, prevMonth]);

  const sorted = [...rows].sort((a, b) => { const x = a[sort.k], y = b[sort.k]; if (x == null) return 1; if (y == null) return -1; return typeof x === 'string' ? x.localeCompare(y, 'pt-BR') * sort.d : (x - y) * sort.d; });
  const th = (k, label, title) => <th onClick={() => setSort(s => ({ k, d: s.k === k ? -s.d : (k === 'agent' ? 1 : -1) }))} className={sort.k === k ? 'on' : ''} title={title}>{label}{sort.k === k ? (sort.d < 0 ? ' ▼' : ' ▲') : ''}</th>;
  const dCell = v => v == null ? <td>—</td> : <td className={v <= -0.1 ? 'good' : v >= 0.1 ? 'bad' : ''}>{v > 0 ? '+' : ''}{F1(v * 100)}%</td>;

  // quadrantes: média diária x TMC
  const scatter = rows.filter(r => r.tmc != null && r.days >= 3 && r.wa >= MINWA).map(r => ({ name: r.agent, x: Math.round(r.perDay), y: r.tmc / 60, team: r.team }));
  const avgX = team.perDay && rows.length ? rows.reduce((a, r) => a + r.perDay, 0) / rows.length : 0, avgY = team.tmc ? team.tmc / 60 : 0;
  const maxX = Math.max(10, ...scatter.map(s => s.x)) * 1.08, maxY = Math.max(5, ...scatter.map(s => s.y)) * 1.1;

  // perfil do agente: evolução mensal vs time
  const focusAgent = as.length === 1 ? as[0] : (focus && rows.some(r => r.agent === focus) ? focus : sorted[0]?.agent);
  const profile = useMemo(() => {
    if (!focusAgent) return [];
    const wAll = WA.filter(x => pass(x, 'agent month')), eAll = EM.filter(x => pass(x, 'agent month'));
    return [...new Set(wAll.concat(eAll).map(x => x.m))].sort((a, b) => a - b).map(m => {
      const a = stats(wAll.filter(x => x.m === m && x.agent === focusAgent), eAll.filter(x => x.m === m && x.agent === focusAgent));
      const t = stats(wAll.filter(x => x.m === m), eAll.filter(x => x.m === m));
      return { mm: MONTHS[m - 1], mes: MONTHS[m - 1].slice(0, 3), WhatsApp: a.wa, 'E-mail': a.em, total: a.total, tmcA: a.tmc != null ? a.tmc / 60 : null, tmcT: t.tmc != null ? t.tmc / 60 : null, tprA: a.tpr != null ? a.tpr / 60 : null, tprT: t.tpr != null ? t.tpr / 60 : null };
    });
  }, [focusAgent, ms, is, teams]);

  // total no topo da barra visível mais alta
  const topLabel = k => p => { const r = profile[p.index]; if (!r || !r.total) return null;
    if (k === 'E-mail' && r.WhatsApp > 0) return null; if (k === 'WhatsApp' && !r.WhatsApp) return null;
    const extra = k === 'WhatsApp' && r['E-mail'] ? r['E-mail'] * (p.height / r.WhatsApp) : 0;   // sobe acima da parte de e-mail
    return <text x={p.x + p.width / 2} y={p.y - extra - 6} textAnchor="middle" fontSize={10} fontWeight={700} fill="#0f172a">{F(r.total)}</text>; };
  return <div className="aiPage">
    <div className="aiHead"><span>Indicadores por agente</span><h2>Produtividade e qualidade por agente</h2><p>TPR e TMC são do WhatsApp, ponderados pelo volume. E-mail disponível a partir de junho.</p></div>
    <div className="aiFilters">
      <MultiSelectFilter label="Equipe" options={['Relacionamento', 'Canais Especiais']} value={teams} onChange={setTeams} allLabel="Todas" />
      <MultiSelectFilter label="Mês" options={months} value={ms} onChange={setMs} />
      <MultiSelectFilter label="Agente" options={agentsAll} value={as} onChange={setAs} />
      <MultiSelectFilter label="IE" options={iesAll} value={is} onChange={setIs} />
    </div>

    <div className="aiCards">
      <div><small>Atendimentos</small><b>{F(team.total)}</b><span>{F(team.wa)} WhatsApp · {F(team.em)} e-mail</span></div>
      <div><small>Agentes com atendimento</small><b>{rows.length}</b><span>média de {F(rows.length ? team.total / rows.length : 0)} por agente</span></div>
      <div><small>TPR médio do time</small><b>{T(team.tpr)}</b><span>tempo de primeira resposta</span></div>
      <div><small>TMC médio do time</small><b>{T(team.tmc)}</b><span>tempo médio de conversa</span></div>
    </div>

    <section className="aiPanel">
      <div className="aiPanelHead"><div><h3>Ranking de agentes</h3><p>Clique no título da coluna para ordenar e no nome para ver o detalhe por IE. "vs IE" compara o TPR e o TMC do agente com a média das IEs que ele atende: <b className="good">verde</b> = mais rápido que a fila, <b className="bad">vermelho</b> = mais lento.</p></div></div>
      <div className="aiScroll"><table className="aiTable">
        <thead><tr>{th('agent', 'Agente')}{th('team', 'Equipe')}{th('total', 'Atendimentos')}{th('wa', 'WhatsApp')}{th('em', 'E-mail')}{th('days', 'Dias', 'Dias com atendimento')}{th('perDay', 'Média/dia')}{prevMonth && th('delta', `vs ${prevMonth.slice(0, 3)}`)}{th('tpr', 'TPR')}{th('dTpr', 'TPR vs IE', 'Diferença para a média das IEs que o agente atende')}{th('tmc', 'TMC')}{th('dTmc', 'TMC vs IE', 'Diferença para a média das IEs que o agente atende')}<th>IEs</th></tr></thead>
        <tbody>{sorted.map(r => <React.Fragment key={r.agent}>
          <tr className={open === r.agent ? 'opened' : ''}>
            <td className="name"><button onClick={() => { setOpen(open === r.agent ? null : r.agent); setFocus(r.agent); }}>{open === r.agent ? '▾' : '▸'} {r.agent}</button></td>
            <td className="left"><span className={`teamTag ${r.team === 'Canais Especiais' ? 'can' : r.team === 'Ambas' ? 'both' : 'rel'}`}>{r.team === 'Canais Especiais' ? 'Canais' : r.team === 'Ambas' ? 'Ambas' : 'Relac.'}</span></td>
            <td className="strong">{F(r.total)}</td><td>{F(r.wa)}</td><td>{F(r.em)}</td><td>{r.days}</td><td>{F(r.perDay)}</td>
            {prevMonth && (r.delta == null ? <td>—</td> : <td className={r.delta >= 0 ? 'up' : 'down'}>{r.delta >= 0 ? '▲' : '▼'} {F1(Math.abs(r.delta * 100))}%</td>)}
            <td>{T(r.tpr)}</td>{dCell(r.dTpr)}<td>{T(r.tmc)}</td>{dCell(r.dTmc)}<td className="left small">{r.ies.length}</td>
          </tr>
          {open === r.agent && r.byIe.map(b => <tr key={r.agent + b.ie} className="sub">
            <td className="name sub">↳ {b.ie}</td><td /><td>{F(b.total)}</td><td>{F(b.wa)}</td><td>{F(b.em)}</td><td>{b.days}</td><td>{F(b.perDay)}</td>{prevMonth && <td />}
            <td>{T(b.tpr)}</td><td className="small">média IE {MIN(b.avgTpr)}</td><td>{T(b.tmc)}</td><td className="small">média IE {MIN(b.avgTmc)}</td><td />
          </tr>)}
        </React.Fragment>)}</tbody>
        <tfoot><tr><td className="name">Time</td><td /><td>{F(team.total)}</td><td>{F(team.wa)}</td><td>{F(team.em)}</td><td /><td />{prevMonth && <td />}<td>{T(team.tpr)}</td><td /><td>{T(team.tmc)}</td><td /><td /></tr></tfoot>
      </table></div>
    </section>

    <section className="aiPanel">
      <div className="aiPanelHead"><div><h3>Volume × tempo de conversa</h3><p>Cada ponto é um agente (com pelo menos 3 dias e 30 atendimentos de WhatsApp no período). As linhas tracejadas são as médias do time: à direita, mais atendimentos por dia; embaixo, conversas mais curtas.</p></div></div>
      <div style={{ height: 440 }}><ResponsiveContainer><ScatterChart margin={{ top: 20, right: 40, bottom: 30, left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <ReferenceArea x1={avgX} x2={maxX} y1={0} y2={avgY} fill="#16a34a" fillOpacity={0.05} />
        <ReferenceArea x1={0} x2={avgX} y1={avgY} y2={maxY} fill="#dc2626" fillOpacity={0.04} />
        <XAxis type="number" dataKey="x" name="Média/dia" domain={[0, Math.ceil(maxX)]} label={{ value: 'Atendimentos por dia trabalhado', position: 'bottom', offset: 10, fontSize: 12 }} />
        <YAxis type="number" dataKey="y" name="TMC" domain={[0, Math.ceil(maxY)]} tickFormatter={v => `${v} min`} label={{ value: 'TMC (min)', angle: -90, position: 'insideLeft', fontSize: 12 }} />
        <ReferenceLine x={avgX} stroke="#64748b" strokeDasharray="6 4" /><ReferenceLine y={avgY} stroke="#64748b" strokeDasharray="6 4" />
        <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ payload }) => payload?.[0] ? <div className="aiTip"><b>{payload[0].payload.name}</b><span>{F(payload[0].payload.x)} atendimentos/dia</span><span>TMC {MIN(payload[0].payload.y * 60)}</span></div> : null} />
        <Scatter data={scatter.filter(s => s.team !== 'Canais Especiais')} fill="#f97316" name="Relacionamento" shape="circle"><LabelList dataKey="name" position="top" style={{ fontSize: 11, fill: '#334155' }} /></Scatter>
        <Scatter data={scatter.filter(s => s.team === 'Canais Especiais')} fill="#16a34a" name="Canais Especiais" shape="circle"><LabelList dataKey="name" position="top" style={{ fontSize: 11, fill: '#334155' }} /></Scatter>
        <Legend verticalAlign="top" />
      </ScatterChart></ResponsiveContainer></div>
      <div className="aiQuad"><span className="g">▮ Muito volume e conversa curta</span><span className="r">▮ Pouco volume e conversa longa: vale olhar de perto</span></div>
    </section>

    {focusAgent && <section className="aiPanel">
      <div className="aiPanelHead"><div><h3>Evolução mensal · {focusAgent}</h3><p>{as.length === 1 ? 'Agente filtrado.' : 'Clique no nome de outro agente no ranking para trocar.'} Linhas tracejadas = média do time no mesmo mês. Mostra todos os meses{ms.length ? ', com o mês filtrado em destaque' : ''}.</p></div></div>
      <div className="aiProfile">
        <div><h4>Atendimentos</h4><div style={{ height: 260 }}><ResponsiveContainer><BarChart data={profile} margin={{ top: 22, right: 10, left: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" /><YAxis tickFormatter={F} /><Tooltip formatter={(v, n) => [F(v), n]} /><Legend /><Bar dataKey="WhatsApp" stackId="a" fill="#16a34a">{profile.map(p => <Cell key={p.mes} fillOpacity={!ms.length || ms.includes(p.mm) ? 1 : .3} />)}<LabelList dataKey="total" content={topLabel('WhatsApp')} /></Bar><Bar dataKey="E-mail" stackId="a" fill="#2563eb" radius={[4, 4, 0, 0]}>{profile.map(p => <Cell key={p.mes} fillOpacity={!ms.length || ms.includes(p.mm) ? 1 : .3} />)}<LabelList dataKey="total" content={topLabel('E-mail')} /></Bar></BarChart></ResponsiveContainer></div></div>
        <div><h4>TPR (min)</h4><div style={{ height: 260 }}><ResponsiveContainer><LineChart data={profile} margin={{ top: 22, right: 10, left: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" /><YAxis tickFormatter={v => F1(v)} /><Tooltip formatter={(v, n) => [MIN(v * 60), n]} /><Legend /><Line dataKey="tprA" name={focusAgent} stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 3 }} connectNulls /><Line dataKey="tprT" name="Time" stroke="#94a3b8" strokeDasharray="6 4" dot={false} connectNulls /></LineChart></ResponsiveContainer></div></div>
        <div><h4>TMC (min)</h4><div style={{ height: 260 }}><ResponsiveContainer><LineChart data={profile} margin={{ top: 22, right: 10, left: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" /><YAxis tickFormatter={v => F1(v)} /><Tooltip formatter={(v, n) => [MIN(v * 60), n]} /><Legend /><Line dataKey="tmcA" name={focusAgent} stroke="#e11d48" strokeWidth={2.5} dot={{ r: 3 }} connectNulls /><Line dataKey="tmcT" name="Time" stroke="#94a3b8" strokeDasharray="6 4" dot={false} connectNulls /></LineChart></ResponsiveContainer></div></div>
      </div>
    </section>}
  </div>;
}
