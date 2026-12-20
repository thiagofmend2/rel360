# Gera src/ticketsData.js a partir da planilha "Chamados_JIRA.xlsx"
# Uso: python gerar_chamados.py Chamados_JIRA.xlsx src/ticketsData.js
import sys, re, json, datetime, collections, unicodedata, difflib
from openpyxl import load_workbook

SRC, OUT = sys.argv[1], sys.argv[2]
MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']
IGNORAR = {'planilha1','planilha2','planilha3','planilha4'}
ALIAS = {'data':'data','chamado':'chamado','ies':'ies','nome do aluno':'aluno','curso':'curso','turma':'turma','assunto':'assunto',
         'colaborador':'colaborador','squad':'squad','prioridade':'prioridade','status':'status'}

def aba_mes(t):
    m = re.fullmatch(r'(%s)(\d{4})?' % '|'.join(MESES), t.strip())
    if not m: return None
    mes = MESES.index(m.group(1)) + 1
    ano = int(m.group(2)) if m.group(2) else 2025          # abas sem ano são de 2025
    return ano, mes

def chave(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def limpa(v):
    if v is None: return None
    s = ' '.join(str(v).replace('\n', ' ').split())
    return s or None

IES = {'faap':'FAAP Online','faap online':'FAAP Online','fia':'FIA Online','fia online':'FIA Online',
       'fsl':'FSL Digital','fsl digital':'FSL Digital','sirio':'FSL Digital','sirio libanes':'FSL Digital',
       'impacta':'Impacta Digital','impacta digital':'Impacta Digital','puc sp':'PUC-SP Digital','pucsp':'PUC-SP Digital',
       'pucrs':'PUCRS Online','pucrs online':'PUCRS Online','santa casa':'Santa Casa','unesc':'UNESC Digital',
       'unesc digital':'UNESC Digital','uninassau':'UNINASSAU Digital','uninassau digital':'UNINASSAU Digital'}
STATUS = {'resolvido':'Resolvido','resolvido internamente':'Resolvido','retorno ti concluido':'Resolvido',
          'aguardando suporte':'Aguardando suporte',
          'em andamento':'Em andamento','reaberta':'Em andamento','itens pendentes':'Em andamento',
          'pendente suporte interno':'Em andamento','interno':'Em andamento','conteudo':'Em andamento',
          'aguardando solicitante':'Aguardando solicitante','solicitante':'Aguardando solicitante',
          'cancelado':'Cancelado',
          # status do Jira (a partir de nov/2026)
          'fechada':'Resolvido','resolvida':'Resolvido','itens concluidos':'Resolvido','autorizada':'Em andamento'}
COLAB = {'rafaela':'Rafael'}
SINONIMOS = {'disponibilizacao de disciplinas':'Disponibilizar disciplinas','disponibilizacao de disciplina':'Disponibilizar disciplinas'}
TYPOS = [(r'\bindispon[ií]bel\b','indisponível'), (r'\bindipon[ií]vel\b','indisponível'), (r'\bconfirma[çc][õo]a\b','confirmação'),
         (r'\bdesloqueio\b','desbloqueio'), (r'\bdiciplinas?\b', lambda m: 'disciplinas' if m.group(0).lower().endswith('s') else 'disciplina'),
         (r'\bntegração\b','integração'), (r'\bindiponibilidade\b','Indisponibilidade'), (r'\bmatricula\b','matrícula')]

def turma_fmt(v):
    if isinstance(v, datetime.datetime): return f'{MESES[v.month-1]} de {v.year}'
    s = limpa(v)
    if not s or chave(s) in ('sem informacao','nao informado','n a','na','geral','sem turma',''): return 'Não informado'
    if chave(s) in ('curso gratuito','gratuitos','gratuito'): return 'Curso gratuito'
    s = re.sub(r'\bd\s+e\b', 'de', s); s = re.sub(r'\b226\b', '2026', s)
    m = re.fullmatch(r'([A-Za-zçÇãé]+)\s*(?:de\s*)?(\d{4})', s)
    if m:
        mes = difflib.get_close_matches(m.group(1).capitalize(), MESES, n=1, cutoff=0.75)   # corrige "Dezembrro", "Dezebro"
        if mes: return f'{mes[0]} de {m.group(2)}'
    m = re.fullmatch(r'p[r]?[i]?meira\s+turma(?:\s+(?:de\s+)?(\d{4}))?', s, re.I)
    if m: return f'Primeira turma de {m.group(1)}' if m.group(1) else 'Primeira turma'
    return s

# Categoria do assunto (agrupa os ~600 textos livres em poucos temas)
CATEGORIAS = [
    ('Indicação (MGM)', r'\bmgm\b|indicac'),
    ('Financeiro', r'cartao|cobranca|boleto|taxa|pagamento|financeir|reembolso'),
    ('Acesso e cadastro', r'primeiro acesso|senha|reset|login|logar|deslog|\bacesso\b|e ?mail|usuario|unifica|cadastr|nacionalidade|contato|perfil|bloque|sessao expirada|matricula expirada|reconhecimento facial|vinculacao'),
    ('Certificados e declarações', r'certificad|declarac|diploma|historico'),
    ('Cursos gratuitos e MOOC', r'mooc|gratuit|your ?way|curso livre|extensao|ingles'),
    ('Disciplinas e grade', r'disciplina|eletiva|grade|modulo|cronograma|disponibiliz|liberar|liberacao|trilha|optativa|unidade curricular|\bucs?\b|agenda|prazo|prorroga'),
    ('Avaliações e notas', r'avalia|prova|nota|teste|tentativa|atividade|exame|quiz|frequencia|aproveitamento|progress'),
    ('Integração e matrícula', r'integra|matricula|secretaria|lyceum|hub|documenta|documento|status|registro do aluno|nomenclatura|nome do curso|modalidade|turma'),
    ('Conteúdo e aulas', r'video|aula|conteudo|material|biblioteca|tutorial|player|livro|podcast|ebook|leitura|tutoria'),
    ('Plataforma e sistemas', r'campus|plataforma|instabil|erro|falha|carreg|lent|sistema|\bapp\b|aplicativo|travando|indisponivel|labs?|sapiencia|form|clube carreira|download|pagina|template|botao'),
]
def categoria(assunto):
    s = chave(assunto)
    for nome, padrao in CATEGORIAS:
        if re.search(padrao, s): return nome
    return 'Outros'

wb = load_workbook(SRC, read_only=True, data_only=True)
regs, avisos = [], collections.Counter()
for ws in wb.worksheets:
    if ws.title.strip().lower() in IGNORAR: continue
    am = aba_mes(ws.title)
    if not am: avisos[f'aba ignorada: {ws.title}'] += 1; continue
    it = ws.iter_rows(values_only=True); hdr = next(it)
    idx = {}
    for i, h in enumerate(hdr):
        k = ALIAS.get(str(h).strip().lower()) if h is not None else None
        if k: idx.setdefault(k, i)
    for r in it:
        g = lambda k: r[idx[k]] if k in idx and idx[k] < len(r) else None
        ch, dt = limpa(g('chamado')), g('data')
        if not (isinstance(dt, datetime.datetime) and ch and re.fullmatch(r'TI-\d+', ch)): continue   # pula tabelas-resumo e linhas vazias
        ano, mes = am
        if (dt.year, dt.month) != (ano, mes):
            avisos[f'data corrigida para o mês da aba: {ch} ({dt:%d/%m/%Y} -> {dt.day:02d}/{mes:02d}/{ano})'] += 1
            dt = datetime.datetime(ano, mes, dt.day)
        ies_raw = limpa(g('ies')); ies = IES.get(chave(ies_raw or ''))
        if not ies: avisos[f'IE não reconhecida: {ies_raw}'] += 1; ies = 'Não informado'
        st_raw = limpa(g('status')); st = STATUS.get(chave(st_raw or ''), 'Não informado' if not st_raw else st_raw)
        if st_raw and chave(st_raw) not in STATUS: avisos[f'status não mapeado: {st_raw}'] += 1
        col = limpa(g('colaborador')) or 'Não informado'; col = col[0].upper() + col[1:]; col = COLAB.get(chave(col), col)
        curso = limpa(g('curso'))
        if not curso or 'http' in curso or chave(curso) in ('geral','n a','na','sem informacao'): curso = 'Não informado'
        assunto = limpa(g('assunto')) or 'Não informado'
        for a, b in TYPOS: assunto = re.sub(a, b, assunto, flags=re.I)
        assunto = SINONIMOS.get(chave(assunto), assunto)
        pr = limpa(g('prioridade')); pr = pr if pr in ('Sim', 'Não') else 'Não informado'
        sq = limpa(g('squad')) or 'Não informado'
        regs.append(dict(dt=dt, chamado=ch, ies=ies, curso=curso, turma=turma_fmt(g('turma')), assunto=assunto,
                         colaborador=col, squad=sq, status=st, prioridade=pr))

# chamados repetidos: fica a primeira linha (data de abertura) com o status mais recente
por_id = collections.OrderedDict()
for r in regs:
    if r['chamado'] in por_id:
        avisos['chamado repetido (unificado)'] += 1; por_id[r['chamado']]['status'] = r['status']
    else: por_id[r['chamado']] = r
regs = list(por_id.values())

# unifica variações de escrita (maiúsculas, acentos, espaços e erros pequenos de digitação)
def unifica(campo, limiar=0.92):
    cont = collections.Counter(r[campo] for r in regs)
    grupos = {}
    for v, _ in cont.most_common():               # o mais frequente vira o nome oficial
        k = chave(v); alvo = grupos.get(k)
        if alvo is None:
            parecido = difflib.get_close_matches(k, list(grupos), n=1, cutoff=limiar) if (limiar and len(k) > 6) else []
            alvo = grupos[parecido[0]] if parecido else v
        grupos.setdefault(k, alvo)
    antes = len(cont)
    for r in regs: r[campo] = grupos[chave(r[campo])]
    return antes, len(set(r[campo] for r in regs))
for campo, lim in (('assunto', 0.92), ('curso', 0.95), ('turma', None), ('colaborador', None)):   # turma e colaborador: só maiúsculas/acentos/espaços
    a, d = unifica(campo, lim)
    avisos[f'{campo}: {a} variações -> {d}'] += 1

regs.sort(key=lambda r: (r['dt'], r['chamado']))
out = [dict(data=r['dt'].strftime('%d/%m/%Y'), chamado=r['chamado'], ies=r['ies'], curso=r['curso'], turma=r['turma'],
            assunto=r['assunto'], categoria=categoria(r['assunto']), colaborador=r['colaborador'], squad=r['squad'], status=r['status'], prioridade=r['prioridade'],
            mes=r['dt'].strftime('%m/%Y'), mesNum=r['dt'].month, ano=r['dt'].year) for r in regs]
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// Chamados JIRA — gerado por scripts/gerar_chamados.py (sem nome de aluno e sem observações)\n')
    f.write('export const ticketsData = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(dict(collections.Counter(x['categoria'] for x in out).most_common()))
print(len(out), 'chamados |', out[0]['data'], 'a', out[-1]['data'])
for k, v in sorted(avisos.items()): print(f'  {k}' + (f' ×{v}' if v > 1 else ''))
