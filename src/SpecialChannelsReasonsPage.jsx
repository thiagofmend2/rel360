import React,{useMemo,useState}from'react';
import{BarChart,Bar,LineChart,Line,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer,Legend}from'recharts';
import MultiSelectFilter from'./MultiSelectFilter';
import{specialReasonsData,specialOriginsData}from'./specialChannelsReasonsData';
import'./special-channels-reasons.css';

const monthNames=['','Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const F=n=>new Intl.NumberFormat('pt-BR').format(n||0);
const cleanReason=s=>s==='(Nenhum valor)'?'Não classificado':s.replace(/^\[CE\]\s*/,'');
const aggregate=(rows,key)=>Object.values(rows.reduce((acc,row)=>{const name=row[key];acc[name]??={name,volume:0};acc[name].volume+=row.volume;return acc},{})).sort((a,b)=>b.volume-a.volume);
const Selection=({label,options,value,onChange,allLabel})=><MultiSelectFilter label={label} options={options} value={value} onChange={onChange} allLabel={allLabel}/>;
const Card=({label,value,detail})=><div className="scrCard"><span>{label}</span><b>{value}</b><small>{detail}</small></div>;
const Panel=({title,sub,children,className=''})=><section className={`scrPanel ${className}`}><div className="scrPanelHead"><div><h3>{title}</h3>{sub&&<p>{sub}</p>}</div></div>{children}</section>;

export default function SpecialChannelsReasonsPage(){
 const months=useMemo(()=>[...new Set([...specialReasonsData,...specialOriginsData].map(x=>x.month))].sort((a,b)=>a-b),[]);
 const ies=useMemo(()=>[...new Set([...specialReasonsData,...specialOriginsData].map(x=>x.ie))].sort(),[]);
 const[selectedMonths,setSelectedMonths]=useState([]),[selectedIes,setSelectedIes]=useState([]);
 const reasonRows=useMemo(()=>specialReasonsData.filter(x=>(!selectedMonths.length||selectedMonths.includes(x.month))&&(!selectedIes.length||selectedIes.includes(x.ie))),[selectedMonths,selectedIes]);
 const originRows=useMemo(()=>specialOriginsData.filter(x=>(!selectedMonths.length||selectedMonths.includes(x.month))&&(!selectedIes.length||selectedIes.includes(x.ie))),[selectedMonths,selectedIes]);
 const reasons=useMemo(()=>aggregate(reasonRows.map(x=>({...x,reason:cleanReason(x.reason)})),'reason'),[reasonRows]);
 const origins=useMemo(()=>aggregate(originRows.map(x=>({...x,origin:x.origin==='(Nenhum valor)'?'Não classificado':x.origin})),'origin'),[originRows]);
 const totalReasons=reasonRows.reduce((s,x)=>s+x.volume,0),totalOrigins=originRows.reduce((s,x)=>s+x.volume,0);
 const noClass=reasonRows.filter(x=>x.reason==='(Nenhum valor)').reduce((s,x)=>s+x.volume,0);
 const timeline=months.filter(m=>!selectedMonths.length||selectedMonths.includes(m)).map(m=>({name:monthNames[m].slice(0,3),motivos:specialReasonsData.filter(x=>x.month===m&&(!selectedIes.length||selectedIes.includes(x.ie))).reduce((s,x)=>s+x.volume,0),origens:specialOriginsData.filter(x=>x.month===m&&(!selectedIes.length||selectedIes.includes(x.ie))).reduce((s,x)=>s+x.volume,0)}));
 const byIe=aggregate(reasonRows,'ie');
 const singleIe=selectedIes.length===1;
 const period=!selectedMonths.length?'Todos os meses':selectedMonths.length===1?monthNames[selectedMonths[0]]:`${selectedMonths.length} meses`;
 const ieLabel=!selectedIes.length?'Todas as IEs':selectedIes.length===1?selectedIes[0]:`${selectedIes.length} IEs`;
 return <div className="specialReasonsPage">
  <div className="scrHero"><div><span>CANAIS ESPECIAIS</span><h2>Motivos e origem das reclamações</h2><p>Visão consolidada dos motivos registrados e das áreas de origem, com detalhamento por mês e instituição.</p></div><div className="scrFilters"><Selection label="Mês" options={months.map(m=>({value:m,label:monthNames[m]}))} value={selectedMonths} onChange={setSelectedMonths} allLabel="Todos"/><Selection label="IE" options={ies} value={selectedIes} onChange={setSelectedIes} allLabel="Todas"/></div></div>
  <div className="scrScope">Exibindo <b>{period}</b> · <b>{ieLabel}</b></div>
  <div className="scrCards"><Card label="Reclamações registradas" value={F(totalReasons)} detail="Volume da aba Canais"/><Card label="Origens mapeadas" value={F(totalOrigins)} detail={`${origins.length} áreas distintas`}/>{singleIe&&<><Card label="Motivos identificados" value={F(reasons.length)} detail="Categorias distintas"/><Card label="Registros sem classificação" value={F(noClass)} detail={totalReasons?`${(noClass/totalReasons*100).toFixed(1)}% do volume`:'0,0% do volume'}/></>}</div>
  {!reasonRows.length&&!originRows.length?<div className="scrEmpty">Não há dados para os filtros selecionados.</div>:<>
   {!singleIe&&<div className="scrIeNotice"><b>Selecione uma única IE para visualizar os motivos de contato.</b><span>Com todas ou várias IEs selecionadas, a página apresenta somente a visão consolidada de volumes e origens.</span></div>}
   {singleIe&&<Panel title={`Principais motivos · ${selectedIes[0]}`} sub="Ranking em ordem decrescente de volume."><div className="scrChart tall"><ResponsiveContainer><BarChart layout="vertical" data={reasons.slice(0,12)} margin={{left:25,right:45}}><CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number"/><YAxis type="category" dataKey="name" width={155} tick={{fontSize:11}}/><Tooltip formatter={F}/><Bar dataKey="volume" name="Volume" fill="#f97316" radius={[0,7,7,0]} label={{position:'right',formatter:F}}/></BarChart></ResponsiveContainer></div></Panel>}
   <Panel title="Origem das reclamações" sub="Áreas responsáveis pelos registros mapeados."><div className="scrChart tall"><ResponsiveContainer><BarChart layout="vertical" data={origins} margin={{left:20,right:45}}><CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number"/><YAxis type="category" dataKey="name" width={120}/><Tooltip formatter={F}/><Bar dataKey="volume" name="Volume" fill="#2563eb" radius={[0,7,7,0]} label={{position:'right',formatter:F}}/></BarChart></ResponsiveContainer></div></Panel>
   <Panel title="Evolução mensal" sub="A linha do tempo permanece em ordem cronológica."><div className="scrChart"><ResponsiveContainer><LineChart data={timeline} margin={{top:25,right:30,left:5}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis/><Tooltip formatter={F}/><Legend/><Line dataKey="motivos" name="Volume de motivos" stroke="#f97316" strokeWidth={3} dot={{r:4}}/><Line dataKey="origens" name="Origens mapeadas" stroke="#2563eb" strokeWidth={3} dot={{r:4}}/></LineChart></ResponsiveContainer></div></Panel>
   <Panel title="Volume por IE" sub="Comparativo das reclamações registradas na aba Canais."><div className="scrChart"><ResponsiveContainer><BarChart data={byIe} margin={{top:25,right:25,left:5}}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis/><Tooltip formatter={F}/><Bar dataKey="volume" name="Volume" fill="#7c3aed" radius={[7,7,0,0]} label={{position:'top',formatter:F}}/></BarChart></ResponsiveContainer></div></Panel>
   {singleIe&&<Panel title={`Detalhamento dos motivos · ${selectedIes[0]}`} sub="Motivo, descrição, mês e volume conforme a aba Canais." className="scrTablePanel"><div className="scrTableWrap"><table><thead><tr><th>Mês</th><th>IE</th><th>Motivo</th><th>Descrição</th><th>Volume</th><th>%</th></tr></thead><tbody>{[...reasonRows].sort((a,b)=>b.volume-a.volume).map((x,i)=><tr key={`${x.month}-${x.ie}-${x.reason}-${i}`}><td>{x.monthName}</td><td>{x.ie}</td><td><b>{cleanReason(x.reason)}</b></td><td>{x.description||'Sem descrição informada'}</td><td>{F(x.volume)}</td><td>{totalReasons?(x.volume/totalReasons*100).toFixed(1):'0.0'}%</td></tr>)}</tbody></table></div></Panel>}
   {singleIe&&<Panel title={`Detalhamento das origens · ${selectedIes[0]}`} sub="Distribuição das reclamações pelas áreas de origem." className="scrTablePanel"><div className="scrTableWrap compact"><table><thead><tr><th>Mês</th><th>IE</th><th>Origem</th><th>Volume</th><th>%</th></tr></thead><tbody>{[...originRows].sort((a,b)=>b.volume-a.volume).map((x,i)=><tr key={`${x.month}-${x.ie}-${x.origin}-${i}`}><td>{x.monthName}</td><td>{x.ie}</td><td><b>{x.origin==='(Nenhum valor)'?'Não classificado':x.origin}</b></td><td>{F(x.volume)}</td><td>{totalOrigins?(x.volume/totalOrigins*100).toFixed(1):'0.0'}%</td></tr>)}</tbody></table></div></Panel>}
  </>}
 </div>
}
