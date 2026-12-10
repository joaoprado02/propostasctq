# -*- coding: utf-8 -*-
"""
Gera os modelos (.docx com campos {{ }}) a partir dos 7 contratos originais da CONTEQ.

Uso:  python3 tools/build_templates.py <pasta-com-os-originais-desempacotados> <pasta-de-saida>
Os originais precisam estar desempacotados em <pasta>/<id>/ (word/document.xml etc.)
e zipados como <pasta>/<id>.docx. Veja LEIA-ME.md.

Sintaxe dos campos nos modelos (interpretada por engine.js):
  {{CAMPO}}            valor do campo (vazio vira ________)
  {{CAMPO?}}           opcional (vazio vira nada);  {{CAMPO?|, }}  prefixo só se houver valor
  {{CAMPO EXTENSO}}    valor por extenso (campos de dinheiro e de dia)
  {{X:OPCAO}}          "X" se a opção está marcada, espaço se não   ->  ( X )
  {{@OPCAO}}           remove o PARÁGRAFO inteiro se a opção está desmarcada
  {{@OPCAO:table}}     remove a TABELA inteira se desmarcada;  {{@OPCAO:cell}} esvazia a célula
  {{#OPCAO}}..{{/OPCAO}}  trecho que só entra se a opção está marcada ({{#!OPCAO}} = só se desmarcada)
"""
import re, sys, os, zipfile, shutil, html

SRC = sys.argv[1] if len(sys.argv) > 1 else 'orig'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'templates'

P_RE = re.compile(r'<w:p[ >].*?</w:p>', re.S)
TBL_RE = re.compile(r'<w:tbl>.*?</w:tbl>', re.S)
T_RE = re.compile(r'(<w:t(?: [^>]*)?>)([^<]*)(</w:t>)')

def ptext(pxml):
    return html.unescape(re.sub(r'<[^>]+>', '', pxml))

class Doc:
    def __init__(self, name):
        self.name = name
        self.xml = open(f'{SRC}/{name}/word/document.xml', encoding='utf-8').read()
        self.log = []

    def _fail(self, msg):
        print(f'[{self.name}] ERRO: {msg}')
        sys.exit(1)

    def lit(self, old, new, n=1):
        c = self.xml.count(old)
        if c != n:
            self._fail(f'literal esperado {n}x, achei {c}x: {old[:90]!r}')
        self.xml = self.xml.replace(old, new)

    def rx(self, pat, new, n=1):
        res, c = re.subn(pat, new, self.xml)
        if c != n:
            self._fail(f'regex esperada {n}x, achei {c}x: {pat[:90]!r}')
        self.xml = res

    def _para(self, contains, nth=None, exact=False):
        hits = [m for m in P_RE.finditer(self.xml)
                if (ptext(m.group(0)).strip() == contains if exact else contains in ptext(m.group(0)))]
        if nth is None:
            if len(hits) != 1:
                self._fail(f'parágrafo com {contains[:70]!r}: achei {len(hits)}, esperava 1')
            return hits[0]
        if len(hits) <= nth:
            self._fail(f'parágrafo {nth} com {contains[:70]!r} não existe ({len(hits)})')
        return hits[nth]

    def para_sub(self, contains, old, new, n=1, exact=False):
        m = self._para(contains, exact=exact)
        seg = m.group(0)
        c = seg.count(old)
        if c != n:
            self._fail(f'em parágrafo {contains[:50]!r}: {old[:60]!r} esperado {n}x, achei {c}x')
        self.xml = self.xml[:m.start()] + seg.replace(old, new) + self.xml[m.end():]

    def para_seq(self, contains, old, news):
        """substitui as N ocorrências de `old` do parágrafo, na ordem, por `news`"""
        m = self._para(contains)
        seg = m.group(0)
        c = seg.count(old)
        if c != len(news):
            self._fail(f'em parágrafo {contains[:50]!r}: {old!r} {c}x, esperava {len(news)}x')
        parts = seg.split(old)
        out = parts[0]
        for nw, rest in zip(news, parts[1:]):
            out += nw + rest
        self.xml = self.xml[:m.start()] + out + self.xml[m.end():]

    def para_prefix(self, contains, marker):
        m = self._para(contains)
        seg = m.group(0)
        tm = T_RE.search(seg)
        seg2 = seg[:tm.start(2)] + marker + seg[tm.start(2):]
        self.xml = self.xml[:m.start()] + seg2 + self.xml[m.end():]

    def tbl_seq(self, idx, old, news):
        tbls = list(TBL_RE.finditer(self.xml))
        m = tbls[idx]
        seg = m.group(0)
        c = seg.count(old)
        if c != len(news):
            self._fail(f'tabela {idx}: {old!r} {c}x, esperava {len(news)}x')
        parts = seg.split(old)
        out = parts[0]
        for nw, rest in zip(news, parts[1:]):
            out += nw + rest
        self.xml = self.xml[:m.start()] + out + self.xml[m.end():]

    def tbl_sub(self, idx, old, new, n=1):
        tbls = list(TBL_RE.finditer(self.xml))
        m = tbls[idx]
        seg = m.group(0)
        c = seg.count(old)
        if c != n:
            self._fail(f'tabela {idx}: {old!r} esperado {n}x, achei {c}x')
        self.xml = self.xml[:m.start()] + seg.replace(old, new) + self.xml[m.end():]

    def check(self, allowed=('[ano]',)):
        txt = ptext(self.xml)
        left = re.findall(r'\[[^\]]*\]|\( \)', txt)
        left = [x for x in left if x not in allowed]
        if left:
            self._fail(f'sobrou placeholder sem campo: {left}')
        # todo {{ }} precisa estar inteiro dentro de UM <w:t>
        for m in re.finditer(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', self.xml):
            s = m.group(1)
            if s.count('{{') != s.count('}}'):
                self._fail(f'campo quebrado entre runs: {s[:80]!r}')
        toks = re.findall(r'\{\{([^}]*)\}\}', self.xml)
        return toks

    def save(self):
        d = f'{OUT}/_work/{self.name}'
        if os.path.exists(d):
            shutil.rmtree(d)
        shutil.copytree(f'{SRC}/{self.name}', d)
        open(f'{d}/word/document.xml', 'w', encoding='utf-8').write(self.xml)
        outp = f'{OUT}/{self.name}.docx'
        if os.path.exists(outp):
            os.remove(outp)
        with zipfile.ZipFile(outp, 'w', zipfile.ZIP_DEFLATED) as z:
            # [Content_Types].xml primeiro, sem entradas de pasta
            names = []
            for root, _, files in os.walk(d):
                for f in files:
                    full = os.path.join(root, f)
                    names.append(os.path.relpath(full, d))
            names.sort(key=lambda x: (x != '[Content_Types].xml', x))
            for n in names:
                z.write(os.path.join(d, n), n)
        shutil.rmtree(d)

# ------------------------------------------------------------------ comuns
def comuns(D):
    D.lit('WhatsApp [●], e-mail [●] e portal [●]',
          'WhatsApp {{WHATSAPP CONTEQ}}, e-mail {{E-MAIL CONTEQ}} e portal {{PORTAL CONTEQ}}')
    D.lit('o WhatsApp [●], o e-mail [●] e o portal [●]',
          'o WhatsApp {{WHATSAPP CONTEQ}}, o e-mail {{E-MAIL CONTEQ}} e o portal {{PORTAL CONTEQ}}')
    D.lit('e no CRC/AC sob o nº 001142/O-9, com e-mail oficial [●], doravante denominada',
          'e no CRC/AC sob o nº 001142/O-9, com e-mail oficial {{E-MAIL CONTEQ}}, doravante denominada')
    D.lit('a partir de [●]/[●]/[●], correspondente à competência [●].',
          'a partir de {{DATA DE INÍCIO}}, correspondente à competência {{COMPETÊNCIA INICIAL}}.')
    D.lit('Rio Branco – Acre, [●] de [●] de [●].', 'Rio Branco – Acre, {{DATA DE ASSINATURA}}.')
    D.lit('no mês de [●], pela variação', 'no mês de {{MÊS DO REAJUSTE}}, pela variação')
    if '>Dia 5</w:t>' in D.xml:
        D.lit('>Dia 5</w:t>', '>Dia {{DIA DE VENCIMENTO}}</w:t>')

def vencimento(D, cinco_n, sinopse_n=1):
    # "dia 5 (cinco)" nas cláusulas; depois o "dia 5" solto da sinopse
    D.rx(r'(vencimento|vencem) no dia 5 \(cinco\)',
         r'\1 no dia {{DIA DE VENCIMENTO}} ({{DIA DE VENCIMENTO EXTENSO}})', cinco_n)
    D.rx(r'vencimento no dia 5(?=[ ,.])', 'vencimento no dia {{DIA DE VENCIMENTO}}', sinopse_n)

def money(name):
    return '{{%s}} ({{%s EXTENSO}})' % (name, name)

def assinaturas_pj(D):
    D.lit('>[Razão social]</w:t>', '>{{RAZÃO SOCIAL}}</w:t>')
    D.lit('>[Representante] – CPF [●]</w:t>', '>{{REPRESENTANTE NOME}} – CPF {{CPF REPRESENTANTE}}</w:t>')
    D.tbl_seq(10, '>[Nome]</w:t>', ['>{{@SOLIDARIO:table}}{{DEVEDOR SOLIDÁRIO NOME?}}</w:t>',
                                    '>{{@CONJUGE:cell}}{{CÔNJUGE NOME?}}</w:t>'])
    D.tbl_seq(10, '>CPF [●]</w:t>', ['>CPF {{DEVEDOR SOLIDÁRIO CPF?}}</w:t>', '>CPF {{CÔNJUGE CPF?}}</w:t>'])
    D.tbl_sub(10, 'DEVEDOR SOLIDÁRIO (opcional)', 'DEVEDOR SOLIDÁRIO')
    D.tbl_sub(10, 'CÔNJUGE (se exigido)', 'CÔNJUGE')
    D.tbl_seq(11, '>[Nome]</w:t>', ['>{{@TESTEMUNHAS:table}}{{TESTEMUNHA 1 NOME?}}</w:t>', '>{{TESTEMUNHA 2 NOME?}}</w:t>'])
    D.tbl_seq(11, '>CPF [●]</w:t>', ['>CPF {{TESTEMUNHA 1 CPF?}}</w:t>', '>CPF {{TESTEMUNHA 2 CPF?}}</w:t>'])
    D.para_prefix('na qualidade de devedor solidário', '{{@SOLIDARIO}}')
    D.para_sub('Havendo 3 (três) mensalidades em atraso', '>Parágrafo primeiro.<',
               '>{{#SOLIDARIO}}Parágrafo primeiro.{{/SOLIDARIO}}{{#!SOLIDARIO}}Parágrafo único.{{/!SOLIDARIO}}<')

def preambulo_pj(D):
    D.lit('>[RAZÃO SOCIAL]</w:t>', '>{{RAZÃO SOCIAL}}</w:t>')
    D.lit('inscrita no CNPJ sob o nº [●], com sede na [endereço completo], CEP [●], em [município] – [UF], neste ato',
          'inscrita no CNPJ sob o nº {{CNPJ}}, com sede na {{ENDEREÇO}}, CEP {{CEP}}, em {{MUNICÍPIO}} – {{UF}}, neste ato')
    D.lit('>[NOME]</w:t>', '>{{REPRESENTANTE NOME}}</w:t>')
    D.lit(', [nacionalidade], [estado civil], [profissão], inscrito no CPF sob o nº [●], com e-mail oficial [●], doravante denominado(a) ',
          ', {{NACIONALIDADE}}, {{ESTADO CIVIL}}, {{PROFISSÃO}}, inscrito no CPF sob o nº {{CPF REPRESENTANTE}}, com e-mail oficial {{E-MAIL CONTRATANTE}}, doravante denominado(a) ')

def preambulo_pf(D, extra=None):
    D.lit('>[NOME COMPLETO]</w:t>', '>{{NOME COMPLETO}}</w:t>')
    base = (', [nacionalidade], [estado civil], [profissão], inscrito no CPF sob o nº [●], residente na [endereço completo], '
            'CEP [●], em [município] – [UF], com e-mail oficial [●], ')
    novo = (', {{NACIONALIDADE}}, {{ESTADO CIVIL}}, {{PROFISSÃO}}, inscrito no CPF sob o nº {{CPF}}, residente na {{ENDEREÇO}}, '
            'CEP {{CEP}}, em {{MUNICÍPIO}} – {{UF}}, com e-mail oficial {{E-MAIL CONTRATANTE}}')
    if extra == 'produtor':
        D.lit(base + 'produtor rural inscrito no CAEPF sob o nº [●] e na inscrição estadual nº [●], doravante',
              novo + ', produtor rural inscrito no CAEPF sob o nº {{CAEPF}} e na inscrição estadual nº {{INSCRIÇÃO ESTADUAL}}, doravante')
    elif extra == 'pf':
        D.lit(base + '[profissão e registro no conselho, se houver], doravante',
              novo + '{{REGISTRO NO CONSELHO?|, }}, doravante')
    else:
        D.lit(base + 'doravante', novo + ', doravante')

def assinatura_pf(D, testemunhas_tbl=None):
    D.tbl_seq(9, '>[Nome]</w:t>', ['>{{NOME COMPLETO}}</w:t>'])
    D.tbl_seq(9, '>CPF [●]</w:t>', ['>CPF {{CPF}}</w:t>'])
    if testemunhas_tbl is not None:
        i = testemunhas_tbl
        D.tbl_seq(i, '>[Nome]</w:t>', ['>{{@TESTEMUNHAS:table}}{{TESTEMUNHA 1 NOME?}}</w:t>', '>{{TESTEMUNHA 2 NOME?}}</w:t>'])
        D.tbl_seq(i, '>CPF [●]</w:t>', ['>CPF {{TESTEMUNHA 1 CPF?}}</w:t>', '>CPF {{TESTEMUNHA 2 CPF?}}</w:t>'])

BUILD = {}
def build(name):
    def deco(fn):
        BUILD[name] = fn
        return fn
    return deco

# ------------------------------------------------------------------ Simples / Presumido / Real
def pj_regime(D):
    comuns(D); preambulo_pj(D); assinaturas_pj(D); vencimento(D, 1)
    D.para_sub('R$ [●]', '>R$ [●]<', '>R$ {{HONORÁRIO MENSAL}}<', exact=True)
    D.para_seq('O honorário mensal é de', '>R$ [●]<', ['>R$ {{HONORÁRIO MENSAL}}<'])
    D.para_seq('Encerramento do Exercício, de R$ [●]', '>R$ [●]<', ['>R$ {{HONORÁRIO ENCERRAMENTO}}<'])
    D.lit('honorário mensal de R$ [●] ([valor por extenso]), com',
          'honorário mensal de ' + money('HONORÁRIO MENSAL') + ', com')
    D.lit('no valor de R$ [●] ([valor por extenso]), com vencimento no dia 10',
          'no valor de R$ ' + money('HONORÁRIO ENCERRAMENTO') + ', com vencimento no dia 10')

for _n in ('simples', 'presumido', 'real'):
    BUILD[_n] = pj_regime

# ------------------------------------------------------------------ Produtor rural
@build('produtor')
def _(D):
    comuns(D); preambulo_pf(D, 'produtor'); assinatura_pf(D, testemunhas_tbl=10); vencimento(D, 1)
    D.para_sub('R$ [●]', '>R$ [●]<', '>R$ {{HONORÁRIO MENSAL}}<', exact=True)
    D.para_sub('R$ [●] por imóvel', '>R$ [●] por imóvel<', '>R$ {{HONORÁRIO ITR POR IMÓVEL}} por imóvel<', exact=True)
    D.para_seq('O honorário mensal é de', '>R$ [●]<', ['>R$ {{HONORÁRIO MENSAL}}<', '>R$ {{HONORÁRIO ANUAL IR}}<'])
    D.para_seq('O honorário mensal é de', '>R$ [●] por imóvel<', ['>R$ {{HONORÁRIO ITR POR IMÓVEL}} por imóvel<'])
    D.para_prefix('Se quiser que emitamos as suas notas', '{{@PACOTE_NFSE}}')
    D.lit('[nome, município e CIB/NIRF de cada imóvel]', '{{IMÓVEIS}}')
    D.lit('O pedido recebido até as [●] horas', 'O pedido recebido até as {{HORA LIMITE PEDIDO NFSE}} horas')
    D.para_prefix('VII – se contratado o pacote', '{{@PACOTE_NFSE}}')
    D.lit('honorário mensal de R$ [●] ([valor por extenso]), com',
          'honorário mensal de ' + money('HONORÁRIO MENSAL') + ', com')
    D.lit('honorário anual de R$ [●] ([valor por extenso]), com vencimento em [●], pela declaração',
          'honorário anual de R$ ' + money('HONORÁRIO ANUAL IR') + ', com vencimento em {{VENCIMENTO HONORÁRIO ANUAL}}, pela declaração')
    D.lit('e honorário de R$ [●] ([valor por extenso]) por imóvel, com vencimento em [●], pela Declaração do ITR',
          'e honorário de R$ ' + money('HONORÁRIO ITR POR IMÓVEL') + ' por imóvel, com vencimento em {{VENCIMENTO ITR}}, pela Declaração do ITR')
    D.lit('. O saldo não usado do pacote de notas é devolvido proporcionalmente.',
          '.{{#PACOTE_NFSE}} O saldo não usado do pacote de notas é devolvido proporcionalmente.{{/PACOTE_NFSE}}')
    D.lit('15 (quinze) dias, devolverá proporcionalmente o saldo não utilizado do pacote de notas fiscais e prestará',
          '15 (quinze) dias{{#PACOTE_NFSE}}, devolverá proporcionalmente o saldo não utilizado do pacote de notas fiscais{{/PACOTE_NFSE}} e prestará')
    D.lit('III – facultativamente, pacote de [●] notas fiscais por R$ [●] ([valor por extenso]), pago na contratação, com validade de 12 (doze) meses; a nota emitida sem saldo custará R$ [●].',
          '{{@PACOTE_NFSE}}III – facultativamente, pacote de {{QTD NOTAS PACOTE}} notas fiscais por R$ ' + money('VALOR PACOTE NFSE') +
          ', pago na contratação, com validade de 12 (doze) meses; a nota emitida sem saldo custará R$ {{VALOR NOTA EXCEDENTE}}.')

# ------------------------------------------------------------------ Empregador doméstico
@build('domestico')
def _(D):
    comuns(D); preambulo_pf(D); assinatura_pf(D); vencimento(D, 2)
    D.para_sub('R$ [●]', '>R$ [●]<', '>R$ {{HONORÁRIO MENSAL}}<', exact=True)
    D.para_seq('O honorário mensal é de', '>R$ [●]<',
               ['>R$ {{HONORÁRIO MENSAL}}<', '>R$ {{HONORÁRIO ENCERRAMENTO}}<', '>R$ {{VALOR RESCISÃO}}<'])
    D.lit('[nome e função de cada um]', '{{EMPREGADOS}}')
    D.lit('honorário mensal de R$ [●] ([valor por extenso]) para até [●] empregado(s), acrescido de R$ [●] por empregado adicional',
          'honorário mensal de ' + money('HONORÁRIO MENSAL') + ' para até {{QTD EMPREGADOS INCLUÍDOS}} empregado(s), acrescido de R$ {{VALOR EMPREGADO ADICIONAL}} por empregado adicional')
    D.lit('no valor de R$ [●] ([valor por extenso]), com vencimento no dia 10',
          'no valor de R$ ' + money('HONORÁRIO ENCERRAMENTO') + ', com vencimento no dia 10')
    D.lit('III – R$ [●] ([valor por extenso]) por rescisão', 'III – R$ ' + money('VALOR RESCISÃO') + ' por rescisão')

# ------------------------------------------------------------------ Departamento pessoal
@build('dp')
def _(D):
    comuns(D); preambulo_pj(D); assinaturas_pj(D); vencimento(D, 2)
    D.para_sub('R$ [●]', '>R$ [●]<', '>R$ {{HONORÁRIO MENSAL}}<', exact=True)
    D.para_seq('O honorário mensal é de', '>R$ [●]<',
               ['>R$ {{HONORÁRIO MENSAL}}<', '>R$ {{HONORÁRIO ENCERRAMENTO}}<', '>R$ {{VALOR RESCISÃO}}<'])
    D.lit('[nome], CRC [●].',
          '{{CONTADOR NOME}}, CRC {{CONTADOR CRC}}.')
    D.lit('honorário mensal de R$ [●] ([valor por extenso]) para até [●] empregados e pró-labores, acrescido de R$ [●] por vínculo adicional',
          'honorário mensal de ' + money('HONORÁRIO MENSAL') + ' para até {{QTD VÍNCULOS INCLUÍDOS}} empregados e pró-labores, acrescido de R$ {{VALOR VÍNCULO ADICIONAL}} por vínculo adicional')
    D.lit('no valor de R$ [●] ([valor por extenso]), com vencimento no dia 10',
          'no valor de R$ ' + money('HONORÁRIO ENCERRAMENTO') + ', com vencimento no dia 10')
    D.lit('III – R$ [●] ([valor por extenso]) por rescisão', 'III – R$ ' + money('VALOR RESCISÃO') + ' por rescisão')

# ------------------------------------------------------------------ Pessoa física
@build('pf')
def _(D):
    comuns(D); preambulo_pf(D, 'pf'); assinatura_pf(D); vencimento(D, 1)
    D.para_sub('R$ [●]', '>R$ [●]<', '>R$ {{HONORÁRIO MENSAL TOTAL}}<', exact=True)
    D.para_seq('O honorário mensal é de', '>R$ [●]<', ['>R$ {{HONORÁRIO MENSAL TOTAL}}<'])
    # sinopse
    D.para_prefix('Se você é profissional liberal:', '{{@MOD_LIBERAL}}')
    D.para_prefix('Se você recebe aluguéis:', '{{@MOD_LOCADOR}}')
    D.lit('Nos dois casos, fazemos a sua declaração',
          '{{#AMBOS}}Nos dois casos, fazemos{{/AMBOS}}{{#!AMBOS}}Fazemos{{/!AMBOS}} a sua declaração')
    # cláusula primeira
    D.lit('I – ( ) Módulo Profissional Liberal', '{{@MOD_LIBERAL}}{{NUM:OBJ}} – ( {{X:MOD_LIBERAL}} ) Módulo Profissional Liberal')
    D.lit('II – ( ) Módulo Locador', '{{@MOD_LOCADOR}}{{NUM:OBJ}} – ( {{X:MOD_LOCADOR}} ) Módulo Locador')
    D.lit('III – em ambos os módulos: Declaração', '{{NUM:OBJ}} – {{#AMBOS}}em ambos os módulos: {{/AMBOS}}Declaração')
    D.lit('IV – ( ) Pacote de NFS-e', '{{@PACOTE_NFSE}}{{NUM:OBJ}} – ( {{X:PACOTE_NFSE}} ) Pacote de NFS-e')
    D.lit('O pedido recebido até as [●] horas', 'O pedido recebido até as {{HORA LIMITE PEDIDO NFSE}} horas')
    # cláusula quinta
    D.lit('I – pelo Módulo Profissional Liberal, honorário mensal de R$ [●] ([valor por extenso]);',
          '{{@MOD_LIBERAL}}{{NUM:PAG}} – pelo Módulo Profissional Liberal, honorário mensal de R$ ' + money('HONORÁRIO MÓDULO LIBERAL') + ';')
    D.lit('II – pelo Módulo Locador, honorário mensal de R$ [●] ([valor por extenso]) para até [●] imóveis, acrescido de R$ [●] por imóvel adicional;',
          '{{@MOD_LOCADOR}}{{NUM:PAG}} – pelo Módulo Locador, honorário mensal de R$ ' + money('HONORÁRIO MÓDULO LOCADOR') +
          ' para até {{QTD IMÓVEIS INCLUÍDOS}} imóveis, acrescido de R$ {{VALOR IMÓVEL ADICIONAL}} por imóvel adicional;')
    D.lit('III – pela Declaração de Imposto de Renda: ( ) incluída no honorário mensal; ( ) R$ [●] ([valor por extenso]), com vencimento em [●];',
          '{{NUM:PAG}} – pela Declaração de Imposto de Renda: {{#IRPF_INCLUIDA}}( {{X:IRPF_INCLUIDA}} ) incluída no honorário mensal; {{/IRPF_INCLUIDA}}'
          '{{#IRPF_APARTE}}( {{X:IRPF_APARTE}} ) R$ ' + money('HONORÁRIO IRPF') +
          ', com vencimento em {{VENCIMENTO IRPF}};{{/IRPF_APARTE}}')
    D.lit('IV – pelo Pacote de NFS-e, se contratado, R$ [●] ([valor por extenso]) por [●] notas, pago na contratação, com validade de 12 (doze) meses; a nota emitida sem saldo custará R$ [●].',
          '{{@PACOTE_NFSE}}{{NUM:PAG}} – pelo Pacote de NFS-e, se contratado, R$ ' + money('VALOR PACOTE NFSE') +
          ' por {{QTD NOTAS PACOTE}} notas, pago na contratação, com validade de 12 (doze) meses; a nota emitida sem saldo custará R$ {{VALOR NOTA EXCEDENTE}}.')

    # --- trechos que falam de módulo/pacote só aparecem se o módulo/pacote foi contratado
    D.lit('como profissional liberal, como locador de imóveis ou nos dois casos.',
          '{{#MOD_LIBERAL}}como profissional liberal{{/MOD_LIBERAL}}{{#!MOD_LIBERAL}}como locador de imóveis{{/!MOD_LIBERAL}}'
          '{{#AMBOS}}, como locador de imóveis ou nos dois casos{{/AMBOS}}.')
    D.lit('Recibos, notas, aluguéis e despesas do mês até o ',
          '{{#MOD_LIBERAL}}Recibos, notas{{/MOD_LIBERAL}}{{#!MOD_LIBERAL}}Aluguéis{{/!MOD_LIBERAL}}{{#AMBOS}}, aluguéis{{/AMBOS}} e despesas do mês até o ')
    D.lit('. O saldo não usado do pacote de notas é devolvido. Se contratou',
          '.{{#PACOTE_NFSE}} O saldo não usado do pacote de notas é devolvido.{{/PACOTE_NFSE}} Se contratou')
    D.lit('(a) no Módulo Profissional Liberal, os recibos e notas emitidos e as despesas da atividade, até o dia 5 (cinco) do mês seguinte; (b) no Módulo Locador, os aluguéis recebidos, os contratos novos e encerrados e as despesas dos imóveis, até o dia 5 (cinco) do mês seguinte; (c) os informes',
          '{{#MOD_LIBERAL}}({{LET:OBR}}) no Módulo Profissional Liberal, os recibos e notas emitidos e as despesas da atividade, até o dia 5 (cinco) do mês seguinte; {{/MOD_LIBERAL}}'
          '{{#MOD_LOCADOR}}({{LET:OBR}}) no Módulo Locador, os aluguéis recebidos, os contratos novos e encerrados e as despesas dos imóveis, até o dia 5 (cinco) do mês seguinte; {{/MOD_LOCADOR}}'
          '({{LET:OBR}}) os informes')
    D.lit('(d) as informações sobre compra', '({{LET:OBR}}) as informações sobre compra')
    D.lit('(a) o volume de recibos, notas ou imóveis variar',
          '(a) o volume de {{#MOD_LIBERAL}}recibos, notas{{/MOD_LIBERAL}}{{#AMBOS}} ou {{/AMBOS}}{{#MOD_LOCADOR}}imóveis{{/MOD_LOCADOR}} variar')
    D.lit('constituição de pessoa jurídica ou a forma de exploração dos imóveis, competem',
          'constituição de pessoa jurídica{{#MOD_LOCADOR}} ou a forma de exploração dos imóveis{{/MOD_LOCADOR}}, competem')
    D.lit('15 (quinze) dias, devolverá proporcionalmente o saldo não utilizado do Pacote de NFS-e e prestará',
          '15 (quinze) dias{{#PACOTE_NFSE}}, devolverá proporcionalmente o saldo não utilizado do Pacote de NFS-e{{/PACOTE_NFSE}} e prestará')

# ------------------------------------------------------------------ main
if __name__ == '__main__':
    import json
    os.makedirs(OUT, exist_ok=True)
    used = {}
    for name, fn in BUILD.items():
        D = Doc(name)
        fn(D)
        toks = D.check()
        used[name] = sorted(set(toks))
        D.save()
        print(f'{name:10s} ok  ({len(set(toks))} campos distintos, {len(toks)} usos)')
    shutil.rmtree(f'{OUT}/_work', ignore_errors=True)
    json.dump(used, open(f'{OUT}/_campos_usados.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
