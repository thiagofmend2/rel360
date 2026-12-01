import React, { useMemo, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, ReferenceLine, Cell } from 'recharts';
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
const NAME = n => { if (SPECIAL[key(n)]) return SPECIAL[key(n)]; const first = String(n || '').trim().split(/\s+/)[0]; return SPECIAL[key(first)] || first.replace(/^./, c => c.toUpperCase()); };
const IE_NAME = { 'SÍRIO': 'FSL', 'SIRIO': 'FSL', 'SANTA CASA': 'Santa Casa', 'IE PARCEIRA': 'IE Parceira', 'UNINASSAU': 'UNINASSAU' };
const IE = s => IE_NAME[String(s).toUpperCase()] || s;

// Mudanças de equipe com data de início (valem mesmo para dias que ainda não estão na Performance Geral)
const TEAM_CHANGES = [['Alan', '2026-11-01', 'Canais Especiais']];
const teamOf = (() => { const m = new Map(performanceHistory.map(x => [`${x.name}|${x.date}`, x.team])); return (name, date, fallback) => {
  const ch = TEAM_CHANGES.filter(([n, d]) => n === name && date >= d).pop(); if (ch) return ch[2];
  return m.get(`${name}|${date}`) || fallback || 'Relacionamento'; }; })();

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

  // agente filtrado sozinho: mostra as IEs que ele atendeu
  const soloRow = as.length === 1 ? rows.find(r => r.agent === as[0]) : null;
  const soloMax = soloRow ? Math.max(...soloRow.byIe.map(b => b.total), 1) : 1;
  const soloData = soloRow ? soloRow.byIe.map(b => ({ ...b, pad: soloMax * 0.002, lbl: `${F(b.total)} · ${F1(b.total / soloRow.total * 100)}%` })) : [];

  // destaques e produtividade relativa
  const active = rows.filter(r => r.days >= 3);
  const avgPerDay = active.length ? active.reduce((a, r) => a + r.perDay, 0) / active.length : 0;
  const topVol = [...rows].sort((a, b) => b.total - a.total).slice(0, 5);
  const topTpr = rows.filter(r => r.wa >= MINWA && r.tpr != null).sort((a, b) => a.tpr - b.tpr).slice(0, 5);
  const topTmc = rows.filter(r => r.wa >= MINWA && r.tmc != null).sort((a, b) => a.tmc - b.tmc).slice(0, 5);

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
    <div className="aiNotice">ℹ️ Os volumes desta página contam as conversas atendidas por cada agente, <b>incluindo transferências</b>: uma conversa transferida aparece para os dois agentes. Por isso, o total é maior que o da Visão Geral, que conta só os atendimentos recebidos no dia.</div>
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


    {soloRow && <section className="aiPanel">
      <div className="aiPanelHead"><div><h3>IEs atendidas por {soloRow.agent}</h3><p>{soloRow.byIe.length} {soloRow.byIe.length === 1 ? 'IE atendida' : 'IEs atendidas'} no período filtrado, com o volume e os tempos em cada uma. TPR e TMC são do WhatsApp.</p></div></div>
      <div className="aiSolo">
        <div style={{ height: Math.max(200, soloRow.byIe.length * 42 + 30) }}><ResponsiveContainer>
          <BarChart data={soloData} layout="vertical" margin={{ top: 4, right: 130, left: 10, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide /><YAxis type="category" dataKey="ie" width={100} tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v, n) => n === "pad" ? [null, null] : [F(v), n]} /><Legend />
            <Bar dataKey="wa" name="WhatsApp" stackId="s" fill="#16a34a" isAnimationActive={false} />
            <Bar dataKey="em" name="E-mail" stackId="s" fill="#2563eb" isAnimationActive={false} />
            <Bar dataKey="pad" stackId="s" fill="transparent" legendType="none" isAnimationActive={false}><LabelList dataKey="lbl" position="right" style={{ fontSize: 11, fontWeight: 700, fill: '#334155', whiteSpace: 'nowrap' }} width={160} /></Bar>
          </BarChart>
        </ResponsiveContainer></div>
        <div className="aiScroll"><table className="aiTable soloTable">
          <thead><tr><th>IE</th><th>Atendimentos</th><th>% do agente</th><th>WhatsApp</th><th>E-mail</th><th>Dias</th><th>TPR</th><th>TMC</th></tr></thead>
          <tbody>{soloRow.byIe.map(b => <tr key={b.ie}><td className="name">{b.ie}</td><td className="strong">{F(b.total)}</td><td>{F1(b.total / soloRow.total * 100)}%</td><td>{F(b.wa)}</td><td>{F(b.em)}</td><td>{b.days}</td><td>{T(b.tpr)}</td><td>{T(b.tmc)}</td></tr>)}</tbody>
          <tfoot><tr><td className="name">Total</td><td>{F(soloRow.total)}</td><td>100%</td><td>{F(soloRow.wa)}</td><td>{F(soloRow.em)}</td><td>{soloRow.days}</td><td>{T(soloRow.tpr)}</td><td>{T(soloRow.tmc)}</td></tr></tfoot>
        </table></div>
      </div>
    </section>}
    <section className="aiPanel">
      <div className="aiPanelHead"><div><h3>Ranking de agentes</h3><p>Clique no título da coluna para ordenar e no nome para ver o detalhe por IE.</p></div></div>
      <div className="aiScroll"><table className="aiTable">
        <thead><tr>{th('agent', 'Agente')}{th('team', 'Equipe')}{th('total', 'Atendimentos')}{th('wa', 'WhatsApp')}{th('em', 'E-mail')}{th('days', 'Dias', 'Dias com atendimento')}{th('perDay', 'Média/dia')}{prevMonth && th('delta', `vs ${prevMonth.slice(0, 3)}`)}{th('tpr', 'TPR')}{th('tmc', 'TMC')}</tr></thead>
        <tbody>{sorted.map(r => <React.Fragment key={r.agent}>
          <tr className={open === r.agent ? 'opened' : ''}>
            <td className="name"><button onClick={() => { setOpen(open === r.agent ? null : r.agent); setFocus(r.agent); }}>{open === r.agent ? '▾' : '▸'} {r.agent}</button></td>
            <td className="left"><span className={`teamTag ${r.team === 'Canais Especiais' ? 'can' : r.team === 'Ambas' ? 'both' : 'rel'}`}>{r.team === 'Canais Especiais' ? 'Canais' : r.team === 'Ambas' ? 'Ambas' : 'Relac.'}</span></td>
            <td className="strong">{F(r.total)}</td><td>{F(r.wa)}</td><td>{F(r.em)}</td><td>{r.days}</td><td>{F(r.perDay)}</td>
            {prevMonth && (r.delta == null ? <td>—</td> : <td className={r.delta >= 0 ? 'up' : 'down'}>{r.delta >= 0 ? '▲' : '▼'} {F1(Math.abs(r.delta * 100))}%</td>)}
            <td>{T(r.tpr)}</td><td>{T(r.tmc)}</td>
          </tr>
          {open === r.agent && r.byIe.map(b => <tr key={r.agent + b.ie} className="sub">
            <td className="name sub">↳ {b.ie}</td><td /><td>{F(b.total)}</td><td>{F(b.wa)}</td><td>{F(b.em)}</td><td>{b.days}</td><td>{F(b.perDay)}</td>{prevMonth && <td />}
            <td>{T(b.tpr)}</td><td>{T(b.tmc)}</td>
          </tr>)}
        </React.Fragment>)}</tbody>
        <tfoot><tr><td className="name">Time</td><td /><td>{F(team.total)}</td><td>{F(team.wa)}</td><td>{F(team.em)}</td><td /><td />{prevMonth && <td />}<td>{T(team.tpr)}</td><td>{T(team.tmc)}</td></tr></tfoot>
      </table></div>
    </section>

    <section className="aiPanel">
      <div className="aiPanelHead"><div><h3>Destaques do período</h3><p>Top 5 de cada indicador no período filtrado. Em TPR e TMC só entram agentes com pelo menos 30 atendimentos de WhatsApp, para não premiar quem atendeu poucas conversas.</p></div></div>
      <div className="aiHighlights">
        <div className="hl prod"><h4>Maior volume de atendimentos</h4><small>total do período (WhatsApp + e-mail)</small>
          {topVol.map((r, i) => <div key={r.agent} className="hlRow"><span className="pos">{i + 1}</span><b>{r.agent}</b><em>{F(r.total)}</em></div>)}</div>
        <div className="hl fast"><h4>Menor TPR</h4><small>tempo de primeira resposta no WhatsApp</small>
          {topTpr.length ? topTpr.map((r, i) => <div key={r.agent} className="hlRow"><span className="pos">{i + 1}</span><b>{r.agent}</b><em>{T(r.tpr)}</em></div>) : <p className="none">Sem agentes com volume suficiente.</p>}</div>
        <div className="hl tmc"><h4>Menor TMC</h4><small>tempo médio de conversa no WhatsApp</small>
          {topTmc.length ? topTmc.map((r, i) => <div key={r.agent} className="hlRow"><span className="pos">{i + 1}</span><b>{r.agent}</b><em>{T(r.tmc)}</em></div>) : <p className="none">Sem agentes com volume suficiente.</p>}</div>
      </div>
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
