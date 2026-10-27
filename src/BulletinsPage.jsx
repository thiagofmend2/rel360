import React,{useMemo,useState}from'react';
import{Download,ExternalLink,FileText}from'lucide-react';
import{bulletinsData}from'./bulletinsData';
import'./bulletins.css';

export default function BulletinsPage(){
 const[period,setPeriod]=useState('all');
 const[ie,setIe]=useState('all');
 const periods=useMemo(()=>[...new Map(bulletinsData.map(x=>[`${x.year}-${String(x.month).padStart(2,'0')}`,x.period])).entries()].sort((a,b)=>b[0].localeCompare(a[0])),[]);
 const ies=useMemo(()=>[...new Set(bulletinsData.map(x=>x.ie))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[]);
 const filtered=useMemo(()=>bulletinsData.filter(x=>(period==='all'||`${x.year}-${String(x.month).padStart(2,'0')}`===period)&&(ie==='all'||x.ie===ie)).sort((a,b)=>b.year-a.year||b.month-a.month||a.ie.localeCompare(b.ie,'pt-BR')),[period,ie]);
 return <div className="bulletinsPage">
  <section className="bulletinsIntro">
   <div><span>BOLETINS INFORMATIVOS</span><h2>Biblioteca de boletins mensais</h2><p>Selecione a competência e a instituição para visualizar ou baixar os documentos disponíveis.</p></div>
   <div className="bulletinsFilters">
    <label><span>Mês/ano</span><select value={period} onChange={e=>setPeriod(e.target.value)}><option value="all">Todos os períodos</option>{periods.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
    <label><span>IE</span><select value={ie} onChange={e=>setIe(e.target.value)}><option value="all">Todas as IEs</option>{ies.map(value=><option value={value} key={value}>{value}</option>)}</select></label>
   </div>
  </section>
  {filtered.length?<section className="bulletinsList" aria-live="polite">{filtered.map(item=><article className="bulletinRow" key={item.id}>
   <div className="bulletinIcon"><FileText size={22}/></div>
   <div className="bulletinInfo"><strong>{item.ie}</strong><span>Boletim informativo · {item.period}</span></div>
   <div className="bulletinActions"><a href={item.file} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>Visualizar PDF</a><a className="download" href={item.file} download><Download size={16}/>Baixar PDF</a></div>
  </article>)}</section>:<div className="bulletinsEmpty"><FileText size={26}/><b>Nenhum boletim disponível</b><span>Não há documento publicado para os filtros selecionados.</span></div>}
 </div>
}
