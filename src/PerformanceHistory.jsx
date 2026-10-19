import React from 'react';
const F=n=>new Intl.NumberFormat('pt-BR').format(n||0);
const color=(v,max)=>{if(!v)return 'zero';const p=max?v/max:0;return p>=.67?'green':p>=.34?'yellow':'red'};
export default function PerformanceHistory({data,months=[],agents=[]}){
 const filtered=data.filter(x=>(!months.length||months.includes(x.month))&&(!agents.length||agents.includes(x.name)));
 if(!filtered.length)return <section className="heatPanel"><h3>Histórico diário por agente</h3><div className="heatEmpty">Não há dados diários para os filtros selecionados.</div></section>;
 const dates=[...new Set(filtered.map(x=>x.date))].sort();
 const names=[...new Set(filtered.map(x=>x.name))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const maps=[['email','E-mail'],['whatsapp','WhatsApp'],['total','Consolidado']];
 return <div className="performanceHistory"><div className="historyIntro"><div><span>Histórico operacional</span><h3>Mapa diário por agente</h3><p>Volumes por dia com escala de desenvolvimento: vermelho para menor volume, amarelo para intermediário e verde para maior volume.</p></div><div className="heatLegend"><i className="red"/>Menor<i className="yellow"/>Intermediário<i className="green"/>Maior</div></div>{maps.map(([key,label])=>{const max=Math.max(...filtered.map(x=>x[key]||0));return <section className="heatPanel" key={key}><div className="heatTitle"><div><span>MAPA DIÁRIO POR AGENTE</span><h3>{label}</h3></div><strong>{F(filtered.reduce((s,x)=>s+(x[key]||0),0))}<small> atendimentos</small></strong></div><div className="heatScroll"><table className="heatTable"><thead><tr><th>Agente</th>{dates.map(d=><th key={d}>{d.slice(8,10)}<small>/{d.slice(5,7)}</small></th>)}<th className="heatTotalHead">Total<small>do período</small></th></tr></thead><tbody>{names.map(name=><tr key={name}><th>{name}</th>{dates.map(d=>{const x=filtered.find(r=>r.name===name&&r.date===d);const v=x?.[key]||0;return <td className={color(v,max)} key={d} title={`${name} · ${d.split('-').reverse().join('/')} · ${F(v)}`}>{F(v)}</td>})}<td className="heatRowTotal">{F(filtered.filter(r=>r.name===name).reduce((sum,r)=>sum+(r[key]||0),0))}</td></tr>)}</tbody></table></div></section>})}</div>
}
