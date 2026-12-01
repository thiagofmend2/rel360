# Gera src/agentData.js a partir da planilha "Indicadores Operação - Oficial" (aba do ano: WhatsApp à esquerda, E-mail à direita)
# Uso: python gerar_agentes.py "Indicadores Operação - Oficial.xlsx" src/agentData.js
import sys, json, re, datetime, collections
from openpyxl import load_workbook
SRC, OUT = sys.argv[1], sys.argv[2]
NOMES = {'Marina Sena': 'Maria Stela Souza Sena'}          # unificações de nome
def seg(v):
    if v is None or v == '': return None
    if isinstance(v, datetime.timedelta): return int(round(v.total_seconds()))
    if isinstance(v, datetime.time): return v.hour * 3600 + v.minute * 60 + v.second
    t = str(v).strip()
    m = re.fullmatch(r'(?:(\d+) days?, )?(\d+)h (\d+):(\d+)', t)          # "02h 31:44" ou "1 days, 00h 00:07"
    if m: d, h, mi, se = (int(x or 0) for x in m.groups()); return d * 86400 + h * 3600 + mi * 60 + se
    p = [int(x) for x in t.split(':')]
    return p[0] * 60 + p[1] if len(p) == 2 else p[0] * 3600 + p[1] * 60 + p[2]   # "mm:ss" ou "hh:mm:ss"
ws = load_workbook(SRC, read_only=True, data_only=True).worksheets[0]
wa, em, avisos = [], [], collections.Counter()
for r in ws.iter_rows(min_row=3, values_only=True):
    if isinstance(r[0], datetime.datetime) and r[3]:
        nome = NOMES.get(str(r[3]).strip(), str(r[3]).strip())
        wa.append([r[0].strftime('%Y-%m-%d'), str(r[1]).strip(), str(r[2]).strip(), nome, int(r[4] or 0), seg(r[5]), seg(r[6])])
        if r[5] is None or r[6] is None: avisos[f'WhatsApp sem TPR/TMC: {r[0]:%d/%m} {nome} {r[2]}'] += 1
    if isinstance(r[9], datetime.datetime) and r[10]:
        nome = NOMES.get(str(r[10]).strip(), str(r[10]).strip())
        ilha = 'Canais Especiais' if str(r[12]).strip().lower().startswith('canais') else 'Relacionamento'
        em.append([r[9].strftime('%Y-%m-%d'), str(r[8]).strip(), str(r[11]).strip(), nome, int(r[13] or 0), ilha])
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Indicadores por agente — gerado por scripts/gerar_agentes.py\n')
    f.write('// WhatsApp: [data, mês, IE, agente, volume, TPR em segundos, TMC em segundos] | E-mail: [data, mês, IE, agente, e-mails, ilha]\n')
    f.write('export const whatsappAgentData=' + js(wa) + ';\n')
    f.write('export const emailAgentIeData=' + js(em) + ';\n')
print(len(wa), 'linhas de WhatsApp |', len(em), 'linhas de e-mail')
for k, v in avisos.items(): print('  aviso:', k)
