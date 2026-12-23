import React, { useMemo, useState } from 'react';
import AgentTrend from './AgentTrend';

const F = n => new Intl.NumberFormat('pt-BR').format(n || 0);
const P = n => `${Math.round(n * 100)}%`;
const SHORT = { Folga: 'Folga', 'Férias': 'Férias', Atestado: 'Atest.', 'Ausência': 'Aus.', Curso: 'Curso', Feriado: 'Feriado', Desligado: 'Deslig.' };

// Cor relativa: compara com o maior volume do período
const colorVolume = (v, max) => { if (!v) return 'zero'; const p = max ? v / max : 0; return p >= .67 ? 'green' : p >= .34 ? 'yellow' : 'red'; };
// Cor pela meta diária do agente
const colorMeta = (v, meta) => { if (!v) return 'zero'; if (!meta) return 'zero'; const p = v / meta; return p >= 1 ? 'green' : p >= .7 ? 'yellow' : 'red'; };

export default function PerformanceHistory({ data, months = [], agents = [], selected = [] }) {
  const [mode, setMode] = useState('meta');
  const filtered = useMemo(() => data.filter(x => (!months.length || months.includes(x.month)) && (!agents.length || agents.includes(x.name))), [data, months, agents]);
  const index = useMemo(() => new Map(filtered.map(r => [`${r.name}|${r.date}`, r])), [filtered]);

  if (!filtered.length) return <section className="heatPanel"><h3>Histórico diário por agente</h3><div className="heatEmpty">Não há dados diários para os filtros selecionados.</div></section>;

  const dates = [...new Set(filtered.map(x => x.date))].sort();
  const names = [...new Set(filtered.map(x => x.name))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const byName = names.reduce((acc, n) => { acc[n] = filtered.filter(r => r.name === n); return acc; }, {});
  const metaPct = n => { const rows = byName[n].filter(r => r.total > 0); const goal = rows.reduce((s, r) => s + (r.meta || 0), 0); return goal ? rows.reduce((s, r) => s + r.total, 0) / goal : null; };
  const maps = [['email', 'E-mail'], ['whatsapp', 'WhatsApp'], ['total', 'Consolidado']];

  return <div className="performanceHistory">
    <div className="historyIntro">
      <div>
        <span>Histórico operacional</span>
        <h3>Mapa diário por agente</h3>
        <p>E-mail e WhatsApp: cores comparam os agentes entre si. Consolidado: {mode === 'meta' ? 'cores pela meta diária de cada agente (verde = bateu a meta).' : 'cores comparam os agentes entre si.'} Dias de folga, férias e ausências aparecem em cinza.</p>
      </div>
      <div className="heatLegend">
        <i className="red" />{mode === 'meta' ? '< 70%' : 'Menor'}
        <i className="yellow" />{mode === 'meta' ? '70–99%' : 'Intermediário'}
        <i className="green" />{mode === 'meta' ? '≥ meta' : 'Maior'}
        <i className="off" />Folga / ausência
      </div>
    </div>
    {maps.map(([key, label]) => {
      const max = Math.max(...filtered.map(x => x[key] || 0));
      const isTotal = key === 'total';
      const byMeta = isTotal && mode === 'meta';
      return <section className="heatPanel" key={key}>
        <div className="heatTitle">
          <div><span>MAPA DIÁRIO POR AGENTE</span><h3>{label}</h3></div>
          <div className="heatTitleRight">
            {isTotal && <div className="heatToggle" data-html2canvas-ignore="true">
              <small>Colorir por</small>
              <button className={mode === 'meta' ? 'on' : ''} onClick={() => setMode('meta')}>Meta</button>
              <button className={mode === 'volume' ? 'on' : ''} onClick={() => setMode('volume')}>Volume</button>
            </div>}
            <strong>{F(filtered.reduce((s, x) => s + (x[key] || 0), 0))}<small> atendimentos</small></strong>
          </div>
        </div>
        <div className="heatScroll"><table className="heatTable">
          <thead><tr><th>Agente</th>{dates.map(d => <th key={d}>{d.slice(8, 10)}<small>/{d.slice(5, 7)}</small></th>)}<th className="heatTotalHead">Total<small>{isTotal ? '% da meta' : 'do período'}</small></th></tr></thead>
          <tbody>{names.map(name => {
            const pct = isTotal ? metaPct(name) : null;
            return <tr key={name}><th>{name}</th>
              {dates.map(d => {
                const x = index.get(`${name}|${d}`);
                const v = x?.[key] || 0;
                const br = d.split('-').reverse().join('/');
                if (!x) return <td className="none" key={d} title={`${name} · ${br} · sem registro`}>–</td>;
                if (x?.status && !x.total) return <td className="off" key={d} title={`${name} · ${br} · ${x.status}`}>{SHORT[x.status] || x.status}</td>;
                const cls = byMeta ? colorMeta(v, x?.meta) : colorVolume(v, max);
                const tip = byMeta && x?.meta ? ` · meta ${F(x.meta)} (${P(v / x.meta)})` : '';
                return <td className={cls} key={d} title={`${name} · ${br} · ${F(v)}${tip}`}>{F(v)}</td>;
              })}
              <td className="heatRowTotal">{F(byName[name].reduce((s, r) => s + (r[key] || 0), 0))}{isTotal && pct != null && <small className={pct >= 1 ? 'ok' : pct >= .7 ? 'mid' : 'low'}>{P(pct)}</small>}</td>
            </tr>;
          })}</tbody>
        </table></div>
      </section>;
    })}
    {selected.length > 0 && <AgentTrend data={data} agents={selected} months={months} />}
  </div>;
}
