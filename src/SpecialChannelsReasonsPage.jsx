import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell } from 'recharts';
import { Search } from 'lucide-react';
import MultiSelectFilter from './MultiSelectFilter';
import { specialReasonsData, specialOriginsData } from './specialChannelsReasonsData';
import { specialTabulationData } from './specialTabulationData';
import { special } from './data';
import './contact-reasons.css';
import './special-channels-reasons.css';

// Até outubro/2026: modelo antigo (motivos "[CE] ..." + origem separada).
// A partir de novembro/2026: modelo novo, um chamado por linha com "ÁREA - motivo" e canal.
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const NEW_FROM = 11;
const CHANNELS = ['Reclame Aqui', 'Procon', 'Ouvidoria', 'Chatbot'];
const AREA_NAME = { 'MKT CAMPANHAS': 'Marketing', MKT: 'Marketing', 'CONTEUDOS': 'Conteúdo', 'CONTEUDO': 'Conteúdo', '(NENHUM VALOR)': 'Não informado', 'NAO MAPEADO': 'Não mapeado',
  ABLE: 'Able', IE: 'IE', CE: 'CE', MGM: 'MGM', CRM: 'CRM', 'PUCRS PASS': 'PUCRS Pass', 'NAO ALUNO': 'Não aluno', 'ELOGIO/SUGESTAO': 'Elogio/Sugestão', 'ERRO PAGAMENTO': 'Erro de pagamento', 'FORMACAO GRATUITA': 'Formação gratuita' };
const key = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const areaName = a => AREA_NAME[key(a)] || String(a).toLowerCase().replace(/^./, c => c.toUpperCase());
const PALETTE = ['#2563eb', '#f97316', '#7c3aed', '#0d9488', '#db2777', '#ca8a04', '#dc2626', '#65a30d', '#0891b2', '#9333ea', '#ea580c', '#475569'];
const F = n => Number(Math.round(n || 0)).toLocaleString('pt-BR');
const P = n => `${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const txt = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// base única: {m, ie, canal, area, motivo, v, model}
const OLD = specialReasonsData.map(x => ({ m: x.month, ie: x.ie, canal: null, area: null, motivo: x.reason === '(Nenhum valor)' ? 'Não informado' : x.reason.replace(/^\[CE\]\s*/, ''), desc: x.description, v: x.volume, model: 'old' }));
const OLD_AREA = specialOriginsData.map(x => ({ m: x.month, ie: x.ie, area: areaName(x.origin), v: x.volume }));
const NEW = specialTabulationData.filter(r => r[0] === 2026).map(r => ({ m: r[1], ie: r[2], canal: r[3], area: areaName(r[4]), motivo: r[5] === r[4] ? areaName(r[4]) : r[5], v: r[6], model: 'new' }));
const ALL = [...OLD, ...NEW];

const sum = rows => rows.reduce((s, r) => s + r.v, 0);
const group = (rows, f) => Object.entries(rows.reduce((a, r) => { const k = f(r); a[k] = (a[k] || 0) + r.v; return a; }, {})).map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v);

export default function SpecialChannelsReasonsPage() {
  const monthsAll = [...new Set(ALL.map(x => x.m))].sort((a, b) => a - b);
  const iesAll = [...new Set(ALL.map(x => x.ie))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  // mês em andamento (ex.: dezembro durante dezembro): aparece com *, mas a página abre no último mês fechado
  const now = new Date(), partialM = now.getFullYear() === 2026 && monthsAll.includes(now.getMonth() + 1) ? now.getMonth() + 1 : null;
  const closed = monthsAll.filter(m => m !== partialM);
  const [ms, setMs] = useState([MONTHS[(closed.length ? closed : monthsAll)[(closed.length ? closed : monthsAll).length - 1] - 1]]);
  const [is, setIs] = useState([]), [cs, setCs] = useState([]), [q, setQ] = useState('');

  const months = ms.length ? monthsAll.filter(m => ms.includes(MONTHS[m - 1])) : monthsAll;
  const onlyNew = months.every(m => m >= NEW_FROM), anyNew = months.some(m => m >= NEW_FROM), anyOld = months.some(m => m < NEW_FROM);
  const byIe = r => !is.length || is.includes(r.ie);
  const byCanal = r => !cs.length || r.canal == null || cs.includes(r.canal);
  const rows = useMemo(() => ALL.filter(r => months.includes(r.m) && byIe(r) && byCanal(r)), [ms, is, cs]);
  const areaRows = useMemo(() => [...OLD_AREA.filter(r => months.includes(r.m) && r.m < NEW_FROM && byIe(r)), ...NEW.filter(r => months.includes(r.m) && byIe(r) && byCanal(r))], [ms, is, cs]);
  const total = sum(rows);
  const single = months.length === 1 ? months[0] : null;
  const prevM = single ? monthsAll[monthsAll.indexOf(single) - 1] : null;
  const sameModel = prevM && (prevM >= NEW_FROM) === (single >= NEW_FROM);
  const prevTotal = sameModel && single !== partialM ? sum(ALL.filter(r => r.m === prevM && byIe(r) && byCanal(r))) : 0;

  // cobertura: casos tabulados x volume da Visão Geral (modelo novo, mês fechado)
  const vgIe = n => ({ 'PUCSP Digital': 'PUC-SP', 'Santa Casa Online': 'Santa Casa' })[n] || n.split(' ')[0];
  const vg = onlyNew ? special.filter(x => months.includes(x.month) && (!is.length || is.includes(vgIe(x.institution)))) : [];
  const vgFormal = vg.reduce((a, x) => a + x.ra + x.procon + x.ouv, 0), vgBot = vg.reduce((a, x) => a + x.chatbot, 0);
  const tabFormal = sum(rows.filter(r => r.canal && r.canal !== 'Chatbot')), tabBot = sum(rows.filter(r => r.canal === 'Chatbot'));
  const areas = group(areaRows, r => r.area);
  const MAIN = useMemo(() => group([...OLD_AREA.filter(r => r.m >= 7), ...NEW], r => r.area).filter(a => a.name !== 'Não informado').slice(0, 10).map(a => a.name), []);
  const colorOf = a => MAIN.includes(a) ? PALETTE[MAIN.indexOf(a) % PALETTE.length] : '#94a3b8';
  const main = a => MAIN.includes(a) ? a : 'Outras';
  const areaTotal = sum(areaRows);
  const motivos = group(rows, r => `${r.motivo}|${r.area || ''}|${r.model}`).map(x => { const [name, area, model] = x.name.split('|'); return { name, area, model, v: x.v }; });
  const top = motivos[0];

  // evolução por área: julho em diante (antes disso o modelo antigo não tinha área)
  const evoMonths = monthsAll.filter(m => m >= 7);
  const evoAreas = [...MAIN, 'Não informado', 'Outras'];
  const evolution = evoMonths.map(m => { const r = [...OLD_AREA.filter(x => x.m === m && x.m < NEW_FROM && byIe(x)), ...NEW.filter(x => x.m === m && byIe(x) && byCanal(x))]; const o = { mm: m, m: MONTHS[m - 1].slice(0, 3) + (m === NEW_FROM ? '*' : m === partialM ? '**' : ''), total: sum(r), pad: 1e-3 }; evoAreas.forEach(a => { o[a] = sum(r.filter(x => (a === 'Não informado' ? x.area === a : main(x.area) === a) && !(a === 'Outras' && x.area === 'Não informado'))); }); return o; });

  // canal x área (só modelo novo)
  const newRows = rows.filter(r => r.model === 'new');
  const canalArea = [...group(newRows.filter(r => MAIN.includes(r.area)), r => r.area).map(a => a.name), ...(newRows.some(r => !MAIN.includes(r.area)) ? ['Outras'] : [])];
  const canalMatrix = CHANNELS.filter(c => !cs.length || cs.includes(c)).map(c => ({ c, total: sum(newRows.filter(r => r.canal === c)), vals: canalArea.map(a => sum(newRows.filter(r => r.canal === c && main(r.area) === a))) }));
  const cMax = Math.max(1, ...canalMatrix.flatMap(x => x.vals));

  // perfil IE x área
  const ieList = [...new Set(areaRows.map(r => r.ie))].map(ie => { const r = areaRows.filter(x => x.ie === ie), t = sum(r); return { ie, t, share: Object.fromEntries(group(r, x => x.area).map(a => [a.name, a.v / t * 100])) }; }).sort((a, b) => b.t - a.t);
  const heatAreas = areas.slice(0, 9).map(a => a.name);

  const filtered = motivos.filter(m => !q || txt(`${m.name} ${m.area}`).includes(txt(q)));
  const prevMot = sameModel ? group(ALL.filter(r => r.m === prevM && byIe(r) && byCanal(r)), r => `${r.motivo}|${r.area || ''}|${r.model}`) : [];
  const canalOf = (name, area) => CHANNELS.map(c => sum(newRows.filter(r => r.motivo === name && r.area === area && r.canal === c)));
  const period = single ? MONTHS[single - 1] : `${months.length} meses`;

  return <div className="crPage">
    <div className="crNote">ℹ️ <b>Novo modelo de tabulação a partir de novembro/2026:</b> cada chamado é classificado por <b>área</b> e <b>motivo</b>, com o <b>canal</b> de origem. Até outubro, os motivos seguem o modelo anterior ("[CE] …"), por isso <b>não são comparáveis motivo a motivo</b> com novembro. A comparação entre os modelos é feita pela <b>área</b> (disponível desde julho).</div>

    <div className="crFilters scrFilters">
      <MultiSelectFilter label="Mês" options={monthsAll.map(m => MONTHS[m - 1])} value={ms} onChange={setMs} />
      <MultiSelectFilter label="IE" options={iesAll} value={is} onChange={setIs} allLabel="Todas" />
      {anyNew && <MultiSelectFilter label="Canal" options={CHANNELS} value={cs} onChange={setCs} />}
      {is.length > 0 && <label className="crSearch"><span>Buscar motivo</span><div><Search size={15} /><input placeholder="ex.: prorrogação, certificado…" value={q} onChange={e => setQ(e.target.value)} /></div></label>}
    </div>
    {anyOld && cs.length > 0 && <div className="scrWarn">O filtro de canal vale só para novembro em diante. Os meses do modelo anterior aparecem com todos os canais.</div>}

    <div className="crCards">
      <div><small>Casos tabulados</small><b>{F(total)}</b>{vg.length > 0 && (vgFormal + vgBot) > 0 && <span className="scrCov">{F(tabFormal)} de {F(vgFormal)} reclamações formais ({P(vgFormal ? tabFormal / vgFormal * 100 : 0)}) e {F(tabBot)} de {F(vgBot)} do Chatbot da Visão Geral{cs.length ? ' · todos os canais' : ''}</span>}<span>{prevTotal ? <em className={total >= prevTotal ? 'up' : 'down'}>{total >= prevTotal ? '▲' : '▼'} {P(Math.abs((total - prevTotal) / prevTotal * 100))} vs {MONTHS[prevM - 1]}</em> : `${period}${single && single === partialM ? ' · em andamento' : ''}`}</span></div>
      <div><small>Área com mais casos</small><b className="txt" style={{ color: colorOf(areas[0]?.name) }}>{areas[0]?.name || '—'}</b><span>{areas[0] ? `${F(areas[0].v)} · ${P(areas[0].v / areaTotal * 100)} dos casos` : 'sem área no período'}</span></div>
      <div><small>Motivo nº 1</small><b className="txt">{top?.name || '—'}</b><span>{top ? `${F(top.v)} · ${P(top.v / total * 100)}${top.area ? ` · ${top.area}` : ''}` : ''}</span></div>
      {onlyNew
        ? <div><small>Por canal</small><div className="scrChan">{CHANNELS.map(c => <span key={c}><b>{F(sum(newRows.filter(r => r.canal === c)))}</b>{c}</span>)}</div></div>
        : <div><small>Motivos diferentes</small><b>{motivos.length}</b><span>em {new Set(rows.map(r => r.ie)).size} IE(s)</span></div>}
    </div>

    <div className="crGrid">
      <section className="crPanel">
        <h3>Áreas responsáveis</h3><p>Casos de {period} por área.{anyOld ? ' No modelo anterior, a área vem da aba de origem (disponível desde julho).' : ''}</p>
        {areas.length ? <div style={{ height: Math.max(220, areas.length * 30) }}><ResponsiveContainer><BarChart data={areas} layout="vertical" margin={{ left: 10, right: 80 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide /><YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} />
          <Tooltip formatter={v => [`${F(v)} · ${P(v / areaTotal * 100)}`, 'Casos']} />
          <Bar dataKey="v" radius={[0, 6, 6, 0]} isAnimationActive={false} label={p => { const a = areas[p.index]; return a ? <text x={p.x + p.width + 6} y={p.y + p.height / 2 + 4} fontSize={11} fontWeight={700} fill="#334155">{`${F(a.v)} · ${P(a.v / areaTotal * 100)}`}</text> : null; }}>{areas.map(a => <Cell key={a.name} fill={colorOf(a.name)} />)}</Bar>
        </BarChart></ResponsiveContainer></div> : <div className="crEmpty">Sem área informada nos meses escolhidos (o modelo anterior só tem área a partir de julho).</div>}
      </section>
      <section className="crPanel">
        <h3>Evolução mensal por área</h3><p>Casos por área a cada mês, desde julho. * Novembro inicia o novo modelo de tabulação.{partialM ? ` ** ${MONTHS[partialM - 1]} em andamento.` : ''} Meses do filtro em destaque.</p>
        <div style={{ height: Math.max(220, areas.length * 30) }}><ResponsiveContainer><BarChart data={evolution} margin={{ top: 22, right: 10, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v, n) => n === 'pad' || !v ? [null, null] : [F(v), n]} itemSorter={x => -(x.value || 0)} />
          {evoAreas.map(a => <Bar key={a} dataKey={a} stackId="s" fill={colorOf(a)} isAnimationActive={false}>{evolution.map(e => <Cell key={e.mm} fillOpacity={months.includes(e.mm) ? 1 : .25} />)}</Bar>)}
          <Bar dataKey="pad" stackId="s" fill="transparent" legendType="none" isAnimationActive={false}><LabelList dataKey="total" position="top" formatter={v => v ? F(v) : ''} style={{ fontSize: 10, fontWeight: 700, fill: '#0f172a' }} /></Bar>
        </BarChart></ResponsiveContainer></div>
      </section>
    </div>

    {newRows.length > 0 && <section className="crPanel">
      <h3>Canal × área</h3><p>De onde vêm os casos do novo modelo, por canal. Quanto mais escuro, mais casos.</p>
      <div className="crScroll"><table className="crHeat scrMatrix">
        <thead><tr><th>Canal</th><th>Total</th>{canalArea.map(a => <th key={a}>{a}</th>)}</tr></thead>
        <tbody>{canalMatrix.map(x => <tr key={x.c}><td className="name">{x.c}</td><td className="strong">{F(x.total)}</td>{x.vals.map((v, i) => <td key={i} style={{ background: v ? `color-mix(in srgb, #7c3aed ${10 + 70 * v / cMax}%, white)` : '#fff', color: v / cMax > .55 ? '#fff' : v ? '#0f172a' : '#cbd5e1' }}>{v || '–'}</td>)}</tr>)}</tbody>
      </table></div>
    </section>}

    {is.length !== 1 && ieList.length > 0 && <section className="crPanel">
      <h3>Perfil de cada IE por área</h3><p>Quanto cada área pesa nos casos de cada IE. Clique no nome da IE para ver os motivos.</p>
      <div className="crScroll"><table className="crHeat">
        <thead><tr><th>IE</th><th>Casos</th>{heatAreas.map(a => <th key={a}>{a}</th>)}</tr></thead>
        <tbody>{ieList.map(x => <tr key={x.ie}><td className="name"><button onClick={() => setIs([x.ie])}>{x.ie}</button></td><td className="strong">{F(x.t)}</td>{heatAreas.map(a => { const v = x.share[a] || 0; return <td key={a} style={{ background: v ? `color-mix(in srgb, ${colorOf(a)} ${10 + v * 0.8}%, white)` : '#fff', color: v > 45 ? '#fff' : v ? '#0f172a' : '#cbd5e1' }}>{v ? `${Math.round(v)}%` : '–'}</td>; })}</tr>)}</tbody>
      </table></div>
    </section>}

    {!is.length && <div className="crHint">🔎 Escolha <b>uma ou mais IEs</b> no filtro acima (ou clique no nome de uma IE no mapa) para ver o ranking completo dos motivos{anyNew ? ', com o canal de cada caso' : ''}.</div>}

    {is.length > 0 && <section className="crPanel">
      <h3>Ranking de motivos</h3><p>Motivos de {period}{is.length ? ` · ${is.join(', ')}` : ''}.{sameModel ? '' : prevM ? ` A variação não aparece porque ${MONTHS[prevM - 1].toLowerCase()} usa o modelo anterior.` : ''}</p>
      <div className="crScroll"><table className="crTable">
        <thead><tr><th>#</th><th>Motivo</th><th>Área</th><th>Casos</th><th>% do total</th>{sameModel && <th>vs {MONTHS[prevM - 1].slice(0, 3)}</th>}{anyNew && CHANNELS.map(c => <th key={c} className="scrC">{c === 'Reclame Aqui' ? 'RA' : c}</th>)}</tr></thead>
        <tbody>{filtered.map((m, i) => { const p = prevMot.find(x => x.name === `${m.name}|${m.area}|${m.model}`)?.v; const d = m.model === 'old' ? OLD.find(o => o.motivo === m.name && o.desc)?.desc : null; return <tr key={m.name + m.area + m.model}>
          <td className="pos">{i + 1}</td>
          <td className="name"><b>{m.name}</b>{d && <small>{d}</small>}{m.model === 'old' && anyNew && <small>modelo anterior</small>}</td>
          <td>{m.area ? <span className="crTag" style={{ '--c': colorOf(m.area) }}>{m.area}</span> : <span className="scrDim">—</span>}</td>
          <td className="num strong">{F(m.v)}</td>
          <td className="num"><div className="crShare"><i style={{ width: `${Math.max(m.v / total * 100, 1)}%`, background: m.area ? colorOf(m.area) : '#94a3b8' }} /><span>{P(m.v / total * 100)}</span></div></td>
          {sameModel && <td className={`num ${p ? (m.v >= p ? 'up' : 'down') : 'new'}`}>{p ? `${m.v >= p ? '▲' : '▼'} ${P(Math.abs((m.v - p) / p * 100))}` : 'novo'}</td>}
          {anyNew && canalOf(m.name, m.area).map((v, j) => <td key={j} className="num scrC">{m.model === 'new' && v ? v : ''}</td>)}
        </tr>; })}</tbody>
      </table></div>
      {!filtered.length && <div className="crEmpty">Nenhum motivo encontrado.</div>}
    </section>}
  </div>;
}
