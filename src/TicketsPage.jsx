// BUILD: MESES_UNICOS_E_IES_FORMATADAS_V3
import React, { useEffect, useMemo, useState } from "react";
import "./tickets-page.css";
import { ticketsData } from "./ticketsData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from "recharts";

const fmt = (n) => new Intl.NumberFormat("pt-BR").format(n || 0);
const pct = (n, total) => total ? `${((n / total) * 100).toFixed(1).replace(".", ",")}%` : "0,0%";
const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const monthNumber = (value) => String(value || "").slice(0, 2).padStart(2, "0");
const monthYear = (value) => String(value || "").slice(-4);
const monthName = (value) => MONTHS[Math.max(0, Number(monthNumber(value)) - 1)] || value;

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

const rank = (rows, key) => Object.entries(rows.reduce((acc, row) => {
  const name = row[key] || "Não informado";
  acc[name] = (acc[name] || 0) + 1;
  return acc;
}, {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

function Rank({ data, color, limit = 10 }) {
  const shown = data.slice(0, limit);
  return <div style={{ height: Math.max(260, shown.length * 38) }}><ResponsiveContainer>
    <BarChart data={shown} layout="vertical" margin={{ left: 8, right: 68, top: 4, bottom: 4 }}>
      <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" hide />
      <YAxis type="category" dataKey="name" width={165} tick={{ fontSize: 11 }} />
      <Tooltip formatter={(v) => fmt(v)} />
      <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} label={{ position: "right", formatter: fmt, fontSize: 11 }} />
    </BarChart>
  </ResponsiveContainer></div>;
}

export default function TicketsPage() {
  const [years, setYears] = useState([]);
  const [months, setMonths] = useState([]);
  const [ies, setIes] = useState([]);
  const [agents, setAgents] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [openFilter, setOpenFilter] = useState(null);

  const normalizeIe = (value) => {
    const raw = String(value || "").trim();
    if (!raw || /^\d+$/.test(raw)) return null;
    const key = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const map = {
      "faap": "FAAP Online",
      "faap online": "FAAP Online",
      "fia": "FIA Online",
      "fia online": "FIA Online",
      "fsl": "FSL Digital",
      "fsl digital": "FSL Digital",
      "impacta": "Impacta Digital",
      "impacta digital": "Impacta Digital",
      "puc-sp": "PUC-SP Digital",
      "puc-sp digital": "PUC-SP Digital",
      "pucsp": "PUC-SP Digital",
      "pucsp digital": "PUC-SP Digital",
      "pucrs": "PUCRS Online",
      "pucrs online": "PUCRS Online",
      "santa casa": "Santa Casa",
      "sirio": "FSL Digital",
      "sirio-libanes": "FSL Digital",
      "unesc": "UNESC Digital",
      "unesc digital": "UNESC Digital",
      "uninassau": "UNINASSAU Digital",
      "uninassau digital": "UNINASSAU Digital"
    };
    return map[key] || null;
  };

  const data = useMemo(() => ticketsData.map((x) => ({
    ...x,
    ano: String(x.ano),
    mes: String(x.mes),
    mesNumero: monthNumber(x.mes),
    ies: normalizeIe(x.ies),
    colaborador: String(x.colaborador || "Não informado").trim()
  })).filter((x) => x.ies), []);

  const options = (key) => [...new Set(data.map((x) => x[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "pt-BR", { numeric: true }));
  const yearOptions = options("ano");

  // O filtro de mês passa a usar somente o número do mês. Assim, após escolher
  // um ano, Setembro/Outubro/etc. aparecem apenas uma vez.
  const monthOptions = useMemo(() => {
    const source = years.length ? data.filter((x) => years.includes(x.ano)) : data;
    return [...new Set(source.map((x) => x.mesNumero).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
  }, [data, years]);

  useEffect(() => {
    setMonths((current) => current.filter((month) => monthOptions.includes(month)));
  }, [monthOptions]);

  const detailReady = ies.length === 1 && years.length > 0 && months.length > 0;
  const rows = useMemo(() => data.filter((x) =>
    (!years.length || years.includes(x.ano)) &&
    (!months.length || months.includes(x.mesNumero)) &&
    (!ies.length || ies.includes(x.ies)) &&
    (!agents.length || agents.includes(x.colaborador)) &&
    (!statuses.length || statuses.includes(x.status))
  ), [data, years, months, ies, agents, statuses]);

  const total = rows.length;
  const byStatus = rank(rows, "status");
  const solved = rows.filter((x) => String(x.status).toLowerCase() === "resolvido").length;
  const byIe = rank(rows, "ies");
  const bySubject = rank(rows, "assunto");
  const byAgent = rank(rows, "colaborador");
  const byCourse = rank(rows, "curso").filter((x) => x.name !== "Não informado");
  const byClass = rank(rows, "turma").filter((x) => x.name !== "Não informado");

  const evolutionMonths = [...new Set(rows.map((x) => x.mes))].sort((a, b) => Number(monthYear(a)) - Number(monthYear(b)) || Number(monthNumber(a)) - Number(monthNumber(b)));
  const evolution = evolutionMonths.map((mes) => ({ mes: `${monthName(mes).slice(0, 3)}/${monthYear(mes)}`, chamados: rows.filter((x) => x.mes === mes).length }));

  return <div className="ticketsPage">
    <div className="ticketsFilters compact">
      <Multi id="ano" label="Ano" options={yearOptions} value={years} setValue={setYears} openId={openFilter} setOpenId={setOpenFilter} />
      <Multi id="mes" label="Mês" options={monthOptions} value={months} setValue={setMonths} formatOption={monthName} openId={openFilter} setOpenId={setOpenFilter} />
      <Multi id="ie" label="IE" options={options("ies")} value={ies} setValue={setIes} openId={openFilter} setOpenId={setOpenFilter} />
      <Multi id="colaborador" label="Colaborador" options={options("colaborador")} value={agents} setValue={setAgents} openId={openFilter} setOpenId={setOpenFilter} />
      <Multi id="status" label="Status" options={options("status")} value={statuses} setValue={setStatuses} openId={openFilter} setOpenId={setOpenFilter} />
    </div>
    <div className="tkCards">
      <div><small>Total de chamados</small><b>{fmt(total)}</b><span>Período filtrado</span></div>
      <div><small>Resolvidos</small><b>{pct(solved, total)}</b><span>{fmt(solved)} chamados</span></div>
      <div><small>Não resolvidos</small><b>{pct(total - solved, total)}</b><span>{fmt(total - solved)} chamados</span></div>
      <div><small>IES com registros</small><b>{byIe.length}</b><span>Na seleção atual</span></div>
    </div>
    <section><h3>Evolução mensal de chamados abertos</h3><p>Consolidado mensal conforme os filtros selecionados.</p><div className="tkLine"><ResponsiveContainer>
      <LineChart data={evolution} margin={{ top: 24, right: 30, left: 4, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" /><YAxis allowDecimals={false} /><Tooltip formatter={(v) => fmt(v)} /><Legend /><Line type="monotone" dataKey="chamados" name="Chamados" stroke="#f97316" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} label={{ position: "top", formatter: fmt, fontSize: 10 }} /></LineChart>
    </ResponsiveContainer></div></section>
    {detailReady ? <><div className="tkGrid">
      <section><h3>Status dos chamados</h3><Rank data={byStatus} color="#2563eb" limit={8} /></section>
      <section><h3>Principais assuntos</h3><Rank data={bySubject} color="#f97316" /></section>
      <section><h3>Colaboradores que mais abriram chamados</h3><Rank data={byAgent} color="#16a34a" /></section>
      <section><h3>Cursos mais impactados</h3><Rank data={byCourse} color="#db2777" /></section>
      <section><h3>Turmas mais impactadas</h3><Rank data={byClass} color="#0891b2" /></section>
    </div><section><h3>Leitura gerencial</h3><div className="tkInsights">
      <div><b>IE selecionada</b><span>{ies[0]}: {fmt(total)} chamados</span></div>
      <div><b>Assunto mais recorrente</b><span>{bySubject[0] ? `${bySubject[0].name}: ${fmt(bySubject[0].value)} chamados (${pct(bySubject[0].value, total)})` : "Sem dados"}</span></div>
      <div><b>Curso mais impactado</b><span>{byCourse[0] ? `${byCourse[0].name}: ${fmt(byCourse[0].value)} chamados` : "Sem dados"}</span></div>
    </div></section></> : <div className="tkDetailNotice"><b>Detalhamento por IE</b><span>Selecione uma IE, um ano e pelo menos um mês para exibir status, assuntos, colaboradores, cursos, turmas e leitura gerencial.</span></div>}
  </div>;
}
