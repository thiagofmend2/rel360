# Gera src/specialTabulationData.js a partir da planilha "Tabulação - Canais Especiais" (modelo novo, a partir de nov/2026)
# Uso: python gerar_canais_motivos.py "Tabulação - Canais Especiais 2026.xlsx" src/specialTabulationData.js
# Publica só totais por mês, IE, canal, área e motivo: nomes de alunos, tickets e textos de reclamação NÃO vão para o site.
import sys, re, json, difflib, datetime, collections, unicodedata
from openpyxl import load_workbook
SRC, OUT = sys.argv[1], sys.argv[2]
key = lambda s: re.sub(r'\s+', ' ', unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()).strip()
limpa = lambda s: ' '.join(str(s or '').split())
IE = {'pucrs online': 'PUCRS', 'faap online': 'FAAP', 'fia online': 'FIA', 'fsl digital': 'FSL', 'impacta digital': 'IMPACTA',
      'unesc digital': 'UNESC', 'pucsp digital': 'PUC-SP', 'santa casa online': 'Santa Casa', 'portal educacao': 'Portal Educação'}
CANAL = {'reclame aqui': 'Reclame Aqui', 'procon': 'Procon', 'ouvidoria': 'Ouvidoria', 'chatbot': 'Chatbot'}
# prefixos digitados errado -> área oficial
AREA_FIX = {'TENOLOGIA': 'TECNOLOGIA', 'ERRO/INSTABILIDADE': 'TECNOLOGIA'}
wb = load_workbook(SRC, read_only=True, data_only=True)
oficiais = [limpa(r[0]) for r in wb[wb.sheetnames[0]].iter_rows(min_row=2, values_only=True) if r[0]]
ok = {key(t): t for t in oficiais}
agg, avisos = collections.Counter(), collections.Counter()
for ws in wb.worksheets[1:]:
    ie = IE.get(key(ws.title), limpa(ws.title))
    for r in ws.iter_rows(min_row=3, values_only=True):
        d, canal, _ticket, tab, nao_map = (list(r) + [None] * 5)[:5]
        if not isinstance(d, datetime.datetime) or not (tab or nao_map): continue
        if d.year < 2026: avisos[f'data {d:%d/%m/%Y} tratada como 2026 ({ie})'] += 1; d = d.replace(year=2026)
        canal = CANAL.get(key(canal), limpa(canal) or 'Não informado')
        if tab:
            t = limpa(tab)
            if key(t) not in ok:
                pre, _, det = t.partition(' - ')
                pre = AREA_FIX.get(key(pre).upper(), pre.strip().upper())
                cand = difflib.get_close_matches(key(f'{pre} - {det}'), list(ok), n=1, cutoff=0.6)
                novo = ok[cand[0]] if cand and cand[0].split(' - ')[0] == key(pre) else f'{pre} - {det.strip()}'
                avisos[f'tabulação fora da lista: "{t}" -> "{novo}"'] += 1; t = novo
        else:
            t = 'NÃO MAPEADO - ' + limpa(nao_map); avisos['chamados sem tabulação (usado o "Motivo não mapeado")'] += 1
        area, _, det = t.partition(' - ')
        area = AREA_FIX.get(area.strip().upper(), area.strip().upper())
        agg[(d.year, d.month, ie, canal, area, det.strip() or area)] += 1
rows = [list(k) + [v] for k, v in sorted(agg.items())]
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Canais Especiais — tabulação no modelo novo (a partir de novembro/2026). Gerado por scripts/gerar_canais_motivos.py\n')
    f.write('// [ano, mês, IE, canal, área, motivo, quantidade de chamados]\n')
    f.write('export const specialTabulationData=' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')
por_mes = collections.Counter(); [por_mes.update({(r[0], r[1]): r[6]}) for r in rows]
print(len(rows), 'linhas | chamados por mês:', dict(por_mes))
for k, v in avisos.items(): print('  aviso:', k, f'x{v}' if v > 1 else '')
