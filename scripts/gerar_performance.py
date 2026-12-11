# Gera src/performanceHistory.js a partir da planilha "Relatório de atendimentos"
# Uso: python scripts/gerar_performance.py planilha.xlsx src/performanceHistory.js
import sys, json, collections
import pandas as pd
from openpyxl import load_workbook
src=sys.argv[1]; out=sys.argv[2]
wb=load_workbook(src,read_only=True,data_only=True)
rows=[r for r in wb['Informações'].iter_rows(min_row=6,max_col=8,values_only=True) if r[0] and r[1]]
cad=[r for r in wb['Cadastro'].iter_rows(min_row=2,max_col=4,values_only=True) if r[0]]
TEAM={'Operações':'Relacionamento','Canais':'Canais Especiais'}
meta_ag={a.strip():(TEAM.get(t),m) for a,t,_,m in cad}
meta_team={}
for t in TEAM.values():
    ms=[m for a,(tt,m) in meta_ag.items() if tt==t and m]
    meta_team[t]=collections.Counter(ms).most_common(1)[0][0]
STATUS={'off':'Folga','folga':'Folga','day off':'Folga','férias':'Férias','ferias':'Férias','atestado':'Atestado',
        'ausente':'Ausência','ausência':'Ausência','curso':'Curso','feriado':'Feriado','desligada':'Desligado','desligado':'Desligado'}
data=[]; avisos=collections.Counter()
for d,a,t,w,e,c,st,obs in rows:
    a=a.strip(); team=TEAM.get(t)
    if not team: avisos[f'equipe vazia/desconhecida: {a}']+=1; continue
    w=int(w or 0); e=int(e or 0)
    if c is not None and int(c)!=w+e: avisos[f'Consolidado ≠ WhatsApp+E-mail: {a} {d:%d/%m}']+=1
    at,am=meta_ag.get(a,(None,None))
    row={'date':d.strftime('%Y-%m-%d'),'month':d.month,'name':a,'team':team,'email':e,'whatsapp':w,'total':w+e,
         'meta':am if (at==team and am) else meta_team[team]}
    s=STATUS.get(str(st).strip().lower()) if st else None
    if s: row['status']=s
    data.append(row)
# Consolidado digitado à mão (sem fórmula), mesmo quando o valor bate
wf=load_workbook(src,read_only=True)
for i,r in enumerate(wf['Informações'].iter_rows(min_row=6,max_col=6,values_only=True),6):
    if r[0] and r[1] and not (isinstance(r[5],str) and r[5].startswith('=')):
        avisos[f'Consolidado sem fórmula (linha {i}): {str(r[1]).strip()} {r[0]:%d/%m}']+=1
open(out,'w',encoding='utf-8').write('export const performanceHistory='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(data),'linhas | até',max(x['date'] for x in data)); print(dict(avisos))
