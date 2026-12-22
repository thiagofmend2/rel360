import React, { useMemo, useState } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, Cell } from 'recharts';
import { monitoringEvolution, monitoringScores, monitoringDetails, monitoringFeedbacks } from './monitoringData';
import MultiSelectFilter from './MultiSelectFilter';
import './monitoring-page.css';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const F = n => n == null ? '—' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SCALE = [
  { name: 'Crítico', range: 'Nota 0', min: 0, max: 0, color: '#dc2626', bg: '#fee2e2' },
  { name: 'Pode melhorar', range: '1 a 50', min: 0.01, max: 50, color: '#ea580c', bg: '#ffedd5' },
  { name: 'Regular', range: '51 a 80', min: 50.01, max: 80, color: '#d97706', bg: '#fef3c7' },
  { name: 'Bom', range: '81 a 90', min: 80.01, max: 90, color: '#2563eb', bg: '#dbeafe' },
  { name: 'Excelente', range: 'acima de 90 até 95,9', min: 90.01, max: 95.99, color: '#16a34a', bg: '#dcfce7' },
  { name: 'Incrível', range: '96 a 100', min: 96, max: 100, color: '#7c3aed', bg: '#ede9fe' },
];
const rate = v => v == null ? null : SCALE.find(s => v >= s.min && v <= s.max) || (v <= 0 ? SCALE[0] : SCALE[SCALE.length - 1]);
const CRITERIA = [['Abertura', 'Abertura', 10], ['Entendimento/ Investigação', 'Entendimento', 20], ['Procedimento', 'Procedimento', 30], ['Resolução', 'Resolução', 20], ['Linguagem', 'Linguagem', 10], ['Encerramento e Registro', 'Encerramento', 10]];
const key = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const THEMES = [
  ['Encerramento e confirmação', /encerr|finaliz|confirm|validar|efetividade/],
  ['Registro e encaminhamento', /registr|chamado|encaminh|transfer|direcion|setor|responsave|canal/],
  ['Revisão da escrita', /revis|ortograf|pontua|concord|gramat|acentu|escrita|digita|abrevia|capitaliza|maiuscul|erros recorrentes/],
  ['Informação correta', /expectativa|incorret|precis|atualizad|macro|comunicad|prazo|base de conhecimento|fluxo/],
  ['Clareza e objetividade', /clar|objetiv|estrutur|didat|detalh|por escrito|explicar|excesso|curtas/],
  ['Tempo de resposta', /primeira resposta|tempo de resposta|tempo da primeira|tempos de resposta|\bfila\b|minutos|demora|agilidade/],
  ['Entendimento da demanda', /investig|compreend|entend|necessidade|historico|todas as|integral|secundari|cada solicitac|mais de uma/],
  ['Empatia e tom', /empat|acolh|cordial|formal|linguagem|receptiv|personaliz/],
];
const mIdx = m => MONTHS.indexOf(m);

export default function MonitoringPage() {
  const monthsAll = [...new Set(monitoringEvolution.map(x => x[1]))].sort((a, b) => mIdx(a) - mIdx(b));
  const agentsAll = [...new Set(monitoringEvolution.map(x => x[0]))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const [ms, setMs] = useState([]), [as, setAs] = useState([]), [fbMonth, setFbMonth] = useState(null);

  const months = ms.length ? monthsAll.filter(m => ms.includes(m)) : monthsAll;
  const evo = monitoringEvolution.filter(x => months.includes(x[1]) && (!as.length || as.includes(x[0])));
  const agents = [...new Set(evo.map(x => x[0]))];
  const note = (a, m) => monitoringEvolution.find(x => x[0] === a && x[1] === m)?.[2] ?? null;
  const indiv = monitoringScores.filter(x => months.includes(x[1]) && (!as.length || as.includes(x[0])));
  const nMon = indiv.reduce((s, x) => s + x[2].length, 0);

  const avg = evo.length ? evo.reduce((s, x) => s + x[2], 0) / evo.length : null;
  const lastM = months[months.length - 1], prevM = monthsAll[monthsAll.indexOf(lastM) - 1];
  const lastAvg = (() => { const r = monitoringEvolution.filter(x => x[1] === lastM && (!as.length || as.includes(x[0]))); return r.length ? r.reduce((s, x) => s + x[2], 0) / r.length : null; })();
  const prevAvg = (() => { const r = monitoringEvolution.filter(x => x[1] === prevM && (!as.length || as.includes(x[0]))); return r.length ? r.reduce((s, x) => s + x[2], 0) / r.length : null; })();
  const pctExc = evo.length ? evo.filter(x => x[2] > 90).length / evo.length : 0;
  const lowest = [...evo].sort((a, b) => a[2] - b[2])[0];
  const drops = agents.map(a => ({ a, now: note(a, lastM), prev: prevM ? note(a, prevM) : null })).filter(d => d.now != null && d.prev != null && d.now - d.prev <= -5).sort((x, y) => (x.now - x.prev) - (y.now - y.prev));

  // ranking
  const ranking = agents.map(a => {
    const r = evo.filter(x => x[0] === a), media = r.reduce((s, x) => s + x[2], 0) / r.length;
    const last = r.sort((x, y) => mIdx(x[1]) - mIdx(y[1]))[r.length - 1];
    const prev = note(a, monthsAll[monthsAll.indexOf(last[1]) - 1]);
    const ind = indiv.filter(x => x[0] === a).flatMap(x => x[2]);
    return { a, media, last: last[2], lastM: last[1], delta: prev != null ? last[2] - prev : null, meses: r.length, min: ind.length ? Math.min(...ind) : null };
  }).sort((x, y) => y.media - x.media);

  // evolução do time
  const evolution = months.map(m => { const r = monitoringEvolution.filter(x => x[1] === m && (!as.length || as.includes(x[0]))).map(x => x[2]); return { m: m.slice(0, 3), media: r.length ? +(r.reduce((s, v) => s + v, 0) / r.length).toFixed(1) : null, min: r.length ? Math.min(...r) : null, max: r.length ? Math.max(...r) : null }; });
  const yMin = Math.max(0, Math.floor(Math.min(...evolution.map(e => (e.min ?? 100) >= 50 ? e.min : 100), 80) / 10) * 10 - 5);   // notas muito baixas (ex.: 0) ficam abaixo do eixo para não achatar o gráfico
  const outliers = evolution.filter(e => e.min != null && e.min < yMin);

  // critérios (base detalhada)
  const det = monitoringDetails.filter(x => months.includes(x['Mês']) && (!as.length || as.includes(x.Agente)));
  const detMonths = [...new Set(monitoringDetails.map(x => x['Mês']))];
  const crit = CRITERIA.map(([k, label, max]) => { const v = det.map(x => Number(x[k])).filter(Number.isFinite); return { label, max, pct: v.length ? Math.round(v.reduce((s, n) => s + n, 0) / v.length / max * 100) : null }; });

  // temas de melhoria
  const fbs = monitoringFeedbacks.filter(f => months.includes(f.month) && (!as.length || as.includes(f.agent)));
  const themes = THEMES.map(([name, re]) => ({ name, n: fbs.filter(f => f.improvements.some(i => re.test(key(i)))).length })).filter(t => t.n).sort((a, b) => b.n - a.n);

  // feedback individual
  const solo = as.length === 1 ? as[0] : null;
  const soloFbs = solo ? monitoringFeedbacks.filter(f => f.agent === solo && (!ms.length || ms.includes(f.month))).sort((a, b) => mIdx(b.month) - mIdx(a.month)) : [];
  const fb = soloFbs.find(f => f.month === fbMonth) || soloFbs[0];
  const fbNotes = fb ? monitoringScores.find(x => x[0] === solo && x[1] === fb.month)?.[2] : null;

  const Badge = ({ v }) => { const r = rate(v); return r ? <span className="mBadge" style={{ background: r.bg, color: r.color }}>{r.name}</span> : null; };
  return <div className="mPage">
    {/* a caixa dos filtros abre para a direita (não fica atrás do menu lateral) */}
    <style>{`.mFilters .multiMenu{left:0!important;right:auto!important}`}</style>
    <div className="mFilters">
      <MultiSelectFilter label="Mês" options={monthsAll} value={ms} onChange={v => { setMs(v); setFbMonth(null); }} />
      <MultiSelectFilter label="Agente" options={agentsAll} value={as} onChange={v => { setAs(v); setFbMonth(null); }} />
      <div className="mScale">{SCALE.map(s => <span key={s.name} style={{ background: s.bg, color: s.color }}><b>{s.name}</b> {s.range}</span>)}</div>
    </div>

    <div className="mCards">
      <div><small>Média das monitorias</small><b>{F(avg)}</b><span>{lastAvg != null && prevAvg != null ? <em className={lastAvg >= prevAvg ? 'good' : 'bad'}>{lastAvg >= prevAvg ? '▲' : '▼'} {F(Math.abs(lastAvg - prevAvg))} pts em {lastM} vs {prevM}</em> : 'no período filtrado'}</span></div>
      <div><small>Monitorias realizadas</small><b>{nMon}</b><span>{agents.length} agente(s) avaliado(s)</span></div>
      <div><small>Notas acima de 90</small><b>{Math.round(pctExc * 100)}%</b><span>das médias mensais (Excelente ou Incrível)</span></div>
      <div className="warn"><small>Menor nota do período</small><b>{lowest ? F(lowest[2]) : '—'}</b><span>{lowest ? `${lowest[0]} · ${lowest[1]}` : ''}</span></div>
      <div className={drops.length ? 'crit' : ''}><small>Quedas de 5 pontos ou mais</small><b>{drops.length}</b><span>{drops.length ? drops.slice(0, 3).map(d => d.a).join(', ') + (drops.length > 3 ? '…' : '') : `em ${lastM} vs ${prevM || '—'}`}</span></div>
    </div>

    <section className="mPanel">
      <h3>Notas por agente e mês</h3><p>Média mensal de cada agente, colorida pela régua. Célula vazia = sem monitoria no mês. Clique no nome para ver o feedback.</p>
      <div className="mScroll"><table className="mHeat">
        <thead><tr><th>Agente</th>{months.map(m => <th key={m}>{m.slice(0, 3)}</th>)}<th className="sep">Média</th></tr></thead>
        <tbody>{ranking.map(r => <tr key={r.a}><td className="name"><button onClick={() => { setAs([r.a]); setFbMonth(null); }}>{r.a}</button></td>
          {months.map(m => { const v = note(r.a, m), c = rate(v); return <td key={m} style={c ? { background: c.bg, color: c.color } : {}} title={v != null ? `${r.a} · ${m}: ${F(v)} (${c.name})` : 'Sem monitoria'}>{v != null ? F(v) : ''}</td>; })}
          <td className="sep strong">{F(r.media)}</td></tr>)}</tbody>
        <tfoot><tr><td className="name">Time</td>{evolution.map(e => <td key={e.m}>{F(e.media)}</td>)}<td className="sep strong">{F(avg)}</td></tr></tfoot>
      </table></div>
    </section>

    <section className="mPanel">
      <h3>Ranking do período</h3><p>Ordenado pela média. "Última" é a nota do mês mais recente em que o agente foi avaliado; a variação compara com o mês anterior.</p>
      <div className="mScroll"><table className="mTable">
        <thead><tr><th>#</th><th>Agente</th><th>Média</th><th>Classificação</th><th>Última</th><th>Variação</th><th>Meses avaliados</th><th>Menor nota individual</th></tr></thead>
        <tbody>{ranking.map((r, i) => <tr key={r.a}><td className="pos">{i + 1}º</td><td className="name">{r.a}</td><td className="strong">{F(r.media)}</td><td><Badge v={r.media} /></td>
          <td>{F(r.last)} <small>{r.lastM.slice(0, 3)}</small></td>
          <td className={r.delta == null ? '' : r.delta >= 0 ? 'good' : 'bad'}>{r.delta == null ? '—' : `${r.delta >= 0 ? '▲' : '▼'} ${F(Math.abs(r.delta))}`}</td>
          <td>{r.meses}</td><td className={r.min != null && r.min < 80 ? 'bad' : ''}>{r.min != null ? F(r.min) : '—'}</td></tr>)}</tbody>
      </table></div>
    </section>

    <div className="mGrid">
      <section className="mPanel">
        <h3>Evolução mensal do time</h3><p>Média do time e a menor e a maior nota de cada mês.{outliers.length ? ` Notas abaixo de ${yMin} ficam fora da escala: ${outliers.map(e => `${e.m} (${F(e.min)})`).join(', ')}.` : ''}</p>
        <div style={{ height: 300 }}><ResponsiveContainer><LineChart data={evolution} margin={{ top: 20, right: 20, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" /><YAxis domain={[yMin, 100]} allowDataOverflow />
          <Tooltip formatter={(v, n) => [F(v), n]} /><Legend />
          <Line dataKey="max" name="Maior nota" stroke="#16a34a" strokeDasharray="5 4" dot={false} />
          <Line dataKey="media" name="Média do time" stroke="#f97316" strokeWidth={3} dot={{ r: 4 }}><LabelList dataKey="media" position="top" formatter={F} style={{ fontSize: 11, fontWeight: 700 }} /></Line>
          <Line dataKey="min" name="Menor nota" stroke="#dc2626" strokeDasharray="5 4" dot={{ r: 2 }} />
        </LineChart></ResponsiveContainer></div>
      </section>
      <section className="mPanel">
        <h3>Temas recorrentes de melhoria</h3><p>Em quantos dos {fbs.length} feedbacks do período cada tema aparece entre as oportunidades de melhoria.</p>
        {themes.length ? <div style={{ height: 300 }}><ResponsiveContainer><BarChart data={themes} layout="vertical" margin={{ left: 10, right: 70 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide /><YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12 }} />
          <Tooltip formatter={v => [`${v} feedbacks`, 'Citado em']} />
          <Bar dataKey="n" fill="#f97316" radius={[0, 6, 6, 0]} isAnimationActive={false} label={p => { const t = themes[p.index]; return t ? <text x={p.x + p.width + 6} y={p.y + p.height / 2 + 4} fontSize={11} fontWeight={700} fill="#334155">{`${t.n} · ${Math.round(t.n / fbs.length * 100)}%`}</text> : null; }} />
        </BarChart></ResponsiveContainer></div> : <div className="mEmpty">Sem feedbacks no período filtrado.</div>}
      </section>
    </div>

    <section className="mPanel">
      <h3>Desempenho por critério</h3>
      <p>Percentual da pontuação máxima de cada critério. <b>Disponível apenas para {detMonths.join(' e ')}</b>, os meses em que a planilha tinha a nota detalhada por critério.</p>
      {det.length ? <div style={{ height: 260 }}><ResponsiveContainer><BarChart data={crit} margin={{ top: 24, right: 10, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" /><YAxis domain={[0, 100]} tickFormatter={v => `${v}%`} />
        <Tooltip formatter={(v, n, p) => [`${v}% (peso ${p.payload.max})`, 'Aproveitamento']} />
        <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={false}>{crit.map(c => <Cell key={c.label} fill={c.pct >= 90 ? '#16a34a' : c.pct >= 80 ? '#2563eb' : '#f97316'} />)}<LabelList dataKey="pct" position="top" formatter={v => v == null ? '' : `${v}%`} style={{ fontSize: 12, fontWeight: 700 }} /></Bar>
      </BarChart></ResponsiveContainer></div> : <div className="mEmpty">Sem monitorias detalhadas por critério no período filtrado.</div>}
    </section>

    {solo ? <section className="mPanel mFb">
      <div className="mFbHead"><div><h3>Feedback · {solo}</h3><p>Resumo das monitorias de qualidade.</p></div>
        {soloFbs.length > 1 && <div className="mTabs">{soloFbs.map(f => <button key={f.month} className={fb?.month === f.month ? 'on' : ''} onClick={() => setFbMonth(f.month)}>{f.month}</button>)}</div>}</div>
      {fb ? <>
        <div className="mFbScores">{(fbNotes || []).map((n, i) => <div key={i}><small>Monitoria {String(i + 1).padStart(2, '0')}</small><b style={{ color: rate(n)?.color }}>{F(n)}</b></div>)}
          <div className="final"><small>Nota final · {fb.month}</small><b style={{ color: rate(note(solo, fb.month))?.color }}>{F(note(solo, fb.month))}</b><Badge v={note(solo, fb.month)} /></div></div>
        <div className="mFbGrid">
          <div className="pos"><h4>✅ Pontos positivos</h4><ul>{fb.positives.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
          <div className="imp"><h4>⚠️ Oportunidades de melhoria</h4><ul>{fb.improvements.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
          <div className="act"><h4>🎯 Plano de ação</h4>{fb.actions.length ? <ul>{fb.actions.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="mEmpty">Sem plano de ação registrado.</p>}</div>
        </div>{fb.note && <p className="mFbNote">📝 <b>Observação:</b> {fb.note}</p>}</> : <div className="mEmpty">Não há feedback registrado para {solo} {ms.length ? 'nos meses filtrados' : ''}. Os feedbacks existem de julho em diante.</div>}
    </section> : <div className="mHint">💬 Escolha <b>um agente</b> no filtro (ou clique no nome dele na tabela de notas) para ver as notas de cada monitoria e o feedback completo: pontos positivos, oportunidades de melhoria e plano de ação.</div>}
  </div>;
}
