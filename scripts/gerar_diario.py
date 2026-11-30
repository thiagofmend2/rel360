# Gera src/logbookData.js a partir da planilha "Diário de Bordo"
# Uso: python gerar_diario.py "Diário de Bordo.xlsx" src/logbookData.js
import sys, re, json, unicodedata, collections
from openpyxl import load_workbook
SRC, OUT = sys.argv[1], sys.argv[2]
k = lambda s: unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower().strip()
IES = {'pucrs': 'PUCRS', 'faap': 'FAAP', 'fia': 'FIA', 'fsl': 'FSL', 'sirio': 'FSL', 'impacta': 'IMPACTA', 'pucsp': 'PUC-SP', 'puc-sp': 'PUC-SP', 'puc sp': 'PUC-SP',
       'unesc': 'UNESC', 'uninassau': 'UNINASSAU', 'santa casa': 'SANTA CASA', 'todas': 'Todas'}
def ies(v):
    out = []
    for p in re.split(r',|\be\b|/|;', str(v or '')):
        p = k(p)
        if p: out.append(IES.get(p, p.upper()))
    return out or ['Não informada']
def tipo(inc, desc):
    t = k(inc + ' ' + desc)
    if re.search(r'transfer', k(inc)) and 'equipe' in k(desc): return 'Transferência indevida'
    if re.search(r'cadastro|primeiro acesso|cep', t): return 'Cadastro e acesso'
    if re.search(r'instabil|lentid|sessao|\bapp\b|campus|matrix|twilio|sistema|plataforma|chamado geral', t): return 'Instabilidade de sistemas'
    return 'Operação interna'
EQ = {'able graduacao': 'Able'}
out = []
ws = load_workbook(SRC, read_only=True, data_only=True).worksheets[0]
for r in ws.iter_rows(min_row=2, values_only=True):
    d, inc, ie, ilha, desc = (list(r) + [None] * 5)[:5]
    if not hasattr(d, 'strftime') or not inc: continue
    inc, desc = ' '.join(str(inc).split()), ' '.join(str(desc or '').split())
    inc = inc[0].upper() + inc[1:]
    tp = tipo(inc, desc)
    team = agent = None
    if tp == 'Transferência indevida':
        m = re.search(r'equipe ([^,.]+)', desc, re.I); team = m.group(1).strip() if m else 'Não informada'
        team = EQ.get(k(team), team)
        if k(team).startswith('e consultor') or 'nao identif' in k(team) or 'nao informad' in k(team): team = 'Não identificada'
        m = re.search(r'pel[oa] consultor[a]? ([^.,]+)', desc, re.I)
        agent = m.group(1).strip() if m and 'nao informad' not in k(m.group(1)) else None
    if tp == 'Instabilidade de sistemas' and k(inc) == 'transferencia': inc = 'Falha de transferência na Twilio'
    out.append(dict(date=d.strftime('%Y-%m-%d'), month=d.month, incident='Transferência indevida' if tp == 'Transferência indevida' else inc,
                    institutions=ies(ie), island=ilha or 'Relacionamento', description=desc, type=tp, team=team, agent=agent))
out.sort(key=lambda x: x['date'], reverse=True)
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Diário de Bordo — gerado por scripts/gerar_diario.py\n')
    f.write('export const logbookData=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out), 'registros |', dict(collections.Counter(x['type'] for x in out)))
print(dict(collections.Counter(x['team'] for x in out if x['team'])), collections.Counter(i for x in out for i in x['institutions']))
