/* Definição dos 7 tipos de contrato: campos, opções e seções do formulário.
   Os nomes dos campos (k) são os mesmos que aparecem como {{CAMPO}} nos modelos em /templates. */
(function (root) {
  'use strict';

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
  var ESTADO_CIVIL = ['solteiro(a)', 'casado(a)', 'divorciado(a)', 'viúvo(a)', 'em união estável'];

  function f(k, label, type, extra) {
    var o = { k: k, label: label, type: type || 'text' };
    if (extra) for (var i in extra) o[i] = extra[i];
    return o;
  }
  function brl(n) { return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(s) {                           // "1.500,00" -> 1500 ; "1500.50" -> 1500.5 ; "1.500" -> 1500
    if (s == null) return 0;
    s = String(s).trim();
    if (!s) return 0;
    var t;
    if (s.indexOf(',') >= 0) t = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d+\.\d{1,2}$/.test(s)) t = s;
    else t = s.replace(/\./g, '');
    var v = parseFloat(t);
    return isNaN(v) || v < 0 ? 0 : v;
  }

  // ---------- blocos de campos reutilizados ----------
  var contratantePJ = {
    id: 'contratante', titulo: 'Contratante (empresa)', campos: [
      f('RAZÃO SOCIAL', 'Razão social', 'text', { req: true, full: true }),
      f('CNPJ', 'CNPJ', 'cnpj', { req: true }),
      f('E-MAIL CONTRATANTE', 'E-mail oficial da empresa', 'email', { req: true, hint: 'Recebe as notificações formais (rescisão, mora, reajuste).' }),
      f('ENDEREÇO', 'Endereço (rua, número, bairro)', 'text', { req: true, full: true }),
      f('CEP', 'CEP', 'cep', { req: true }),
      f('MUNICÍPIO', 'Município', 'text', { req: true, def: 'Rio Branco' }),
      f('UF', 'UF', 'uf', { req: true, def: 'AC' })
    ]
  };
  var representantePJ = {
    id: 'representante', titulo: 'Representante (sócio administrador)', campos: [
      f('REPRESENTANTE NOME', 'Nome completo', 'text', { req: true, full: true }),
      f('NACIONALIDADE', 'Nacionalidade', 'text', { req: true, sugestoes: ['brasileiro(a)'] }),
      f('ESTADO CIVIL', 'Estado civil', 'text', { req: true, sugestoes: ESTADO_CIVIL }),
      f('PROFISSÃO', 'Profissão', 'text', { req: true }),
      f('CPF REPRESENTANTE', 'CPF', 'cpf', { req: true })
    ]
  };
  function contratantePF(extra) {
    var c = [
      f('NOME COMPLETO', 'Nome completo', 'text', { req: true, full: true }),
      f('NACIONALIDADE', 'Nacionalidade', 'text', { req: true, sugestoes: ['brasileiro(a)'] }),
      f('ESTADO CIVIL', 'Estado civil', 'text', { req: true, sugestoes: ESTADO_CIVIL }),
      f('PROFISSÃO', 'Profissão', 'text', { req: true }),
      f('CPF', 'CPF', 'cpf', { req: true }),
      f('E-MAIL CONTRATANTE', 'E-mail oficial', 'email', { req: true, hint: 'Recebe as notificações formais (rescisão, mora, reajuste).' }),
      f('ENDEREÇO', 'Endereço (rua, número, bairro)', 'text', { req: true, full: true }),
      f('CEP', 'CEP', 'cep', { req: true }),
      f('MUNICÍPIO', 'Município', 'text', { req: true, def: 'Rio Branco' }),
      f('UF', 'UF', 'uf', { req: true, def: 'AC' })
    ];
    return { id: 'contratante', titulo: 'Contratante (pessoa física)', campos: c.concat(extra || []) };
  }
  var vigencia = {
    id: 'vigencia', titulo: 'Vigência e assinatura', campos: [
      f('DATA DE INÍCIO', 'Início da vigência', 'date', { req: true, fmt: 'dd/mm/aaaa' }),
      f('COMPETÊNCIA INICIAL', 'Competência inicial', 'text', { req: true, ph: 'MM/AAAA', hint: 'Preenchida a partir do início da vigência; pode ser alterada.',
        calc: function (v) { var d = v['DATA DE INÍCIO']; return d ? d.slice(5, 7) + '/' + d.slice(0, 4) : ''; } }),
      f('DATA DE ASSINATURA', 'Data de assinatura', 'date', { req: true, fmt: 'extenso', defHoje: true })
    ]
  };
  var campoVencimento = f('DIA DE VENCIMENTO', 'Dia de vencimento do honorário mensal', 'dia', { req: true, extenso: true,
    hint: 'Aparece na sinopse e nas cláusulas de honorários. Acima do dia 28 o contrato não prevê o que fazer em fevereiro.' });
  var campoReajuste = f('MÊS DO REAJUSTE', 'Mês do reajuste anual (IPCA)', 'mes', { req: true });

  function assinaturasPJ() {
    return {
      id: 'assinaturas', titulo: 'Assinaturas adicionais', opcoes: [
        { id: 'SOLIDARIO', tipo: 'check', label: 'Devedor solidário (sócio)', desc: 'Inclui o bloco de assinatura e o parágrafo da cláusula de inadimplemento.', def: false },
        { id: 'CONJUGE', tipo: 'check', label: 'Cônjuge do devedor solidário', desc: 'Só se exigido.', def: false, requer: 'SOLIDARIO' },
        { id: 'TESTEMUNHAS', tipo: 'check', label: 'Duas testemunhas', desc: 'A cláusula 15 dispensa testemunhas na assinatura eletrônica.', def: true }
      ],
      campos: [
        f('DEVEDOR SOLIDÁRIO NOME', 'Devedor solidário: nome', 'text', { showIf: 'SOLIDARIO', opt: true }),
        f('DEVEDOR SOLIDÁRIO CPF', 'Devedor solidário: CPF', 'cpf', { showIf: 'SOLIDARIO', opt: true }),
        f('CÔNJUGE NOME', 'Cônjuge: nome', 'text', { showIf: 'CONJUGE', opt: true }),
        f('CÔNJUGE CPF', 'Cônjuge: CPF', 'cpf', { showIf: 'CONJUGE', opt: true }),
        f('TESTEMUNHA 1 NOME', 'Testemunha 1: nome', 'text', { showIf: 'TESTEMUNHAS', opt: true }),
        f('TESTEMUNHA 1 CPF', 'Testemunha 1: CPF', 'cpf', { showIf: 'TESTEMUNHAS', opt: true }),
        f('TESTEMUNHA 2 NOME', 'Testemunha 2: nome', 'text', { showIf: 'TESTEMUNHAS', opt: true }),
        f('TESTEMUNHA 2 CPF', 'Testemunha 2: CPF', 'cpf', { showIf: 'TESTEMUNHAS', opt: true })
      ]
    };
  }
  function testemunhasPF() {
    return {
      id: 'assinaturas', titulo: 'Assinaturas adicionais', opcoes: [
        { id: 'TESTEMUNHAS', tipo: 'check', label: 'Duas testemunhas', desc: 'A cláusula 15 dispensa testemunhas na assinatura eletrônica.', def: true }
      ],
      campos: [
        f('TESTEMUNHA 1 NOME', 'Testemunha 1: nome', 'text', { showIf: 'TESTEMUNHAS', opt: true }),
        f('TESTEMUNHA 1 CPF', 'Testemunha 1: CPF', 'cpf', { showIf: 'TESTEMUNHAS', opt: true }),
        f('TESTEMUNHA 2 NOME', 'Testemunha 2: nome', 'text', { showIf: 'TESTEMUNHAS', opt: true }),
        f('TESTEMUNHA 2 CPF', 'Testemunha 2: CPF', 'cpf', { showIf: 'TESTEMUNHAS', opt: true })
      ]
    };
  }

  function regimePJ(id, nome, desc) {
    return {
      id: id, nome: nome, publico: 'Empresa', desc: desc, template: 'templates/' + id + '.docx',
      sections: [
        contratantePJ, representantePJ,
        { id: 'honorarios', titulo: 'Honorários e prazos', campos: [
          f('HONORÁRIO MENSAL', 'Honorário mensal', 'money', { req: true }),
          campoVencimento,
          f('HONORÁRIO ENCERRAMENTO', 'Honorário de encerramento do exercício', 'money', { req: true, hint: 'Cobrado em 10 de novembro de cada ano.' }),
          campoReajuste
        ] },
        vigencia, assinaturasPJ()
      ]
    };
  }

  var CONTRATOS = [
    regimePJ('simples', 'Simples Nacional', 'Contabilidade completa de empresas optantes pelo Simples Nacional: folha, fiscal, balanço e revisão de enquadramento.'),
    regimePJ('presumido', 'Lucro Presumido', 'Contabilidade completa de empresas no Lucro Presumido, com apuração trimestral de IRPJ e CSLL e IBS/CBS pelo regime regular.'),
    regimePJ('real', 'Lucro Real', 'Contabilidade completa de empresas no Lucro Real, com e-LALUR, balancetes mensais e reunião trimestral de resultados.'),

    {
      id: 'produtor', nome: 'Produtor Rural', publico: 'Pessoa física', template: 'templates/produtor.docx',
      desc: 'Livro Caixa e LCDPR, Funrural, folha pelo CAEPF, imposto de renda com atividade rural e ITR por imóvel.',
      sections: [
        contratantePF([
          f('CAEPF', 'CAEPF', 'text', { req: true }),
          f('INSCRIÇÃO ESTADUAL', 'Inscrição estadual', 'text', { req: true }),
          f('IMÓVEIS', 'Imóveis rurais (nome, município e CIB/NIRF de cada um)', 'textarea', { req: true, full: true })
        ]),
        { id: 'servicos', titulo: 'Serviço opcional', opcoes: [
          { id: 'PACOTE_NFSE', tipo: 'check', label: 'Pacote pré-pago de notas fiscais de produtor', desc: 'Emissão das notas em nome do produtor, válido por 12 meses.', def: false }
        ] },
        { id: 'honorarios', titulo: 'Honorários e prazos', campos: [
          f('HONORÁRIO MENSAL', 'Honorário mensal', 'money', { req: true }),
          campoVencimento,
          f('HONORÁRIO ANUAL IR', 'Honorário anual (imposto de renda e LCDPR)', 'money', { req: true }),
          f('VENCIMENTO HONORÁRIO ANUAL', 'Vencimento do honorário anual', 'text', { req: true, ph: 'ex.: 30 de abril de cada ano' }),
          f('HONORÁRIO ITR POR IMÓVEL', 'Honorário do ITR, por imóvel', 'money', { req: true }),
          f('VENCIMENTO ITR', 'Vencimento do honorário do ITR', 'text', { req: true, ph: 'ex.: 30 de junho de cada ano' }),
          f('QTD NOTAS PACOTE', 'Pacote de notas: quantidade', 'int', { req: true, showIf: 'PACOTE_NFSE' }),
          f('VALOR PACOTE NFSE', 'Pacote de notas: valor', 'money', { req: true, showIf: 'PACOTE_NFSE' }),
          f('VALOR NOTA EXCEDENTE', 'Nota emitida sem saldo: valor', 'money', { req: true, showIf: 'PACOTE_NFSE', semExtenso: true }),
          f('HORA LIMITE PEDIDO NFSE', 'Pedido de nota atendido no mesmo dia até (hora)', 'int', { req: true, showIf: 'PACOTE_NFSE', min: 0, max: 23, ph: 'ex.: 16' }),
          campoReajuste
        ] },
        vigencia, testemunhasPF()
      ]
    },

    {
      id: 'domestico', nome: 'Empregador Doméstico', publico: 'Pessoa física', template: 'templates/domestico.docx',
      desc: 'Registro no eSocial Doméstico, folha, DAE, férias e rescisões do empregado doméstico.',
      sections: [
        contratantePF([ f('EMPREGADOS', 'Empregados (nome e função de cada um)', 'textarea', { req: true, full: true }) ]),
        { id: 'honorarios', titulo: 'Honorários e prazos', campos: [
          f('HONORÁRIO MENSAL', 'Honorário mensal', 'money', { req: true }),
          f('QTD EMPREGADOS INCLUÍDOS', 'Empregados incluídos no honorário mensal', 'int', { req: true, def: '1', min: 1 }),
          f('VALOR EMPREGADO ADICIONAL', 'Valor por empregado adicional', 'money', { req: true, semExtenso: true }),
          campoVencimento,
          f('HONORÁRIO ENCERRAMENTO', 'Honorário de encerramento do exercício', 'money', { req: true, hint: 'Cobrado em 10 de novembro de cada ano.' }),
          f('VALOR RESCISÃO', 'Valor por rescisão', 'money', { req: true }),
          campoReajuste
        ] },
        vigencia
      ]
    },

    {
      id: 'pf', nome: 'Pessoa Física', publico: 'Pessoa física', template: 'templates/pf.docx',
      desc: 'Profissionais liberais e locadores de imóveis: Livro Caixa, Carnê-Leão, INSS/ISS, imposto de renda e, se quiser, notas de serviço.',
      derive: function (o) {
        return {
          IRPF_INCLUIDA: o.IRPF === 'incluida', IRPF_APARTE: o.IRPF === 'aparte',
          AMBOS: !!(o.MOD_LIBERAL && o.MOD_LOCADOR)
        };
      },
      validate: function (o) {
        var erros = [];
        if (!o.MOD_LIBERAL && !o.MOD_LOCADOR) erros.push('Marque ao menos um módulo (profissional liberal ou locador).');
        return erros;
      },
      sections: [
        { id: 'servicos', titulo: 'O que o cliente contrata', opcoes: [
          { id: 'MOD_LIBERAL', tipo: 'check', label: 'Módulo Profissional Liberal', desc: 'Livro Caixa, Carnê-Leão, guias de INSS e ISS.', def: true },
          { id: 'MOD_LOCADOR', tipo: 'check', label: 'Módulo Locador', desc: 'Carnê-Leão dos aluguéis e despesas dedutíveis dos imóveis.', def: false },
          { id: 'PACOTE_NFSE', tipo: 'check', label: 'Pacote de NFS-e', desc: 'Emissão das notas de serviço. Só com o módulo de profissional liberal.', def: false, requer: 'MOD_LIBERAL' },
          { id: 'IRPF', tipo: 'radio', label: 'Declaração de imposto de renda (IRPF)', def: 'incluida',
            escolhas: [ { v: 'incluida', label: 'Incluída no honorário mensal' }, { v: 'aparte', label: 'Cobrada à parte' } ] }
        ] },
        contratantePF([ f('REGISTRO NO CONSELHO', 'Registro no conselho (se houver)', 'text', { opt: true, ph: 'ex.: médico, inscrito no CRM/AC nº 1234', full: true }) ]),
        { id: 'honorarios', titulo: 'Honorários e prazos', campos: [
          f('HONORÁRIO MÓDULO LIBERAL', 'Módulo Profissional Liberal: honorário mensal', 'money', { req: true, showIf: 'MOD_LIBERAL' }),
          f('HONORÁRIO MÓDULO LOCADOR', 'Módulo Locador: honorário mensal', 'money', { req: true, showIf: 'MOD_LOCADOR' }),
          f('QTD IMÓVEIS INCLUÍDOS', 'Módulo Locador: imóveis incluídos', 'int', { req: true, showIf: 'MOD_LOCADOR', def: '1', min: 1 }),
          f('VALOR IMÓVEL ADICIONAL', 'Módulo Locador: valor por imóvel adicional', 'money', { req: true, showIf: 'MOD_LOCADOR', semExtenso: true }),
          f('HONORÁRIO IRPF', 'IRPF: honorário', 'money', { req: true, showIf: 'IRPF_APARTE' }),
          f('VENCIMENTO IRPF', 'IRPF: vencimento', 'text', { req: true, showIf: 'IRPF_APARTE', ph: 'ex.: 30 de abril de cada ano' }),
          f('VALOR PACOTE NFSE', 'Pacote de NFS-e: valor', 'money', { req: true, showIf: 'PACOTE_NFSE' }),
          f('QTD NOTAS PACOTE', 'Pacote de NFS-e: quantidade de notas', 'int', { req: true, showIf: 'PACOTE_NFSE' }),
          f('VALOR NOTA EXCEDENTE', 'Nota emitida sem saldo: valor', 'money', { req: true, showIf: 'PACOTE_NFSE', semExtenso: true }),
          f('HORA LIMITE PEDIDO NFSE', 'Pedido de nota atendido no mesmo dia até (hora)', 'int', { req: true, showIf: 'PACOTE_NFSE', min: 0, max: 23, ph: 'ex.: 16' }),
          f('HONORÁRIO MENSAL TOTAL', 'Honorário mensal total (resumo da sinopse)', 'money', { req: true,
            hint: 'Calculado: soma dos módulos marcados. Pode ser alterado.',
            calc: function (v, o) {
              var t = (o.MOD_LIBERAL ? num(v['HONORÁRIO MÓDULO LIBERAL']) : 0) + (o.MOD_LOCADOR ? num(v['HONORÁRIO MÓDULO LOCADOR']) : 0);
              return t > 0 ? brl(t) : '';
            } }),
          campoVencimento, campoReajuste
        ] },
        vigencia
      ]
    },

    {
      id: 'dp', nome: 'Departamento Pessoal', publico: 'Empresa', template: 'templates/dp.docx',
      desc: 'Somente o departamento pessoal: admissões, folha, eSocial, férias e rescisões. A contabilidade fica com outro contador.',
      sections: [
        contratantePJ, representantePJ,
        { id: 'contador', titulo: 'Contador da empresa', campos: [
          f('CONTADOR NOME', 'Nome do contador responsável pela contabilidade', 'text', { req: true, full: true }),
          f('CONTADOR CRC', 'CRC', 'text', { req: true })
        ] },
        { id: 'honorarios', titulo: 'Honorários e prazos', campos: [
          f('HONORÁRIO MENSAL', 'Honorário mensal', 'money', { req: true }),
          f('QTD VÍNCULOS INCLUÍDOS', 'Empregados e pró-labores incluídos', 'int', { req: true, min: 1 }),
          f('VALOR VÍNCULO ADICIONAL', 'Valor por vínculo adicional', 'money', { req: true, semExtenso: true }),
          campoVencimento,
          f('HONORÁRIO ENCERRAMENTO', 'Honorário de encerramento do exercício', 'money', { req: true, hint: 'Cobrado em 10 de novembro de cada ano.' }),
          f('VALOR RESCISÃO', 'Valor por rescisão', 'money', { req: true }),
          campoReajuste
        ] },
        vigencia, assinaturasPJ()
      ]
    }
  ];

  // o dia de vencimento abre a seção de honorários, em todos os contratos
  CONTRATOS.forEach(function (c) {
    c.sections.forEach(function (s) {
      var i = (s.campos || []).indexOf(campoVencimento);
      if (i > 0) { s.campos.splice(i, 1); s.campos.unshift(campoVencimento); }
    });
  });

  root.CONTRATOS = CONTRATOS;
  root.CONTRATOS_META = { MESES: MESES, UFS: UFS, num: num, brl: brl };
  root.CONTEQ_PADRAO = {
    'E-MAIL CONTEQ': 'comercial@conteqsolucoes.com',
    'WHATSAPP CONTEQ': '',
    'PORTAL CONTEQ': ''
  };
})(typeof window !== 'undefined' ? window : globalThis);
