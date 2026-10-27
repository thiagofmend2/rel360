import React,{useMemo,useState}from'react';
import{Download,ExternalLink,FileText}from'lucide-react';
import MultiSelectFilter from'./MultiSelectFilter';
import{bulletinsData}from'./bulletinsData';
import'./bulletins.css';

export default function BulletinsPage(){
 const[selectedYears,setSelectedYears]=useState([]);
 const[selectedMonths,setSelectedMonths]=useState([]);
 const[selectedIes,setSelectedIes]=useState([]);
 const years=useMemo(()=>[...new Set(bulletinsData.map(x=>x.year))].sort((a,b)=>b-a),[]);
 const months=useMemo(()=>[...new Map(bulletinsData.map(x=>[x.month,x.period.split('/')[0]])).entries()].sort((a,b)=>a[0]-b[0]).map(([value,label])=>({value,label})),[]);
 const ies=useMemo(()=>[...new Set(bulletinsData.map(x=>x.ie))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[]);
 const hasSelection=selectedYears.length>0||selectedMonths.length>0||selectedIes.length>0;
 const filtered=useMemo(()=>!hasSelection?[]:bulletinsData.filter(x=>(!selectedYears.length||selectedYears.includes(x.year))&&(!selectedMonths.length||selectedMonths.includes(x.month))&&(!selectedIes.length||selectedIes.includes(x.ie))).sort((a,b)=>b.year-a.year||b.month-a.month||a.ie.localeCompare(b.ie,'pt-BR')),[selectedYears,selectedMonths,selectedIes,hasSelection]);
 return <div className="bulletinsPage">
  <section className="bulletinsFilterOnly">
   <div className="bulletinsFilterTitle"><span>BOLETINS INFORMATIVOS</span><h2>Selecione os filtros para consultar</h2><p>Escolha um ou mais anos, meses ou IEs para visualizar os boletins disponíveis.</p></div>
   <div className="bulletinsMultiFilters">
    <MultiSelectFilter label="Ano" options={years} value={selectedYears} onChange={setSelectedYears} allLabel="Todos"/>
    <MultiSelectFilter label="Mês" options={months} value={selectedMonths} onChange={setSelectedMonths} allLabel="Todos"/>
    <MultiSelectFilter label="IE" options={ies} value={selectedIes} onChange={setSelectedIes} allLabel="Todas"/>
   </div>
  </section>
  {!hasSelection?<div className="bulletinsPrompt"><FileText size={26}/><b>Selecione ao menos um filtro</b><span>Os boletins serão exibidos após a seleção de ano, mês ou IE.</span></div>:filtered.length?<section className="bulletinsList" aria-live="polite">{filtered.map(item=><article className="bulletinRow" key={item.id}>
   <div className="bulletinIcon"><FileText size={22}/></div>
   <div className="bulletinInfo"><strong>{item.ie}</strong><span>Boletim informativo · {item.period}</span></div>
   <div className="bulletinActions"><a href={item.file} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>Visualizar PDF</a><a className="download" href={item.file} download><Download size={16}/>Baixar PDF</a></div>
  </article>)}</section>:<div className="bulletinsEmpty"><FileText size={26}/><b>Nenhum boletim disponível</b><span>Não há documento publicado para os filtros selecionados.</span></div>}
 </div>
}
