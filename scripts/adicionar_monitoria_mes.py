# Adiciona (ou substitui) um mês no src/monitoringData.js a partir do PPT de monitoria no modelo novo
# (um slide por monitoria: nome, "IE · Canal · data", NOTA FINAL, tabela de critérios, Pontos Positivos,
#  Oportunidades de Melhoria, Plano de Ação e Observação). A partir de dezembro/2026.
# Uso: python scripts/adicionar_monitoria_mes.py "Monitoria de Qualidade - Dezembro.pptx" src/monitoringData.js
import sys, re, json, subprocess, os, collections
from pptx import Presentation
PPT, DATA = sys.argv[1:3]
MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
NOME = {'carlos henrique':'Carlos', 'marina sena':'Stela', 'maria stela':'Stela'}
nome = lambda n: NOME.get(n.strip().lower(), n.strip().split()[0].capitalize())
EMU = 914400

def shapes(c):
    for s in c:
        if s.shape_type == 6: yield from shapes(s.shapes)
        else: yield s
def linhas(t): return [l.strip(' •-–\t') for l in re.split(r'[\n\x0b]', t) if l.strip(' •-–\t|')]
num = lambda s: float(s.replace(',', '.'))

mons, avisos = [], []
for i, s in enumerate(Presentation(PPT).slides, 1):
    sh = [x for x in shapes(s.shapes) if x.has_text_frame and x.text_frame.text.strip()]
    T = lambda x: x.text_frame.text.strip()
    head = lambda txt: next((x for x in sh if T(x).startswith(txt)), None)
    def corpo(h):                       # caixa logo abaixo do título, na mesma coluna
        if h is None: return []
        c = [x for x in sh if abs(x.left - h.left) < 0.1*EMU and h.top < x.top < h.top + 0.8*EMU]
        return linhas(T(min(c, key=lambda x: x.top))) if c else []
    info = next((x for x in sh if '·' in T(x) and x.top < 1.6*EMU), None)
    nm = next((x for x in sh if x.top < 1.15*EMU and x.left < 6*EMU and 'Monitoria de Qualidade' not in T(x)), None)
    nf = head('NOTA FINAL')
    if not (info and nm and nf): avisos.append(f'slide {i}: fora do modelo, ignorado'); continue
    nota = next(num(T(x)) for x in sh if abs(x.left - nf.left) < 0.1*EMU and x.top > nf.top and re.fullmatch(r'[\d,\.]+', T(x)))
    d = re.search(r'(\d{2})/(\d{2})/(\d{4})', T(info))
    mons.append(dict(agent=nome(T(nm)), month=MESES[int(d.group(2)) - 1], date=f'{d.group(3)}-{d.group(2)}-{d.group(1)}',
                     ie=T(info).split('·')[0].strip(), nota=nota,
                     positives=corpo(head('Pontos Positivos')), improvements=corpo(head('Oportunidades')),
                     actions=corpo(head('Plano de A')), note=' '.join(corpo(head('Observa')))))

old = json.loads(subprocess.run(['node', '-e', f'import("{os.path.abspath(DATA)}").then(m=>console.log(JSON.stringify(m)))'],
                                capture_output=True, text=True).stdout)
meses = {m['month'] for m in mons}
evol = [r for r in old['monitoringEvolution'] if r[1] not in meses]
scores = [r for r in old['monitoringScores'] if r[1] not in meses]
fbs = [f for f in old['monitoringFeedbacks'] if f['month'] not in meses]
por = collections.defaultdict(list)
for m in sorted(mons, key=lambda m: m['date']): por[(m['agent'], m['month'])].append(m)
for (a, mes), ms in por.items():
    notas = [m['nota'] for m in ms]
    evol.append([a, mes, round(sum(notas) / len(notas), 1)]); scores.append([a, mes, notas])
    junta = lambda k: [l for m in ms for l in m[k]]
    fb = dict(month=mes, agent=a, positives=junta('positives'), improvements=junta('improvements'), actions=junta('actions'))
    obs = ' '.join(m['note'] for m in ms if m['note'])
    if obs: fb['note'] = obs
    fbs.append(fb)
ordem = lambda r: (MESES.index(r[1]), r[0])
evol.sort(key=ordem); scores.sort(key=ordem); fbs.sort(key=lambda f: (-MESES.index(f['month']), f['agent']))
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
with open(DATA, 'w', encoding='utf-8') as f:
    f.write('// Monitorias — gerado por scripts/gerar_monitorias.py (até nov/26) e scripts/adicionar_monitoria_mes.py (dez/26 em diante)\n')
    f.write('// monitoringEvolution: [agente, mês, média]  | monitoringScores: [agente, mês, [notas de cada monitoria]]\n')
    f.write('export const monitoringEvolution=' + js(evol) + ';\n')
    f.write('export const monitoringScores=' + js(scores) + ';\n')
    f.write('export const monitoringDetails=' + js(old['monitoringDetails']) + ';\n')
    f.write('export const monitoringFeedbacks=' + js(fbs) + ';\n')
for (a, mes), ms in sorted(por.items()):
    print(f"{mes} | {a:10} | notas {[m['nota'] for m in ms]} | {ms[0]['ie']} | +{sum(len(m['positives']) for m in ms)} -{sum(len(m['improvements']) for m in ms)} ações {sum(len(m['actions']) for m in ms)}")
for x in avisos: print('  aviso:', x)
