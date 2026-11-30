# Gera src/monitoringData.js a partir do CSV de notas e dos PPTs mensais de monitoria
# Uso: python gerar_monitorias.py notas.csv pasta_dos_ppts src/monitoringData.js_atual src/monitoringData.js
import sys, re, json, glob, os, subprocess
from pptx import Presentation
CSV, PPTDIR, OLD, OUT = sys.argv[1:5]
MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
NOME = {'Carlos Henrique':'Carlos','Marina Sena':'Stela'}
nome = lambda n: NOME.get(n.strip(), n.strip().split()[0] if n.strip() not in ('Bruna Huppes',) else n.strip())

# ---- notas por atendimento (CSV)
raw = open(CSV,'rb').read()
try: txt = raw.decode('utf-8')
except UnicodeDecodeError: txt = raw.decode('cp1252')
notas, mes = {}, None
def num(s):
    s = s.strip()
    if not s or s == '-': return None
    return float(s.replace(',', '.'))
for l in (x.split(';') for x in txt.splitlines()):
    if l[0] == 'Colaborador': mes = l[1].strip(); mi = l.index('Média'); continue
    if not l[0].strip(): continue
    v = [n for n in (num(x) for x in l[1:mi]) if n is not None]
    if v: notas[(nome(l[0]), mes)] = v

# ---- feedbacks (PPTs)
def shapes(c):
    for sh in c:
        if sh.shape_type == 6: yield from shapes(sh.shapes)
        else: yield sh
def linhas(t): return [l.strip(' •-–\t') for l in re.split(r'[\n\x0b]', t) if l.strip(' •-–\t|')]
fbs = []
for f in sorted(glob.glob(os.path.join(PPTDIR, '*.pptx'))):
    m = next((x for x in MESES if x.lower() in os.path.basename(f).lower()), None)
    if not m: continue
    for s in Presentation(f).slides:
        sh = [x for x in shapes(s.shapes) if x.has_text_frame and x.text_frame.text.strip() and x.top is not None]
        T = lambda x: x.text_frame.text.strip()
        hp = next((x for x in sh if 'Pontos Positivos' in T(x)), None); hm = next((x for x in sh if 'Oportunidades' in T(x)), None)
        ha = next((x for x in sh if 'Plano de A' in T(x)), None)
        if not (hp and hm): continue
        nm = [x for x in sh if x.top < 1.4*914400 and x.left < 6*914400 and 'Monitoria de Qualidade' not in T(x) and not T(x).startswith('Período')]
        agente = T(nm[0]) if nm else ''
        if not agente or agente == 'Nome do colaborador': continue
        pos, imp, act, esq = [], [], [], []
        for x in sh:
            t = T(x)
            if x in (hp, hm, ha) or x in nm or x.top < hp.top - 0.05*914400: continue
            if re.fullmatch(r'[\d,\.]+|FOTO|MONITORIA 0?\d|NOTA FINAL', t) or t.startswith(('http', 'Período', 'Atendimento ')) or len(t) < 4: continue
            if x.left >= 6.3*914400: imp += linhas(t)
            else: esq.append(x)
        esq.sort(key=lambda x: x.top)
        if ha is None: pos = [l for x in esq for l in linhas(T(x))]
        elif esq: pos = linhas(T(esq[0])); act = [l for x in esq[1:] for l in linhas(T(x))]
        fbs.append(dict(month=m, agent=nome(agente), positives=pos, improvements=imp, actions=act))

# ---- base antiga (março e critérios de março/abril)
old = json.loads(subprocess.run(['node', '-e', f'import("{os.path.abspath(OLD)}").then(m=>console.log(JSON.stringify(m)))'], capture_output=True, text=True).stdout)
for a, m, v in old['monitoringEvolution']:
    if m == 'Março' and (a, m) not in notas: notas[(a, m)] = None; notas[(a, m, 'media')] = v

evol, scores = [], []
for k, v in notas.items():
    if len(k) == 3: continue
    a, m = k
    media = notas[(a, m, 'media')] if v is None else round(sum(v) / len(v), 1)
    evol.append([a, m, media])
    if v: scores.append([a, m, v])
ordem = lambda r: (MESES.index(r[1]), r[0])
evol.sort(key=ordem); scores.sort(key=ordem)
fbs.sort(key=lambda f: (-MESES.index(f['month']), f['agent']))
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Monitorias — gerado por scripts/gerar_monitorias.py\n')
    f.write('// monitoringEvolution: [agente, mês, média]  | monitoringScores: [agente, mês, [notas de cada monitoria]]\n')
    f.write('export const monitoringEvolution=' + js(evol) + ';\n')
    f.write('export const monitoringScores=' + js(scores) + ';\n')
    f.write('export const monitoringDetails=' + js(old['monitoringDetails']) + ';\n')
    f.write('export const monitoringFeedbacks=' + js(fbs) + ';\n')
print(len(evol), 'médias |', len(scores), 'com notas individuais |', len(fbs), 'feedbacks')
