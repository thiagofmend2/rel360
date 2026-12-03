# Atualiza o Relacionamento (array "ies") do src/data.js a partir da planilha "Relatorio_Indicadores_IES" (aba Lançamentos)
# Uso: python gerar_relacionamento.py Relatorio_Indicadores_IES.xlsx src/data.js
import sys, re, json
from openpyxl import load_workbook
SRC, DATA = sys.argv[1], sys.argv[2]
M = {'jan': 1, 'fev': 2, 'mar': 3, 'abr': 4, 'mai': 5, 'jun': 6, 'jul': 7, 'ago': 8, 'set': 9, 'out': 10, 'nov': 11, 'dez': 12}
def hms(t):
    if t is None: return None
    s = int(round(t.total_seconds())) if hasattr(t, 'total_seconds') else int(round(float(t) * 86400))
    return f'{s // 3600:02d}:{s % 3600 // 60:02d}:{s % 60:02d}'
ws = load_workbook(SRC, read_only=True, data_only=True)['Lançamentos']
rows, avisos = [], []
for r in ws.iter_rows(min_row=6, values_only=True):
    comp, ano, mes, ie, wa, em, tpr, tmc, base = (list(r) + [None] * 9)[:9]
    if not ie or not mes: continue
    m = M[str(mes).strip().lower()[:3]]
    rows.append([m, ie.strip(), int(wa or 0), int(em or 0), hms(tpr), hms(tmc), int(base) if base else None])
    if base in (None, 0): avisos.append(f'{mes}/{ie}: base de ativos vazia')
rows.sort(key=lambda x: (x[0], x[1]))
s = open(DATA, encoding='utf-8').read()
m = re.search(r'(export const ies=)(\[\[.*?\]\])(\.map\(\(\[month,institution,whatsapp)', s, re.S)
assert m, 'array ies não encontrado no data.js'
s = s[:m.start(2)] + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
open(DATA, 'w', encoding='utf-8').write(s)
print(len(rows), 'linhas | meses:', sorted({r[0] for r in rows}))
for a in avisos: print('  aviso:', a)

# ---- Base de ativos (activeBase), a partir da mesma aba, coluna "Base de ativos"
ORDEM = ['FAAP Online', 'FIA Online', 'FSL Digital', 'IMPACTA Digital', 'PUCRS Online', 'Santa Casa Online', 'UNESC Digital', 'PUCSP Digital']
NOME_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
base = {}
for r in ws.iter_rows(min_row=6, values_only=True):
    comp, ano, mes, ie, *_ , b = (list(r) + [None] * 9)[:9]
    if not ie or not mes or not b: continue
    base.setdefault((int(ano), M[str(mes).strip().lower()[:3]]), {})[ie.strip()] = int(b)
ies_base = ORDEM + sorted({ie for v in base.values() for ie in v} - set(ORDEM))
ab = []
for (ano, mes) in sorted(base):
    row = {'period': f'{NOME_MES[mes - 1]}/{str(ano)[2:]}', 'order': mes}
    for ie in ies_base: row[ie] = base[(ano, mes)].get(ie)
    row['Consolidado'] = sum(v for v in base[(ano, mes)].values())
    ab.append(row)
s = open(DATA, encoding='utf-8').read()
m = re.search(r'(export const activeBase=)(\[.*?\]);', s, re.S)
assert m, 'activeBase não encontrado no data.js'
s = s[:m.start(2)] + json.dumps(ab, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
open(DATA, 'w', encoding='utf-8').write(s)
print('base de ativos:', ab[0]['period'], 'a', ab[-1]['period'], '| último consolidado', ab[-1]['Consolidado'])
