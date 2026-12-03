import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, Cell } from 'recharts';
import { Search } from 'lucide-react';
import { motives, motiveDescriptions, motiveTabulations } from './motivesData';
import MultiSelectFilter from './MultiSelectFilter';
import './contact-reasons.css';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MACRO_COLORS = { DOCUMENTOS: '#2563eb', 'CURSO/CRONOGRAMA': '#f97316', ACESSOS: '#7c3aed', ATENDIMENTO: '#0d9488', 'ATIVIDADE AVALIATIVA': '#db2777', 'PRORROGAÇÃO': '#ca8a04', TECNOLOGIA: '#dc2626', 'NÃO ALUNO': '#64748b', TUTORIA: '#65a30d', CANCELAMENTO: '#9333ea' };
const color = m => MACRO_COLORS[m] || '#94a3b8';
const title = s => s.toLowerCase().replace(/(^|[\s/])(\p{L})/gu, (a, b, c) => b + c.toUpperCase()).replace(/\bNão\b/, 'Não');
const F = n => Number(Math.round(n || 0)).toLocaleString('pt-BR');
const P = n => `${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const key = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sumBy = (rows, f) => rows.reduce((a, r) => { const k = f(r); a[k] = (a[k] || 0) + r[4]; return a; }, {});
const Spark = ({ vals }) => { const max = Math.max(...vals, 1), w = 84, h = 22; return <svg width={w} height={h}>{vals.map((v, i) => { const bh = v ? Math.max(2, v / max * (h - 2)) : 0; return <rect key={i} x={i * (w / vals.length) + 1} y={h - bh} width={w / vals.length - 2} height={bh} rx="1" fill={i === vals.length - 1 ? '#f97316' : '#cbd5e1'} />; })}</svg>; };

export default function ContactReasonsPage() {
  const monthsAll = [...new Set(motives.map(x => x[0]))].sort((a, b) => a - b);
  const iesAll = [...new Set(motives.map(x => x[1]))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const [ms, setMs] = useState([MONTHS[monthsAll[monthsAll.length - 1] - 1]]);
  const [is, setIs] = useState([]), [q, setQ] = useState(''), [sort, setSort] = useState({ k: 'vol', d: -1 });

  const months = ms.length ? monthsAll.filter(m => ms.includes(MONTHS[m - 1])) : monthsAll;
  const byIe = r => !is.length || is.includes(r[1]);
  const rows = useMemo(() => motives.filter(r => months.includes(r[0]) && byIe(r)), [ms, is]);
  const total = rows.reduce((s, r) => s + r[4], 0);
  const single = months.length === 1 ? months[0] : null;
  const prevM = single ? monthsAll[monthsAll.indexOf(single) - 1] : null;
  const prevRows = prevM ? motives.filter(r => r[0] === prevM && byIe(r)) : [];
  const prevTotal = prevRows.reduce((s, r) => s + r[4], 0);

  // cobertura: quanto os principais motivos representam do total de tabulações (só quando a planilha tem esse total)
  const tabTotal = months.every(m => motiveTabulations[m]) ? months.reduce((s, m) => s + Object.entries(motiveTabulations[m]).filter(([ie]) => !is.length || is.includes(ie)).reduce((a, [, v]) => a + v, 0), 0) : null;

  const microMap = sumBy(rows, r => `${r[3]}|${r[2]}`), prevMicro = sumBy(prevRows, r => `${r[3]}|${r[2]}`);
  const micro = Object.entries(microMap).map(([k, vol]) => {
    const [name, macro] = k.split('|'), ies = [...new Set(rows.filter(r => r[3] === name).map(r => r[1]))];
    const p = prevMicro[k];
    return { name, macro, vol, share: vol / total * 100, ies, delta: prevM ? (p ? (vol - p) / p * 100 : null) : undefined, isNew: prevM && !p,
      spark: monthsAll.map(m => motives.filter(r => r[0] === m && r[3] === name && byIe(r)).reduce((s, r) => s + r[4], 0)), desc: motiveDescriptions[name] };
  });
  const microSorted = micro.filter(m => !q || key(`${m.name} ${m.macro} ${m.desc}`).includes(key(q)))
    .sort((a, b) => { const x = a[sort.k], y = b[sort.k]; if (x == null) return 1; if (y == null) return -1; return typeof x === 'string' ? x.localeCompare(y, 'pt-BR') * sort.d : (x - y) * sort.d; });
  const macro = Object.entries(sumBy(rows, r => r[2])).map(([name, vol]) => ({ name, label: title(name), vol, share: vol / total * 100 })).sort((a, b) => b.vol - a.vol);
  const topMicro = [...micro].sort((a, b) => b.vol - a.vol)[0];

  const evoMacros = Object.entries(sumBy(motives.filter(byIe), r => r[2])).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  const evolution = monthsAll.map(m => { const r = motives.filter(x => x[0] === m && byIe(x)); const o = { m: MONTHS[m - 1].slice(0, 3), mm: m, total: r.reduce((s, x) => s + x[4], 0), pad: 1e-3 }; evoMacros.forEach(mc => { o[mc] = r.filter(x => x[2] === mc).reduce((s, x) => s + x[4], 0); }); return o; });

  const ieList = [...new Set(rows.map(r => r[1]))].map(ie => { const r = rows.filter(x => x[1] === ie), t = r.reduce((s, x) => s + x[4], 0); const mic = Object.entries(sumBy(r, x => `${x[3]}|${x[2]}`)).map(([k, v]) => ({ name: k.split('|')[0], macro: k.split('|')[1], v })).sort((a, b) => b.v - a.v); return { ie, t, mic, macroShare: Object.fromEntries(Object.entries(sumBy(r, x => x[2])).map(([k, v]) => [k, v / t * 100])) }; }).sort((a, b) => b.t - a.t);
  const heatMacros = macro.map(m => m.name);

  const th = (k, label) => <th className={sort.k === k ? 'on' : ''} onClick={() => setSort(s => ({ k, d: s.k === k ? -s.d : (k === 'name' ? 1 : -1) }))}>{label}{sort.k === k ? (sort.d < 0 ? ' ▼' : ' ▲') : ''}</th>;
  const period = single ? `${MONTHS[single - 1]}` : months.length === monthsAll.length ? `${MONTHS[monthsAll[0] - 1]} a ${MONTHS[monthsAll[monthsAll.length - 1] - 1]}` : `${months.length} meses`;

  return <div className="crPage">
    <div className="crNote">ℹ️ A base traz os <b>principais motivos de cada IE em cada mês</b> (os 5 mais tabulados), não todas as tabulações. Os percentuais são calculados sobre esses motivos.{tabTotal ? ` Em ${period}, eles cobrem ${P(total / tabTotal * 100)} das ${F(tabTotal)} tabulações.` : ''}</div>

    <div className="crFilters">
      <MultiSelectFilter label="Mês" options={monthsAll.map(m => MONTHS[m - 1])} value={ms} onChange={setMs} />
      <MultiSelectFilter label="IE" options={iesAll} value={is} onChange={setIs} allLabel="Todas" />
      {is.length > 0 && <label className="crSearch"><span>Buscar motivo</span><div><Search size={15} /><input placeholder="ex.: certificação, acesso, TCC…" value={q} onChange={e => setQ(e.target.value)} /></div></label>}
    </div>

    <div className="crCards">
      <div><small>Atendimentos nos principais motivos</small><b>{F(total)}</b><span>{prevTotal ? <em className={total >= prevTotal ? 'up' : 'down'}>{total >= prevTotal ? '▲' : '▼'} {P(Math.abs((total - prevTotal) / prevTotal * 100))} vs {MONTHS[prevM - 1]}</em> : period}</span></div>
      <div><small>Motivo nº 1</small><b className="txt">{topMicro?.name || '—'}</b><span>{topMicro ? `${F(topMicro.vol)} · ${P(topMicro.share)} · ${title(topMicro.macro)}` : ''}</span></div>
      <div><small>Categoria macro nº 1</small><b className="txt" style={{ color: color(macro[0]?.name) }}>{macro[0]?.label || '—'}</b><span>{macro[0] ? `${F(macro[0].vol)} · ${P(macro[0].share)} dos motivos` : ''}</span></div>
      <div><small>{tabTotal ? 'Cobertura das tabulações' : 'Motivos diferentes'}</small><b>{tabTotal ? P(total / tabTotal * 100) : micro.length}</b><span>{tabTotal ? `${F(total)} de ${F(tabTotal)} tabulações` : `em ${ieList.length} IE(s)`}</span></div>
    </div>

    <div className="crGrid">
      <section className="crPanel">
        <h3>Categorias macro</h3><p>Participação de cada categoria nos principais motivos de {period}.</p>
        <div style={{ height: Math.max(220, macro.length * 36) }}><ResponsiveContainer><BarChart data={macro} layout="vertical" margin={{ left: 10, right: 90 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide /><YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v, n, p) => [`${F(v)} · ${P(p.payload.share)}`, 'Atendimentos']} />
          <Bar dataKey="vol" radius={[0, 6, 6, 0]} isAnimationActive={false} label={p => { const m = macro[p.index]; return m ? <text x={p.x + p.width + 6} y={p.y + p.height / 2 + 4} fontSize={11} fontWeight={700} fill="#334155">{`${F(m.vol)} · ${P(m.share)}`}</text> : null; }}>{macro.map(m => <Cell key={m.name} fill={color(m.name)} />)}</Bar>
        </BarChart></ResponsiveContainer></div>
      </section>
      <section className="crPanel">
        <h3>Evolução mensal por categoria</h3><p>Volume dos principais motivos em cada mês. Meses do filtro em destaque.</p>
        <div style={{ height: Math.max(220, macro.length * 36) }}><ResponsiveContainer><BarChart data={evolution} margin={{ top: 22, right: 10, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 11 }} /><YAxis tickFormatter={F} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v, n) => n === 'pad' ? [null, null] : [F(v), title(n)]} itemSorter={x => -(x.value || 0)} />
          {evoMacros.map(mc => <Bar key={mc} dataKey={mc} stackId="s" fill={color(mc)} isAnimationActive={false}>{evolution.map(e => <Cell key={e.mm} fillOpacity={months.includes(e.mm) ? 1 : .25} />)}</Bar>)}
          <Bar dataKey="pad" stackId="s" fill="transparent" legendType="none" isAnimationActive={false}><LabelList dataKey="total" position="top" formatter={F} style={{ fontSize: 10, fontWeight: 700, fill: '#0f172a' }} /></Bar>
        </BarChart></ResponsiveContainer></div>
      </section>
    </div>

    {is.length !== 1 && <section className="crPanel">
      <h3>Perfil de cada IE por categoria</h3><p>Quanto cada categoria pesa nos principais motivos de cada IE. Quanto mais escuro, maior a participação.</p>
      <div className="crScroll"><table className="crHeat">
        <thead><tr><th>IE</th>{heatMacros.map(m => <th key={m}>{title(m)}</th>)}</tr></thead>
        <tbody>{ieList.map(x => <tr key={x.ie}><td className="name"><button onClick={() => setIs([x.ie])}>{x.ie}</button></td>{heatMacros.map(m => { const v = x.macroShare[m] || 0; return <td key={m} style={{ background: v ? `color-mix(in srgb, ${color(m)} ${10 + v * 0.8}%, white)` : '#fff', color: v > 45 ? '#fff' : v ? '#0f172a' : '#cbd5e1' }}>{v ? `${Math.round(v)}%` : '–'}</td>; })}</tr>)}</tbody>
      </table></div>
    </section>}

    {!is.length && <div className="crHint">🔎 Escolha <b>uma ou mais IEs</b> no filtro acima (ou clique no nome de uma IE no mapa) para ver o ranking completo dos motivos de contato, com descrição, variação e tendência.</div>}

    {is.length > 0 && <>
    <section className="crPanel">
      <h3>Ranking de motivos</h3><p>Motivos micro de {period}{is.length ? ` · ${is.join(', ')}` : ''}. Clique no título da coluna para ordenar. A tendência mostra o volume mês a mês (laranja = último mês).</p>
      <div className="crScroll"><table className="crTable">
        <thead><tr><th>#</th>{th('name', 'Motivo')}{th('macro', 'Categoria')}{th('vol', 'Atendimentos')}{th('share', '% dos motivos')}{prevM && th('delta', `vs ${MONTHS[prevM - 1].slice(0, 3)}`)}<th>IEs</th><th>Tendência</th></tr></thead>
        <tbody>{microSorted.map((m, i) => <tr key={m.name + m.macro}>
          <td className="pos">{i + 1}</td>
          <td className="name"><b>{m.name}</b>{m.desc && <small>{m.desc}</small>}</td>
          <td><span className="crTag" style={{ '--c': color(m.macro) }}>{title(m.macro)}</span></td>
          <td className="num strong">{F(m.vol)}</td>
          <td className="num"><div className="crShare"><i style={{ width: `${Math.max(m.share, 1)}%`, background: color(m.macro) }} /><span>{P(m.share)}</span></div></td>
          {prevM && <td className={`num ${m.isNew ? 'new' : m.delta == null ? '' : m.delta >= 0 ? 'up' : 'down'}`}>{m.isNew ? 'novo no top' : m.delta == null ? '—' : `${m.delta >= 0 ? '▲' : '▼'} ${P(Math.abs(m.delta))}`}</td>}
          <td className="ies">{m.ies.join(', ')}</td>
          <td><Spark vals={m.spark} /></td>
        </tr>)}</tbody>
      </table></div>
      {!microSorted.length && <div className="crEmpty">Nenhum motivo encontrado.</div>}
    </section>

    {is.length > 1 && <section className="crPanel">
      <h3>Principais motivos por IE</h3><p>Os 3 motivos mais tabulados em cada IE escolhida no período.</p>
      <div className="crIeGrid">{ieList.map(x => <div className="crIe" key={x.ie}>
        <div className="crIeHead"><b>{x.ie}</b><span>{F(x.t)} atend.{motiveTabulations[single]?.[x.ie] ? ` · cobre ${P(x.t / motiveTabulations[single][x.ie] * 100)}` : ''}</span></div>
        {x.mic.slice(0, 3).map((m, i) => <div className="crIeRow" key={m.name}><span className="n">{i + 1}</span><div><b>{m.name}</b><small style={{ color: color(m.macro) }}>{title(m.macro)}</small></div><em>{P(m.v / x.t * 100)}</em></div>)}
      </div>)}</div>
    </section>}
    </>}
  </div>;
}
