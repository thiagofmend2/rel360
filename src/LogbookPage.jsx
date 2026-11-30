import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList } from 'recharts';
import { Search, ChevronDown, ChevronRight } from 'lucide-react';
import { logbookData } from './logbookData';
import MultiSelectFilter from './MultiSelectFilter';
import './logbook-page.css';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const TYPES = [
  ['Transferência indevida', '#f97316'],
  ['Instabilidade de sistemas', '#dc2626'],
  ['Cadastro e acesso', '#2563eb'],
  ['Operação interna', '#7c3aed'],
];
const COLOR = Object.fromEntries(TYPES);
const key = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const br = d => d.split('-').reverse().join('/');
const rank = (arr) => Object.entries(arr.reduce((a, v) => { a[v] = (a[v] || 0) + 1; return a; }, {})).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);

export default function LogbookPage() {
  const monthsData = logbookData.map(x => x.month);
  const monthsAll = Array.from({ length: Math.max(...monthsData) - Math.min(...monthsData) + 1 }, (_, i) => Math.min(...monthsData) + i);   // inclui meses sem registro
  const iesAll = [...new Set(logbookData.flatMap(x => x.institutions))].sort();
  const [ms, setMs] = useState([]), [is, setIs] = useState([]), [ts, setTs] = useState([]), [q, setQ] = useState('');
  const [closed, setClosed] = useState({});

  const rows = useMemo(() => logbookData.filter(x =>
    (!ms.length || ms.includes(MONTHS[x.month - 1])) &&
    (!is.length || x.institutions.some(i => is.includes(i)) || (x.institutions.includes('Todas'))) &&
    (!ts.length || ts.includes(x.type)) &&
    (!q || key(`${x.incident} ${x.description} ${x.institutions.join(' ')} ${x.team || ''} ${x.agent || ''}`).includes(key(q)))), [ms, is, ts, q]);

  const byType = TYPES.map(([t, c]) => ({ t, c, n: rows.filter(x => x.type === t).length }));
  const days = new Set(rows.map(x => x.date)).size;
  const months = monthsAll.filter(m => !ms.length || ms.includes(MONTHS[m - 1]));
  const monthly = months.map(m => { const r = rows.filter(x => x.month === m); const o = { m: MONTHS[m - 1].slice(0, 3), total: r.length }; TYPES.forEach(([t]) => { o[t] = r.filter(x => x.type === t).length; }); o.pad = 0.001; return o; });

  const transf = rows.filter(x => x.type === 'Transferência indevida');
  const teams = rank(transf.map(x => x.team || 'Não identificada'));
  const agents = rank(transf.filter(x => x.agent).map(x => `${x.agent}|${x.team}`)).map(a => ({ ...a, agent: a.name.split('|')[0], team: a.name.split('|')[1] }));
  const transfMonthly = months.map(m => ({ m: MONTHS[m - 1].slice(0, 3), n: transf.filter(x => x.month === m).length }));
  const firstHalf = transfMonthly.slice(0, 2).reduce((s, x) => s + x.n, 0), lastHalf = transfMonthly.slice(-3).reduce((s, x) => s + x.n, 0);

  const ieList = iesAll.filter(i => i !== 'Todas' && rows.some(x => x.institutions.includes(i)));
  const heat = ieList.map(ie => ({ ie, vals: TYPES.map(([t]) => rows.filter(x => x.type === t && x.institutions.includes(ie)).length) })).map(h => ({ ...h, total: h.vals.reduce((s, v) => s + v, 0) })).sort((a, b) => b.total - a.total);
  const heatMax = Math.max(1, ...heat.flatMap(h => h.vals));

  const groups = [...new Set(rows.map(x => x.date.slice(0, 7)))].sort().reverse().map(k => ({ k, m: Number(k.slice(5)), y: k.slice(0, 4), items: rows.filter(x => x.date.startsWith(k)) }));
  const toggle = k => setClosed(c => ({ ...c, [k]: !c[k] }));
  const allClosed = groups.length && groups.every(g => closed[g.k]);

  return <div className="lbPage">
    <div className="lbFilters">
      <MultiSelectFilter label="Mês" options={monthsAll.map(m => MONTHS[m - 1])} value={ms} onChange={setMs} />
      <MultiSelectFilter label="IE" options={iesAll.filter(i => i !== 'Todas')} value={is} onChange={setIs} allLabel="Todas" />
      <MultiSelectFilter label="Tipo" options={TYPES.map(t => t[0])} value={ts} onChange={setTs} />
      <label className="lbSearch"><span>Buscar</span><div><Search size={15} /><input placeholder="incidente, descrição, equipe, consultor…" value={q} onChange={e => setQ(e.target.value)} /></div></label>
    </div>

    <div className="lbCards">
      <div className="total"><small>Total de registros</small><b>{rows.length}</b><span>{days} dias com registro</span></div>
      {byType.map(t => <button key={t.t} className={`type ${ts.length === 1 && ts[0] === t.t ? 'on' : ''}`} style={{ '--c': t.c }} onClick={() => setTs(ts.length === 1 && ts[0] === t.t ? [] : [t.t])} title="Clique para filtrar por este tipo">
        <small>{t.t}</small><b>{t.n}</b><span>{rows.length ? Math.round(t.n / rows.length * 100) : 0}% dos registros</span></button>)}
    </div>

    <div className="lbGrid">
      <section className="lbPanel">
        <h3>Registros por mês e tipo</h3><p>Quantidade de incidentes registrados em cada mês, separados por tipo.</p>
        <div style={{ height: 300 }}><ResponsiveContainer><BarChart data={monthly} margin={{ top: 24, right: 10, left: -10 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" /><YAxis allowDecimals={false} /><Tooltip formatter={(v, n) => n === 'pad' ? [null, null] : [v, n]} /><Legend wrapperStyle={{ fontSize: 12 }} />
          {TYPES.map(([t, c]) => <Bar key={t} dataKey={t} stackId="s" fill={c} isAnimationActive={false} />)}
          <Bar dataKey="pad" stackId="s" fill="transparent" legendType="none" isAnimationActive={false}><LabelList dataKey="total" position="top" formatter={v => v || ''} style={{ fontSize: 11, fontWeight: 700, fill: '#0f172a' }} /></Bar>
        </BarChart></ResponsiveContainer></div>
      </section>
      <section className="lbPanel">
        <h3>IEs × tipo de incidente</h3><p>Em quantos registros cada IE foi impactada, por tipo. Registros marcados como "Todas" não entram aqui.</p>
        <div className="lbScroll"><table className="lbHeat">
          <thead><tr><th>IE</th>{TYPES.map(([t]) => <th key={t}>{t}</th>)}<th>Total</th></tr></thead>
          <tbody>{heat.map(h => <tr key={h.ie}><td className="name">{h.ie}</td>{h.vals.map((v, i) => <td key={i} style={{ background: v ? `color-mix(in srgb, ${TYPES[i][1]} ${12 + 60 * v / heatMax}%, white)` : '#fff', color: v / heatMax > .6 ? '#fff' : v ? '#0f172a' : '#cbd5e1' }}>{v || '–'}</td>)}<td className="strong">{h.total}</td></tr>)}</tbody>
        </table></div>
      </section>
    </div>

    {transf.length > 0 && <section className="lbPanel lbTransf">
      <div className="lbTransfHead"><div><h3>Transferências indevidas</h3><p>Conversas transferidas por engano por outras equipes para o Relacionamento.</p></div>
        {transfMonthly.length >= 4 && firstHalf > 0 && <div className="lbTrend">{`${firstHalf} nos 2 primeiros meses → ${lastHalf} nos 3 últimos`}<small>{lastHalf < firstHalf ? `queda de ${Math.round((1 - lastHalf / firstHalf) * 100)}%` : 'sem queda no período'}</small></div>}</div>
      <div className="lbTransfGrid">
        <div><h4>Por equipe de origem</h4>
          {teams.map(t => <div className="lbBar" key={t.name}><span>{t.name}</span><i><em style={{ width: `${t.n / teams[0].n * 100}%` }} /></i><b>{t.n}</b><small>{Math.round(t.n / transf.length * 100)}%</small></div>)}</div>
        <div><h4>Evolução mensal</h4>
          <div style={{ height: 210 }}><ResponsiveContainer><BarChart data={transfMonthly} margin={{ top: 20, right: 6, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip formatter={v => [v, 'Transferências']} />
            <Bar dataKey="n" fill="#f97316" radius={[4, 4, 0, 0]} isAnimationActive={false}><LabelList dataKey="n" position="top" formatter={v => v || ''} style={{ fontSize: 11, fontWeight: 700 }} /></Bar>
          </BarChart></ResponsiveContainer></div></div>
        <div><h4>Consultores com mais ocorrências</h4>
          <table className="lbAgents"><thead><tr><th>Consultor</th><th>Equipe</th><th>Qtd.</th></tr></thead>
            <tbody>{agents.slice(0, 8).map(a => <tr key={a.name}><td>{a.agent}</td><td>{a.team}</td><td className={a.n >= 3 ? 'hot' : ''}>{a.n}</td></tr>)}</tbody></table>
          {transf.length - agents.reduce((s, a) => s + a.n, 0) > 0 && <small className="lbNote">{transf.length - agents.reduce((s, a) => s + a.n, 0)} registro(s) sem consultor identificado.</small>}</div>
      </div>
    </section>}

    <section className="lbPanel">
      <div className="lbTimelineHead"><div><h3>Linha do tempo</h3><p>{rows.length} registro(s), do mais recente para o mais antigo. Clique no mês para recolher ou abrir.</p></div>
        {groups.length > 1 && <button className="lbToggleAll" data-html2canvas-ignore="true" onClick={() => setClosed(allClosed ? {} : Object.fromEntries(groups.map(g => [g.k, true])))}>{allClosed ? 'Abrir todos' : 'Recolher todos'}</button>}</div>
      {groups.map(g => <div className="lbMonth" key={g.k}>
        <button className="lbMonthHead" onClick={() => toggle(g.k)}>{closed[g.k] ? <ChevronRight size={16} /> : <ChevronDown size={16} />}<b>{MONTHS[g.m - 1]} de {g.y}</b>
          <span>{g.items.length} registro(s)</span>{TYPES.map(([t, c]) => { const n = g.items.filter(x => x.type === t).length; return n ? <i key={t} style={{ background: c }} title={t}>{n}</i> : null; })}</button>
        {!closed[g.k] && <div className="lbItems">{g.items.map((x, i) => <div className="lbItem" key={i} style={{ '--c': COLOR[x.type] }}>
          <div className="lbDate">{br(x.date).slice(0, 5)}</div>
          <div className="lbBody"><div className="lbTop"><b>{x.incident}</b><span className="lbType">{x.type}</span>{x.institutions.map(ie => <span key={ie} className="lbIe">{ie}</span>)}</div>
            <p>{x.description}</p>
            {x.team && <small>Equipe: <b>{x.team}</b>{x.agent ? <> · Consultor(a): <b>{x.agent}</b></> : ''}</small>}</div>
        </div>)}</div>}
      </div>)}
      {!groups.length && <div className="lbEmpty">Nenhum registro para os filtros selecionados.</div>}
    </section>
  </div>;
}
