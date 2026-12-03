# Gera src/motivesData.js a partir da planilha "Motivos de contato - Oficial"
# Uso: python gerar_motivos.py "Motivos de contato - Oficial.xlsx" src/motivesData.js
# Lê a aba "Motivos Relacionamento" (top motivos por IE e mês) e a "Planilha1" (total de tabulações do mês, se houver).
import sys, re, json, collections
from openpyxl import load_workbook
SRC, OUT = sys.argv[1], sys.argv[2]
MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
FIX = {'Assunto não meapeado': 'Assunto não mapeado'}
limpa = lambda s: ' '.join(str(s or '').split())
wb = load_workbook(SRC, read_only=True, data_only=True)
motives, desc, avisos = [], {}, collections.Counter()
for r in wb['Motivos Relacionamento'].iter_rows(min_row=2, values_only=True):
    mes, ie, macro, micro, vol, d = (list(r) + [None] * 6)[:6]
    if not mes or not micro: continue
    m = MESES.index(limpa(mes).capitalize()) + 1
    micro = FIX.get(limpa(micro), limpa(micro))
    macro = limpa(macro).upper()
    motives.append([m, limpa(ie), macro, micro, int(vol or 0)])
    if d: desc[micro] = limpa(d)                     # fica a descrição mais recente
tab = {}
if 'Planilha1' in wb.sheetnames:
    it = wb['Planilha1'].iter_rows(values_only=True); hdr = next(it)
    mm = next((i + 1 for i, n in enumerate(MESES) if n.lower() in str(hdr[1] or '').lower()), None)
    if mm:
        tab[mm] = {limpa(r[0]): int(r[1]) for r in it if r[0] and r[1]}
    else: avisos['Planilha1 sem mês no título: ignorada'] += 1
motives.sort(key=lambda x: (x[0], x[1], -x[4]))
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Motivos de contato – Relacionamento — gerado por scripts/gerar_motivos.py\n')
    f.write('// motives: [mês, IE, motivo macro, motivo micro, volume] (principais motivos de cada IE no mês)\n')
    f.write('export const motives=' + js(motives) + ';\n')
    f.write('export const motiveDescriptions=' + js(desc) + ';\n')
    f.write('// total de tabulações por mês e IE (quando disponível), para calcular a cobertura dos principais motivos\n')
    f.write('export const motiveTabulations=' + js(tab) + ';\n')
print(len(motives), 'linhas | meses', sorted({x[0] for x in motives}), '| tabulações:', list(tab))
for k in avisos: print('  aviso:', k)
