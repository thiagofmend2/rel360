# Atualiza Canais Especiais (array "special") do src/data.js a partir da planilha "Canais_Especiais_Relatorio_Gerencial" (aba Lancamentos Diarios)
# Uso: python gerar_canais.py Canais_Especiais_Relatorio_Gerencial.xlsx src/data.js
# Soma todas as linhas, como o Painel Gerencial da própria planilha (inclusive as marcadas como DUPLICADO) e lista os avisos.
import sys, re, json, collections
from openpyxl import load_workbook
SRC, DATA = sys.argv[1], sys.argv[2]
SEG = {'Reclame Aqui': 2, 'Procon': 3, 'Ouvidoria': 4, 'Chatbot': 5}
ws = load_workbook(SRC, read_only=True, data_only=True)['Lancamentos Diarios']
agg = collections.defaultdict(lambda: [0, 0, 0, 0]); avisos = collections.Counter()
for r in ws.iter_rows(min_row=2, values_only=True):
    d, ie, seg, qtd, st = r[1], r[5], r[6], r[8], r[12]
    if not hasattr(d, 'month') or qtd is None or not ie: continue
    seg = {k.lower(): k for k in SEG}.get(str(seg or '').strip().lower(), seg)  # aceita OUVIDORIA, chatbot etc.
    if seg not in SEG: avisos[f'segmento desconhecido: {seg}'] += 1; continue
    agg[(d.month, ie.strip())][SEG[seg] - 2] += int(qtd)
    if st not in ('OK', None): avisos[f'{d:%m}/{d:%Y} status {st}: {ie} {seg} ({qtd})'] += 1
s = open(DATA, encoding='utf-8').read()
m = re.search(r'(export const special=)(\[\[.*?\]\])(\.map\(\(\[month,institution,ra)', s, re.S)
assert m, 'array special não encontrado no data.js'
old = json.loads(m.group(2))
ies = list(dict.fromkeys([o[1] for o in old] + [k[1] for k in agg]))
months = sorted({k[0] for k in agg} | {o[0] for o in old})
rows = []
for mth in months:
    for ie in ies:
        v = agg.get((mth, ie), [0, 0, 0, 0])
        rows.append([mth, ie, *v, sum(v)])
s = s[:m.start(2)] + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + s[m.end(2):]
open(DATA, 'w', encoding='utf-8').write(s)
print(len(rows), 'linhas | meses', months)
for k, v in avisos.items(): print('  aviso:', k, f'x{v}' if v > 1 else '')
