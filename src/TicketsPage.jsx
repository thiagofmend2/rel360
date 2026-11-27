import React, { useMemo, useState } from "react";
import "./tickets-page.css";
import { ticketsData } from "./ticketsData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell, LabelList } from "recharts";

const fmt = (n) => new Intl.NumberFormat("pt-BR").format(n || 0);
const pct = (n, total) => total ? `${((n / total) * 100).toFixed(1).replace(".", ",")}%` : "0,0%";
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const OPEN = ["Aguardando suporte", "Em andamento", "Aguardando solicitante"];
const SIT = { Resolvido: "Resolvido", Cancelado: "Cancelado" };
const situacao = (s) => SIT[s] || "Em aberto";
const AGE = [["Até 7 dias", 0, 7], ["8 a 30 dias", 8, 30], ["31 a 90 dias", 31, 90], ["91 a 180 dias", 91, 180], ["Mais de 180 dias", 181, 99999]];
const AGE_COLORS = ["#fcd34d", "#fb923c", "#f97316", "#ea580c", "#b91c1c"];
const toDate = (s) => { const [d, m, y] = s.split("/").map(Number); return new Date(y, m - 1, d); };
const days = (a, b) => Math.round((b - a) / 86400000);

function Multi({ id, label, options, value, setValue, formatOption = (v) => v, openId, setOpenId }) {
  const open = openId === id;
  const toggle = (item) => setValue(value.includes(item) ? value.filter((v) => v !== item) : [...value, item]);
  const summary = !value.length ? "Todos" : value.length === 1 ? formatOption(value[0]) : `${value.length} selecionados`;
  return <div className="tkMulti">
    <label>{label}</label>
    <button type="button" className="tkMultiButton" onClick={() => setOpenId(open ? null : id)}>{summary}<span>⌄</span></button>
    {open && <div className="tkDrop">
      <button type="button" className="tkAll" onClick={() => setValue([])}>Todos</button>
      {options.map((item) => <label key={item}><input type="checkbox" checked={value.includes(item)} onChange={() => toggle(item)} />{formatOption(item)}</label>)}
    </div>}
  </div>;
}

const rank = (rows, key) => Object.entries(rows.reduce((acc, row) => { const n = row[key] || "Não informado"; acc[n] = (acc[n] || 0) + 1; return acc; }, {}))
  .map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

function Rank({ data, color, limit = 10, total }) {
  const shown = data.slice(0, limit);
  return <div style={{ height: Math.max(220, shown.length * 34) }}><ResponsiveContainer>
    <BarChart data={shown} layout="vertical" margin={{ left: 8, right: 90, top: 4, bottom: 4 }}>
      <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide />
      <YAxis type="category" dataKey="name" width={260} tick={{ fontSize: 11 }} />
      <Tooltip formatter={(v) => [fmt(v), "Chamados"]} />
      <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]}><LabelList dataKey="value" position="right" formatter={(v) => total ? `${fmt(v)} · ${pct(v, total)}` : fmt(v)} style={{ fontSize: 11, fill: "#334155" }} /></Bar>
    </BarChart>
  </ResponsiveContainer></div>;
}

export default function TicketsPage() {
  const [years, setYears] = useState([]);
  const [months, setMonths] = useState([]);
  const [ies, setIes] = useState([]);
  const [cats, setCats] = useState([]);
  const [agents, setAgents] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [openFilter, setOpenFilter] = useState(null);

  // data de referência = último chamado registrado na planilha
  const data = useMemo(() => {
    const rows = ticketsData.filter((x) => x.ies && x.ies !== "Não informado").map((x) => ({ ...x, ano: String(x.ano), mm: String(x.mesNum).padStart(2, "0"), dt: toDate(x.data), sit: situacao(x.status) }));
    return rows;
  }, []);
  const refDate = useMemo(() => new Date(Math.max(...data.map((x) => x.dt))), [data]);

  const options = (key, src = data) => [...new Set(src.map((x) => x[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "pt-BR", { numeric: true }));
  const monthOptions = useMemo(() => options("mm", years.length ? data.filter((x) => years.includes(x.ano)) : data), [data, years]);

  const base = (skip) => data.filter((x) =>
    (skip === "periodo" || ((!years.length || years.includes(x.ano)) && (!months.length || months.includes(x.mm)))) &&
    (!ies.length || ies.includes(x.ies)) && (!cats.length || cats.includes(x.categoria)) &&
    (!agents.length || agents.includes(x.colaborador)) && (!statuses.length || statuses.includes(x.status)));
  const rows = useMemo(() => base(), [data, years, months, ies, cats, agents, statuses]);
  const allPeriod = useMemo(() => base("periodo"), [data, ies, cats, agents, statuses]);   // para a evolução mensal (todos os meses)

  const total = rows.length;
  const solved = rows.filter((x) => x.sit === "Resolvido").length;
  const canceled = rows.filter((x) => x.sit === "Cancelado").length;
  const openRows = rows.filter((x) => x.sit === "Em aberto").map((x) => ({ ...x, age: days(x.dt, refDate) }));
  const old30 = openRows.filter((x) => x.age > 30).length;

  // variação vs mês anterior (quando um único mês/ano está filtrado)
  let delta = null;
  if (years.length === 1 && months.length === 1) {
    let y = Number(years[0]), m = Number(months[0]) - 1; if (m === 0) { m = 12; y -= 1; }
    const prev = allPeriod.filter((x) => x.ano === String(y) && x.mesNum === m).length;
    if (prev) delta = { v: (total - prev) / prev, label: `vs ${MONTHS[m - 1]}` };
  }

  // evolução mensal por situação
  const monthKeys = [...new Set(allPeriod.map((x) => x.mes))].sort((a, b) => a.slice(3).localeCompare(b.slice(3)) || a.slice(0, 2).localeCompare(b.slice(0, 2)));
  const selectedMonth = (k) => (!years.length || years.includes(k.slice(3))) && (!months.length || months.includes(k.slice(0, 2)));
  const evolution = monthKeys.map((k) => { const r = allPeriod.filter((x) => x.mes === k); return { k, mes: `${MONTHS[Number(k.slice(0, 2)) - 1].slice(0, 3)}/${k.slice(5)}`, Resolvido: r.filter((x) => x.sit === "Resolvido").length, "Em aberto": r.filter((x) => x.sit === "Em aberto").length, Cancelado: r.filter((x) => x.sit === "Cancelado").length, total: r.length }; });

  const aging = AGE.map(([name, a, b], i) => ({ name, value: openRows.filter((x) => x.age >= a && x.age <= b).length, color: AGE_COLORS[i] }));
  const byCat = rank(rows, "categoria");
  const bySubject = rank(rows, "assunto");
  const byAgent = rank(rows, "colaborador");
  const byCourse = rank(rows, "curso").filter((x) => x.name !== "Não informado");

  // tabela por IE
  const ieNames = options("ies", rows);
  const ieTable = ieNames.map((ie) => {
    const r = rows.filter((x) => x.ies === ie), o = openRows.filter((x) => x.ies === ie);
    return { ie, total: r.length, solved: r.filter((x) => x.sit === "Resolvido").length, open: o.length, old: o.filter((x) => x.age > 30).length, oldest: o.length ? Math.max(...o.map((x) => x.age)) : null, cat: rank(r, "categoria")[0]?.name };
  }).sort((a, b) => b.total - a.total);

  // mapa IE x categoria
  const catNames = byCat.map((x) => x.name);
  const heat = ieTable.map((t) => ({ ie: t.ie, vals: catNames.map((c) => rows.filter((x) => x.ies === t.ie && x.categoria === c).length) }));
  const heatMax = Math.max(1, ...heat.flatMap((h) => h.vals));

  const oldestOpen = [...openRows].sort((a, b) => b.age - a.age).slice(0, 10);

  // leitura gerencial
  const topIe = ieTable[0], topCat = byCat[0];
  const oldIe = [...ieTable].sort((a, b) => b.old - a.old)[0];
  const peak = [...evolution].filter((e) => selectedMonth(e.k)).sort((a, b) => b.total - a.total)[0];
  const refBR = refDate.toLocaleDateString("pt-BR");

  const F = { openId: openFilter, setOpenId: setOpenFilter };
  return <div className="ticketsPage" onClick={(e) => { if (!e.target.closest(".tkMulti")) setOpenFilter(null); }}>
    <div className="ticketsFilters six">
      <Multi id="ano" label="Ano" options={options("ano")} value={years} setValue={(v) => { setYears(v); setMonths([]); }} {...F} />
      <Multi id="mes" label="Mês" options={monthOptions} value={months} setValue={setMonths} formatOption={(m) => MONTHS[Number(m) - 1]} {...F} />
      <Multi id="ie" label="IE" options={options("ies")} value={ies} setValue={setIes} {...F} />
      <Multi id="cat" label="Categoria" options={options("categoria")} value={cats} setValue={setCats} {...F} />
      <Multi id="colaborador" label="Colaborador" options={options("colaborador")} value={agents} setValue={setAgents} {...F} />
      <Multi id="status" label="Status" options={options("status")} value={statuses} setValue={setStatuses} {...F} />
    </div>

    <div className="tkCards five">
      <div><small>Total de chamados</small><b>{fmt(total)}</b><span>{delta ? <em className={delta.v > 0 ? "bad" : "good"}>{delta.v > 0 ? "▲" : "▼"} {pct(Math.abs(delta.v), 1)} {delta.label}</em> : "Período filtrado"}</span></div>
      <div className="ok"><small>Resolvidos</small><b>{pct(solved, total)}</b><span>{fmt(solved)} chamados</span></div>
      <div className="warn"><small>Em aberto</small><b>{fmt(openRows.length)}</b><span>{pct(openRows.length, total)} · aguardando suporte, em andamento ou solicitante</span></div>
      <div className="crit"><small>Em aberto há mais de 30 dias</small><b>{fmt(old30)}</b><span>{pct(old30, openRows.length)} dos chamados em aberto</span></div>
      <div className="mute"><small>Cancelados</small><b>{fmt(canceled)}</b><span>{pct(canceled, total)} do total</span></div>
    </div>

    <section>
      <h3>Evolução mensal por situação</h3>
      <p>Chamados abertos em cada mês e a situação atual deles. A parte laranja mostra o que ainda não foi resolvido.{(years.length || months.length) ? " Meses do filtro em destaque." : ""}</p>
      <div className="tkLine"><ResponsiveContainer>
        <BarChart data={evolution} margin={{ top: 26, right: 20, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} />
          <Tooltip formatter={(v, n) => [fmt(v), n]} /><Legend />
          {[["Resolvido", "#16a34a"], ["Em aberto", "#f97316"], ["Cancelado", "#94a3b8"]].map(([k, c], i, arr) =>
            <Bar key={k} dataKey={k} stackId="s" fill={c} radius={i === arr.length - 1 ? [4, 4, 0, 0] : 0}>
              {evolution.map((e) => <Cell key={e.k} fillOpacity={selectedMonth(e.k) ? 1 : .25} />)}
              {i === arr.length - 1 && <LabelList dataKey="total" position="top" formatter={fmt} style={{ fontSize: 10, fontWeight: 700, fill: "#0f172a" }} />}
            </Bar>)}
        </BarChart>
      </ResponsiveContainer></div>
    </section>

    <div className="tkGrid">
      <section>
        <h3>Chamados em aberto por tempo</h3>
        <p>Há quanto tempo os {fmt(openRows.length)} chamados em aberto estão esperando, contando até {refBR} (último registro da planilha).</p>
        <div style={{ height: 260 }}><ResponsiveContainer>
          <BarChart data={aging} margin={{ top: 24, right: 10, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} />
            <Tooltip formatter={(v) => [fmt(v), "Chamados"]} />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>{aging.map((a) => <Cell key={a.name} fill={a.color} />)}<LabelList dataKey="value" position="top" formatter={(v) => v ? `${fmt(v)} · ${pct(v, openRows.length)}` : ""} style={{ fontSize: 11, fontWeight: 700, fill: "#0f172a" }} /></Bar>
          </BarChart>
        </ResponsiveContainer></div>
      </section>
      <section>
        <h3>Categorias de assunto</h3>
        <p>Os assuntos registrados agrupados por tema.</p>
        <Rank data={byCat} color="#2563eb" limit={12} total={total} />
      </section>
    </div>

    <section className="tkTableSection">
      <h3>Chamados por IE</h3>
      <p>"Em aberto" soma aguardando suporte, em andamento e aguardando solicitante. "Mais antigo" é o chamado em aberto há mais tempo.</p>
      <div className="tkScroll"><table className="tkTable">
        <thead><tr><th>IE</th><th>Chamados</th><th>% do total</th><th>Resolvidos</th><th>Em aberto</th><th>+30 dias</th><th>Mais antigo</th><th className="left">Principal categoria</th></tr></thead>
        <tbody>{ieTable.map((t) => <tr key={t.ie}>
          <td className="name">{t.ie}</td><td>{fmt(t.total)}</td>
          <td><div className="tkShare"><i style={{ width: `${Math.max(t.total / total * 100, 1)}%` }} /><span>{pct(t.total, total)}</span></div></td>
          <td>{pct(t.solved, t.total)}</td><td>{fmt(t.open)}</td>
          <td className={t.old ? "crit" : ""}>{fmt(t.old)}</td>
          <td>{t.oldest == null ? "—" : `${fmt(t.oldest)} dias`}</td><td className="left">{t.cat}</td>
        </tr>)}</tbody>
        <tfoot><tr><td className="name">Total</td><td>{fmt(total)}</td><td>100%</td><td>{pct(solved, total)}</td><td>{fmt(openRows.length)}</td><td>{fmt(old30)}</td><td>{oldestOpen[0] ? `${fmt(oldestOpen[0].age)} dias` : "—"}</td><td /></tr></tfoot>
      </table></div>
    </section>

    <section className="tkTableSection">
      <h3>Categoria por IE</h3>
      <p>Quantidade de chamados de cada tema em cada IE. Quanto mais escuro, mais chamados.</p>
      <div className="tkScroll"><table className="tkTable tkHeat">
        <thead><tr><th>IE</th>{catNames.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{heat.map((h) => <tr key={h.ie}><td className="name">{h.ie}</td>{h.vals.map((v, i) => <td key={i} style={{ background: v ? `rgba(37,99,235,${.08 + .72 * v / heatMax})` : "#fff", color: v / heatMax > .55 ? "#fff" : v ? "#0f172a" : "#cbd5e1" }}>{v ? fmt(v) : "–"}</td>)}</tr>)}</tbody>
      </table></div>
    </section>

    <div className="tkGrid">
      <section><h3>Principais assuntos</h3><p>Os 10 assuntos mais registrados no período.</p><Rank data={bySubject} color="#f97316" total={total} /></section>
      <section><h3>Colaboradores que mais abriram chamados</h3><p>Quem registrou os chamados no período.</p><Rank data={byAgent} color="#16a34a" /></section>
    </div>

    <section><h3>Cursos mais impactados</h3><p>Os 10 cursos com mais chamados, sem contar os chamados sem curso informado.</p><Rank data={byCourse} color="#db2777" /></section>
      <section className="tkTableSection">
        <h3>Chamados em aberto mais antigos</h3>
        <p>Bons candidatos para cobrar retorno do suporte.</p>
        <div className="tkScroll"><table className="tkTable compact">
          <thead><tr><th>Chamado</th><th>Aberto em</th><th>IE</th><th>Assunto</th><th>Status</th><th>Dias</th></tr></thead>
          <tbody>{oldestOpen.map((x) => <tr key={x.chamado}><td className="name">{x.chamado}</td><td>{x.data}</td><td className="left">{x.ies}</td><td className="left wrap">{x.assunto}</td><td className="left">{x.status}</td><td className="crit">{fmt(x.age)}</td></tr>)}</tbody>
        </table></div>
        {!oldestOpen.length && <div className="tkEmpty">Nenhum chamado em aberto nos filtros selecionados.</div>}
      </section>

    {total > 0 && <section><h3>Leitura gerencial</h3><div className="tkInsights">
      <div><b>IE com mais chamados</b><span>{topIe ? `${topIe.ie}: ${fmt(topIe.total)} chamados (${pct(topIe.total, total)}), ${pct(topIe.solved, topIe.total)} resolvidos.` : "Sem dados"}</span></div>
      <div><b>Tema mais recorrente</b><span>{topCat ? `${topCat.name}: ${fmt(topCat.value)} chamados (${pct(topCat.value, total)}). Assunto mais citado: ${bySubject[0]?.name}.` : "Sem dados"}</span></div>
      <div><b>Backlog</b><span>{openRows.length ? `${fmt(openRows.length)} em aberto, ${fmt(old30)} há mais de 30 dias.${oldIe?.old ? ` ${oldIe.ie} concentra ${fmt(oldIe.old)} desses.` : ""}` : "Nenhum chamado em aberto."}</span></div>
      <div><b>Pico do período</b><span>{peak ? `${peak.mes}, com ${fmt(peak.total)} chamados abertos.` : "Sem dados"}</span></div>
    </div></section>}
    {!total && <div className="tkDetailNotice"><b>Sem chamados</b><span>Não há chamados para os filtros selecionados.</span></div>}
  </div>;
}
