/* Gerador de contratos CONTEQ: escolhe o tipo, preenche os campos, vê o documento e baixa o .docx. */
(function () {
  'use strict';

  var CONTRATOS = window.CONTRATOS, META = window.CONTRATOS_META, MESES = META.MESES, UFS = META.UFS;
  var KEY_RASC = 'ctq.contratos.v1.rascunho.', KEY_CFG = 'ctq.contratos.v1.conteq';
  var BLANK = window.ContractEngine.BLANK;

  // ---------- utilidades ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var ls = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function todayISO() {
    var d = new Date(); var m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + dd;
  }

  // ---------- máscaras e validações ----------
  var mask = {
    cpf: function (s) { var d = digits(s).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); },
    cnpj: function (s) { var d = digits(s).slice(0, 14); return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2'); },
    cep: function (s) { var d = digits(s).slice(0, 8); return d.replace(/(\d{5})(\d)/, '$1-$2'); }
  };
  function cpfOk(s) {
    var d = digits(s); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    for (var t = 9; t < 11; t++) { var sum = 0; for (var i = 0; i < t; i++) sum += +d[i] * (t + 1 - i); var r = (sum * 10) % 11 % 10; if (r !== +d[t]) return false; }
    return true;
  }
  function cnpjOk(s) {
    var d = digits(s); if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
    function dv(n) { var w = n === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2]; var sum = 0; for (var i = 0; i < n; i++) sum += +d[i] * w[i]; var r = sum % 11; return r < 2 ? 0 : 11 - r; }
    return dv(12) === +d[12] && dv(13) === +d[13];
  }

  // ---------- estado ----------
  var state = { tipo: null, schema: null, form: null, conteq: null, showMissing: false, tplCache: {}, seq: 0 };
  state.conteq = Object.assign({}, window.CONTEQ_PADRAO, ls.get(KEY_CFG) || {});

  function allFields(schema) { var r = []; schema.sections.forEach(function (s) { (s.campos || []).forEach(function (f) { r.push(f); }); }); return r; }
  function allOpts(schema) { var r = []; schema.sections.forEach(function (s) { (s.opcoes || []).forEach(function (o) { r.push(o); }); }); return r; }

  function newForm(schema) {
    var f = { v: {}, o: {}, manual: {}, modo: 'remover' };
    allFields(schema).forEach(function (fl) {
      if (fl.def != null) f.v[fl.k] = fl.def;
      if (fl.defHoje) f.v[fl.k] = todayISO();
    });
    allOpts(schema).forEach(function (o) { f.o[o.id] = o.def; });
    return f;
  }
  function loadForm(schema) {
    var base = newForm(schema), saved = ls.get(KEY_RASC + schema.id);
    if (saved) {
      Object.assign(base.v, saved.v || {}); Object.assign(base.o, saved.o || {});
      base.manual = saved.manual || {}; base.modo = saved.modo || 'remover';
      base.origem = saved.origem || null;
    }
    return base;
  }
  var saveT;
  function saveForm() {
    clearTimeout(saveT);
    saveT = setTimeout(function () { if (state.schema) ls.set(KEY_RASC + state.schema.id, state.form); }, 250);
  }

  function optMap() {
    var o = Object.assign({}, state.form.o);
    // opções que dependem de outra só valem se a outra estiver marcada
    allOpts(state.schema).forEach(function (op) { if (op.requer && !o[op.requer]) o[op.id] = false; });
    if (state.schema.derive) Object.assign(o, state.schema.derive(o));
    return o;
  }
  function visible(f, o) { return !f.showIf || !!o[f.showIf]; }
  function rawValue(f, o) {
    var form = state.form;
    if (f.calc && !form.manual[f.k]) return f.calc(form.v, o) || '';
    return form.v[f.k] == null ? '' : String(form.v[f.k]);
  }

  // ---------- valores que vão para o documento ----------
  function fmtDate(iso, fmt) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return '';
    if (fmt === 'extenso') return (+m[3] === 1 ? '1º' : String(+m[3])) + ' de ' + MESES[+m[2] - 1] + ' de ' + m[1];
    return m[3] + '/' + m[2] + '/' + m[1];
  }
  function buildCtx() {
    var o = optMap(), values = {};
    allFields(state.schema).forEach(function (f) {
      if (!visible(f, o)) return;
      var raw = rawValue(f, o).trim(), out = raw;
      if (!raw) return;
      if (f.type === 'money') {
        var n = META.num(raw);
        out = META.brl(n);
        if (n > 0) values[f.k + ' EXTENSO'] = window.Extenso.reais(n);
      } else if (f.type === 'int' || f.type === 'dia') {
        var n2 = parseInt(raw, 10); if (isNaN(n2)) return;
        out = String(n2);
        if (f.extenso) values[f.k + ' EXTENSO'] = window.Extenso.inteiro(n2);
      } else if (f.type === 'date') out = fmtDate(raw, f.fmt);
      values[f.k] = out;
    });
    ['E-MAIL CONTEQ', 'WHATSAPP CONTEQ', 'PORTAL CONTEQ'].forEach(function (k) { values[k] = (state.conteq[k] || '').trim(); });
    return { values: values, options: o, remove: state.form.modo === 'remover' };
  }
  function missingList() {
    var o = optMap(), out = [];
    allFields(state.schema).forEach(function (f) {
      if (f.req && visible(f, o) && !rawValue(f, o).trim()) out.push(f);
    });
    return out;
  }
  function conteqMissing() {
    return ['WHATSAPP CONTEQ', 'PORTAL CONTEQ', 'E-MAIL CONTEQ'].filter(function (k) { return !(state.conteq[k] || '').trim(); });
  }

  // ---------- navegação ----------
  function renderNav() {
    var nav = $('#navList'); nav.innerHTML = '';
    nav.appendChild(h('div', { class: 'navhead', text: 'Tipo de contrato' }));
    CONTRATOS.forEach(function (c) {
      nav.appendChild(h('button', { class: 'navbtn' + (state.tipo === c.id ? ' active' : ''), type: 'button',
        onclick: function () { location.hash = '#/' + c.id; } }, [
        h('span', { class: 'ic', text: c.publico === 'Empresa' ? '▣' : '●' }),
        h('span', null, [c.nome, h('small', { text: c.publico })])
      ]));
    });
  }
  // ---------- ponte com o painel de propostas ----------
  var GRUPO_TIPO = { simples: 'simples', presumido: 'presumido', real: 'real', rural: 'produtor' };
  var UF_NOME = { acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA', ceara: 'CE', 'distrito federal': 'DF',
    'espirito santo': 'ES', goias: 'GO', maranhao: 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG',
    para: 'PA', paraiba: 'PB', parana: 'PR', pernambuco: 'PE', piaui: 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN',
    'rio grande do sul': 'RS', rondonia: 'RO', roraima: 'RR', 'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE', tocantins: 'TO' };
  function db() { return window.ContratosAuth && window.ContratosAuth.db; }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function parseHash() {
    var m = /^#\/([a-z]*)(?:\?(.*))?$/.exec(location.hash || '');
    return { id: m ? m[1] : '', q: new URLSearchParams((m && m[2]) || '') };
  }
  function localParts(local) {                 // "Rio Branco – Acre", "Rio Branco/AC", "Rio Branco - AC"
    var parts = String(local || '').split(/\s+[–—-]\s+|\s*\/\s*|\s*,\s*/);
    var cidade = (parts[0] || '').trim(), est = (parts[1] || '').trim(), uf = '';
    if (/^[A-Za-z]{2}$/.test(est)) uf = est.toUpperCase(); else uf = UF_NOME[norm(est)] || '';
    return { cidade: cidade, uf: uf };
  }
  function fmtDia(ms) { if (!ms) return ''; var d = new Date(ms); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); }
  function dataAceite(p) { return p.dataAceite ? p.dataAceite.split('-').reverse().join('/') : ''; }
  function nomeProposta(p) { var c = p.clienteSnapshot || {}; return c.empresaGrupo || c.nome || 'cliente sem nome'; }

  function loadOrigem(pid) {
    if (!db()) return Promise.resolve(null);
    return db().collection('proposals').doc(pid).get().then(function (snap) {
      if (!snap.exists) return null;
      var p = Object.assign({ id: snap.id }, snap.data());
      if (!p.clientId) return { p: p, client: null };
      return db().collection('clients').doc(p.clientId).get()
        .then(function (c) { return { p: p, client: c.exists ? c.data() : null }; })
        .catch(function () { return { p: p, client: null }; });
    });
  }
  function prefill(schema, o) {
    var p = o.p, cs = p.clienteSnapshot || {}, cl = o.client || {}, v = {};
    if (schema.publico === 'Empresa') {
      v['RAZÃO SOCIAL'] = cs.empresaGrupo || cs.nome || '';
      if (cs.empresaGrupo && cs.nome) v['REPRESENTANTE NOME'] = cs.nome;
    } else v['NOME COMPLETO'] = cs.nome || '';
    if (cl.email) v['E-MAIL CONTRATANTE'] = cl.email;
    var lp = localParts(cs.local || cl.local);
    if (lp.cidade) v['MUNICÍPIO'] = lp.cidade;
    if (lp.uf) v['UF'] = lp.uf;
    var inv = p.investimento || {};
    if (schema.id !== 'pf' && inv.periodicidade === 'mensal' && Number(inv.valor) > 0) v['HONORÁRIO MENSAL'] = META.brl(Number(inv.valor));
    var dia = parseInt((p.comercial || {}).diaVencimento, 10);
    if (dia >= 1 && dia <= 31) v['DIA DE VENCIMENTO'] = String(dia);
    var ok = {}; allFields(schema).forEach(function (f) { ok[f.k] = 1; });
    Object.keys(v).forEach(function (k) { if (!ok[k] || !v[k]) delete v[k]; });
    return v;
  }
  function hasData(schema, saved) {
    if (!saved || !saved.v) return false;
    var base = newForm(schema).v;
    return Object.keys(saved.v).some(function (k) { return saved.v[k] && String(saved.v[k]) !== String(base[k] == null ? '' : base[k]); });
  }
  function applyOrigem(schema, o) {
    var saved = ls.get(KEY_RASC + schema.id);
    var mesma = saved && saved.origem && saved.origem.propostaId === o.p.id;
    if (mesma) return true;                       // já está preenchido a partir desta proposta: mantém o que foi editado
    if (hasData(schema, saved) && !confirm('Já existe um rascunho de contrato ' + schema.nome + ' neste navegador.\n\nSubstituir pelos dados da proposta de ' + nomeProposta(o.p) + '?')) return false;
    var form = newForm(schema);
    Object.assign(form.v, prefill(schema, o));
    form.origem = { propostaId: o.p.id, nome: nomeProposta(o.p), aceita: dataAceite(o.p) };
    ls.set(KEY_RASC + schema.id, form);
    return true;
  }

  function route() {
    var r = parseHash(), pid = r.q.get('proposta');
    var schema = CONTRATOS.filter(function (c) { return c.id === r.id; })[0];
    if (pid) {
      $('#main').innerHTML = ''; $('#main').appendChild(h('div', { class: 'preview-msg', text: 'Buscando a proposta…' }));
      loadOrigem(pid).then(function (o) {
        if (!o) { toast('Proposta não encontrada'); history.replaceState(null, '', '#/' + (schema ? schema.id : '')); return route(); }
        if (schema) { applyOrigem(schema, o); history.replaceState(null, '', '#/' + schema.id); openEditor(schema); }
        else { state.pendente = o; history.replaceState(null, '', '#/'); openHome(); }
      }).catch(function (e) {
        if (window.console) console.error(e);
        toast('Não foi possível abrir a proposta'); history.replaceState(null, '', '#/' + (schema ? schema.id : '')); route();
      });
      return;
    }
    if (schema) openEditor(schema); else openHome();
  }

  function openHome() {
    state.tipo = null; state.schema = null; state.form = null; renderNav();
    var m = $('#main'); m.innerHTML = '';
    var pend = state.pendente; state.pendente = null;
    m.appendChild(h('div', { class: 'page-head' }, [h('div', null, [
      h('h2', { text: pend ? 'Qual contrato para ' + nomeProposta(pend.p) + '?' : 'Contratos' }),
      h('p', { text: pend ? 'O regime desta proposta não tem um modelo de contrato correspondente. Escolha o tipo e os dados da proposta entram no formulário.'
                          : 'Gere o contrato de uma proposta aceita ou escolha um tipo para preencher do zero.' })
    ])]));
    if (!pend) { var q = h('div', { id: 'queue' }); m.appendChild(q); loadQueue(q); }
    m.appendChild(h('h3', { class: 'section-h', text: pend ? 'Tipo de contrato' : 'Novo contrato do zero' }));
    var grid = h('div', { class: 'type-grid' });
    CONTRATOS.forEach(function (c) {
      grid.appendChild(h('button', { class: 'type-card', type: 'button', onclick: function () { location.hash = '#/' + c.id + (pend ? '?proposta=' + pend.p.id : ''); } }, [
        h('span', { class: 'tag', text: c.publico }), h('h3', { text: c.nome }), h('p', { text: c.desc }), h('span', { class: 'go', text: 'Preencher →' })
      ]));
    });
    m.appendChild(grid);
    document.title = 'Conteq · Contratos';
  }

  function loadQueue(box) {
    if (!db()) return;
    box.appendChild(h('div', { class: 'hint', text: 'Carregando propostas aceitas…' }));
    db().collection('proposals').where('status', '==', 'aceita').get().then(function (snap) {
      var all = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
      var pend = all.filter(function (p) { return !p.contrato; }).sort(function (a, b) { return String(b.dataAceite || '').localeCompare(String(a.dataAceite || '')); });
      var feitos = all.filter(function (p) { return p.contrato; }).sort(function (a, b) { return (b.contrato.geradoEm || 0) - (a.contrato.geradoEm || 0); }).slice(0, 8);
      box.innerHTML = '';
      var q1 = h('section', { class: 'queue' });
      q1.appendChild(h('h3', null, ['Aceitas, aguardando contrato', h('span', { class: 'count', text: String(pend.length) })]));
      if (!pend.length) q1.appendChild(h('div', { class: 'hint', text: 'Nenhuma proposta aceita sem contrato. Quando o cliente aceitar uma proposta, ela aparece aqui.' }));
      pend.forEach(function (p) {
        var sug = GRUPO_TIPO[(p.plano || {}).grupo] || '';
        var sel = h('select', { 'aria-label': 'Tipo de contrato' }, [h('option', { value: '', text: 'Escolha o tipo…' })].concat(
          CONTRATOS.map(function (c) { var o = h('option', { value: c.id, text: c.nome }); if (c.id === sug) o.selected = true; return o; })));
        var inv = p.investimento || {};
        q1.appendChild(h('div', { class: 'qrow' }, [
          h('div', { class: 'who' }, [h('b', { text: nomeProposta(p) }),
            h('span', { text: [(p.plano && p.plano.regime) || '', inv.valor ? 'R$ ' + META.brl(Number(inv.valor)) + (inv.periodicidade === 'mensal' ? '/mês' : '') : '', dataAceite(p) ? 'aceita em ' + dataAceite(p) : ''].filter(Boolean).join(' · ') })]),
          sel,
          h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: function () {
            if (!sel.value) { sel.focus(); toast('Escolha o tipo de contrato'); return; }
            location.hash = '#/' + sel.value + '?proposta=' + p.id;
          } }, ['Gerar contrato'])
        ]));
      });
      box.appendChild(q1);
      if (feitos.length) {
        var q2 = h('section', { class: 'queue' });
        q2.appendChild(h('h3', null, ['Contratos gerados recentemente', h('span', { class: 'count dark', text: String(feitos.length) })]));
        feitos.forEach(function (p) {
          q2.appendChild(h('div', { class: 'qrow done' }, [
            h('div', { class: 'who' }, [h('b', { text: nomeProposta(p) }),
              h('span', { text: 'Contrato ' + (p.contrato.tipoNome || p.contrato.tipo) + ' gerado em ' + fmtDia(p.contrato.geradoEm) + (p.contrato.geradoPorNome ? ' por ' + p.contrato.geradoPorNome : '') })]),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: function () { location.hash = '#/' + p.contrato.tipo + '?proposta=' + p.id; } }, ['Abrir de novo'])
          ]));
        });
        box.appendChild(q2);
      }
    }).catch(function (e) {
      if (window.console) console.error('fila', e);
      box.innerHTML = ''; box.appendChild(h('div', { class: 'banner-home', text: 'Não foi possível carregar as propostas aceitas. Verifique a conexão.' }));
    });
  }

  // ---------- editor ----------
  function openEditor(schema) {
    state.tipo = schema.id; state.schema = schema; state.form = loadForm(schema); state.showMissing = false;
    renderNav();
    var m = $('#main'); m.innerHTML = '';
    document.title = 'Contrato ' + schema.nome + ' · Conteq';

    m.appendChild(h('div', { class: 'page-head' }, [
      h('div', null, [h('h2', { text: 'Contrato · ' + schema.nome }), h('p', { text: schema.desc })]),
      h('div', { class: 'actions' }, [
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: function () { location.hash = '#/'; } }, ['← Trocar tipo']),
        h('button', { class: 'btn btn-danger', type: 'button', onclick: clearForm }, ['Limpar campos']),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: function () { window.print(); } }, ['Imprimir / PDF']),
        h('button', { class: 'btn btn-primary', id: 'btnDownload', type: 'button', onclick: download }, ['⬇ Baixar .docx'])
      ])
    ]));

    var editor = h('div', { class: 'editor show-form', id: 'editor' });
    editor.appendChild(h('div', { class: 'tabs-m' }, [
      h('button', { type: 'button', class: 'on', id: 'tabForm', onclick: function () { switchTab('form'); } }, ['Preencher']),
      h('button', { type: 'button', id: 'tabPrev', onclick: function () { switchTab('prev'); } }, ['Ver documento'])
    ]));
    var formCol = h('div', { class: 'form-col', id: 'formCol' });
    if (state.form.origem) formCol.appendChild(h('div', { class: 'origem' }, [
      'Preenchido a partir da proposta ', h('b', { text: state.form.origem.nome }), state.form.origem.aceita ? ' (aceita em ' + state.form.origem.aceita + ')' : '',
      '. A proposta não traz CPF/CNPJ, endereço nem os dados do representante: complete antes de baixar.']));
    formCol.appendChild(h('div', { class: 'status', id: 'status' }));
    schema.sections.forEach(function (s) { formCol.appendChild(buildSection(s)); });
    if (allOpts(schema).length) formCol.appendChild(buildModeCard());
    editor.appendChild(formCol);
    editor.appendChild(h('div', { class: 'preview-col' }, [
      h('div', { class: 'preview-bar' }, [h('span', null, [h('b', { text: 'Documento' }), ' · atualiza enquanto você digita']), h('span', { id: 'prevInfo' })]),
      h('div', { id: 'preview' }, [h('div', { class: 'preview-msg', text: 'Gerando o documento…' })])
    ]));
    m.appendChild(editor);
    syncAll(true);
  }
  function switchTab(which) {
    var ed = $('#editor');
    ed.classList.toggle('show-form', which === 'form'); ed.classList.toggle('show-prev', which === 'prev');
    $('#tabForm').classList.toggle('on', which === 'form'); $('#tabPrev').classList.toggle('on', which === 'prev');
    if (which === 'prev') fitPreview();
  }
  function clearForm() {
    if (!confirm('Apagar tudo o que foi preenchido neste contrato?')) return;
    ls.del(KEY_RASC + state.schema.id); openEditor(state.schema); toast('Campos limpos');
  }

  function buildSection(s) {
    var card = h('section', { class: 'card', 'data-sec': s.id });
    card.appendChild(h('h3', null, [s.titulo, h('span', { class: 'prog', 'data-prog': s.id })]));
    (s.opcoes || []).forEach(function (op) { card.appendChild(buildOption(op)); });
    if (s.campos && s.campos.length) {
      var g = h('div', { class: 'form-grid' });
      s.campos.forEach(function (f) { g.appendChild(buildField(f)); });
      card.appendChild(g);
    }
    return card;
  }

  function buildOption(op) {
    var form = state.form;
    if (op.tipo === 'radio') {
      var box = h('div', { 'data-opt': op.id });
      box.appendChild(h('div', { class: 'optgroup-title', text: op.label }));
      op.escolhas.forEach(function (ch) {
        var inp = h('input', { type: 'radio', name: 'opt-' + op.id, value: ch.v });
        inp.checked = form.o[op.id] === ch.v;
        inp.addEventListener('change', function () { form.o[op.id] = ch.v; onChange(); });
        box.appendChild(h('label', { class: 'opt' + (inp.checked ? ' on' : '') }, [inp, h('div', null, [h('b', { text: ch.label })])]));
      });
      return box;
    }
    var cb = h('input', { type: 'checkbox' });
    cb.checked = !!form.o[op.id];
    cb.addEventListener('change', function () { form.o[op.id] = cb.checked; onChange(); });
    return h('label', { class: 'opt', 'data-opt': op.id }, [cb, h('div', null, [h('b', { text: op.label }), op.desc ? h('span', { text: op.desc }) : null])]);
  }

  function buildModeCard() {
    var form = state.form;
    var card = h('section', { class: 'card' });
    card.appendChild(h('h3', { text: 'Itens não contratados' }));
    var seg = h('div', { class: 'seg' });
    [['remover', 'Remover do documento'], ['manter', 'Manter, com ( )']].forEach(function (p) {
      var inp = h('input', { type: 'radio', name: 'modo', value: p[0] }); inp.checked = form.modo === p[0];
      inp.addEventListener('change', function () { form.modo = p[0]; onChange(); });
      seg.appendChild(h('label', null, [inp, h('span', { text: p[1] })]));
    });
    card.appendChild(seg);
    card.appendChild(h('div', { class: 'hint', style: 'margin-top:8px', text:
      'Remover: o contrato sai só com o que foi marcado, com ( X ) nos itens contratados. Manter: o texto original fica inteiro, com ( X ) apenas nos marcados.' }));
    return card;
  }

  function buildField(f) {
    var form = state.form, id = 'f-' + f.k.replace(/[^A-Za-z0-9]/g, '_');
    var wrap = h('div', { class: 'field' + (f.full ? ' full' : ''), 'data-k': f.k });
    var label = h('label', { for: id }, [f.label, f.req ? h('span', { class: 'req', text: ' *' }) : null]);
    wrap.appendChild(label);
    var input;
    if (f.type === 'textarea') input = h('textarea', { id: id, rows: 3 });
    else if (f.type === 'uf') {
      input = h('select', { id: id }, UFS.map(function (u) { return h('option', { value: u, text: u }); }));
    } else if (f.type === 'dia') {
      var dias = [h('option', { value: '', text: 'Escolha o dia…' })];
      for (var d = 1; d <= 31; d++) dias.push(h('option', { value: String(d), text: 'Dia ' + d }));
      input = h('select', { id: id }, dias);
    } else if (f.type === 'mes') {
      input = h('select', { id: id }, [h('option', { value: '', text: 'Selecione…' })].concat(MESES.map(function (mm) { return h('option', { value: mm, text: mm }); })));
    } else if (f.type === 'date') input = h('input', { id: id, type: 'date' });
    else input = h('input', { id: id, type: f.type === 'email' ? 'email' : 'text', autocomplete: 'off',
      inputmode: f.type === 'money' ? 'decimal' : (f.type === 'int' ? 'numeric' : null), placeholder: f.ph || null });
    if (f.sugestoes) {
      var dl = h('datalist', { id: id + '-dl' }, f.sugestoes.map(function (x) { return h('option', { value: x }); }));
      input.setAttribute('list', id + '-dl'); wrap.appendChild(dl);
    }
    input.dataset.k = f.k;
    wrap.appendChild(input);
    var note = h('div', { class: 'ext', hidden: true }); wrap.appendChild(note);
    var warn = h('div', { class: 'warn', hidden: true }); wrap.appendChild(warn);
    if (f.calc) {
      var auto = h('div', { class: 'auto' }); wrap.appendChild(auto);
    }
    if (f.hint) wrap.appendChild(h('div', { class: 'hint', text: f.hint }));

    function refreshExtras() {
      var raw = input.value;
      if (f.type === 'money') {
        var n = META.num(raw); note.hidden = !(n > 0); if (n > 0) note.textContent = 'por extenso: ' + window.Extenso.reais(n);
      } else if ((f.type === 'int' || f.type === 'dia') && f.extenso) {
        var n2 = parseInt(raw, 10); note.hidden = isNaN(n2); if (!isNaN(n2)) note.textContent = 'por extenso: ' + window.Extenso.inteiro(n2);
      }
      var msg = '';
      if (raw && f.type === 'cpf' && digits(raw).length === 11 && !cpfOk(raw)) msg = 'CPF com dígitos verificadores inválidos. Confira.';
      if (raw && f.type === 'cnpj' && digits(raw).length === 14 && !cnpjOk(raw)) msg = 'CNPJ com dígitos verificadores inválidos. Confira.';
      if (raw && f.k === 'DIA DE VENCIMENTO' && parseInt(raw, 10) > 28) msg = 'Dia acima de 28: o contrato não prevê o que acontece em fevereiro.';
      warn.hidden = !msg; warn.textContent = msg;
      if (f.calc) {
        auto.innerHTML = '';
        if (form.manual[f.k]) { auto.appendChild(document.createTextNode('Editado manualmente. ')); auto.appendChild(h('button', { type: 'button', onclick: function () { delete form.manual[f.k]; onChange(); } }, ['voltar ao automático'])); }
        else auto.textContent = 'Automático';
      }
    }
    wrap._refresh = function () {
      var o = optMap();
      wrap.hidden = !visible(f, o);
      if (f.calc && !form.manual[f.k]) input.value = f.calc(form.v, o) || '';
      else if (document.activeElement !== input) input.value = form.v[f.k] == null ? '' : form.v[f.k];
      if (f.type === 'money' && document.activeElement !== input && input.value) input.value = META.brl(META.num(input.value));
      refreshExtras();
      wrap.classList.toggle('missing', state.showMissing && f.req && !wrap.hidden && !input.value.trim());
    };

    input.addEventListener('input', function () {
      var v = input.value;
      if (f.type === 'cpf') v = input.value = mask.cpf(v);
      else if (f.type === 'cnpj') v = input.value = mask.cnpj(v);
      else if (f.type === 'cep') v = input.value = mask.cep(v);
      else if (f.type === 'money') v = input.value = v.replace(/[^\d.,]/g, '');
      else if (f.type === 'int') v = input.value = digits(v);
      form.v[f.k] = v;
      if (f.calc) form.manual[f.k] = true;
      onChange(f.k);
    });
    input.addEventListener('change', function () {
      if (f.type === 'date' || f.type === 'mes' || f.type === 'uf' || f.type === 'dia') {
        form.v[f.k] = input.value; if (f.calc) form.manual[f.k] = true; onChange(f.k);
      }
    });
    input.addEventListener('blur', function () {
      if (f.type === 'money' && input.value) { input.value = META.brl(META.num(input.value)); form.v[f.k] = input.value; saveForm(); }
      if (f.type === 'int' && input.value) {
        var n = parseInt(input.value, 10);
        if (f.max != null && n > f.max) n = f.max; if (f.min != null && n < f.min) n = f.min;
        input.value = String(n); form.v[f.k] = input.value; onChange(f.k);
      }
    });
    return wrap;
  }

  // ---------- sincronização ----------
  var prevT;
  function onChange() {
    // opções dependentes desmarcam quando a "mãe" desmarca
    allOpts(state.schema).forEach(function (op) { if (op.requer && !state.form.o[op.requer]) state.form.o[op.id] = false; });
    syncAll(false); saveForm();
  }
  function syncAll(first) {
    var o = optMap(), schema = state.schema;
    // marca visual das opções
    $$('[data-opt]').forEach(function (n) {
      var op = allOpts(schema).filter(function (x) { return x.id === n.getAttribute('data-opt'); })[0];
      if (!op) return;
      if (op.tipo === 'radio') {
        $$('label.opt', n).forEach(function (lb) { var i = $('input', lb); lb.classList.toggle('on', i.checked = (state.form.o[op.id] === i.value)); });
        return;
      }
      var cb = $('input', n), blocked = op.requer && !state.form.o[op.requer];
      cb.checked = !!o[op.id] && !blocked; cb.disabled = !!blocked;
      n.classList.toggle('on', cb.checked); n.classList.toggle('off', !!blocked);
    });
    $$('.field').forEach(function (w) { if (w._refresh) w._refresh(); });
    renderStatus(o);
    schedulePreview(first ? 0 : 350);
  }
  function renderStatus(o) {
    var miss = missingList(), st = $('#status'); if (!st) return;
    var erros = state.schema.validate ? state.schema.validate(o) : [];
    var cm = conteqMissing();
    st.innerHTML = ''; st.classList.toggle('ok', !miss.length && !erros.length && !cm.length);
    var txt = h('div');
    if (erros.length) txt.appendChild(h('div', { class: 'erro-box', text: erros.join(' ') }));
    if (miss.length) txt.appendChild(h('span', null, [h('b', { text: miss.length + (miss.length === 1 ? ' campo obrigatório' : ' campos obrigatórios') }), ' em branco. Saem como ' + BLANK + ' no documento.']));
    else if (!erros.length) txt.appendChild(h('span', null, [h('b', { text: 'Tudo preenchido.' }), ' Confira o documento ao lado e baixe.']));
    if (cm.length) txt.appendChild(h('div', { class: 'hint', style: 'margin-top:4px' }, ['Dados da CONTEQ pendentes: ' + cm.map(function (k) { return k.replace(' CONTEQ', '').toLowerCase(); }).join(', ') + '. ',
      h('a', { href: '#', onclick: function (e) { e.preventDefault(); openConfig(); } }, ['Preencher'])]));
    st.appendChild(txt);
    if (miss.length) st.appendChild(h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: gotoNext }, ['Ir ao próximo']));
    // progresso por seção
    state.schema.sections.forEach(function (s) {
      var tag = $('[data-prog="' + s.id + '"]'); if (!tag) return;
      var req = (s.campos || []).filter(function (f) { return f.req && visible(f, o); });
      if (!req.length) { tag.textContent = ''; return; }
      var ok = req.filter(function (f) { return rawValue(f, o).trim(); }).length;
      tag.textContent = ok + '/' + req.length; tag.classList.toggle('done', ok === req.length);
    });
  }
  function gotoNext() {
    state.showMissing = true; syncAll(false);
    var f = missingList()[0]; if (!f) return;
    var inp = $('[data-k="' + f.k.replace(/"/g, '\\"') + '"] input, [data-k="' + f.k.replace(/"/g, '\\"') + '"] select, [data-k="' + f.k.replace(/"/g, '\\"') + '"] textarea');
    if (!inp) return;
    switchTab('form'); inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { inp.focus(); }, 300);
  }

  // ---------- modelo, geração, pré-visualização ----------
  function loadTemplate(schema) {
    if (state.tplCache[schema.id]) return Promise.resolve(state.tplCache[schema.id]);
    return fetch(schema.template).then(function (r) {
      if (!r.ok) throw new Error('Modelo não encontrado: ' + schema.template);
      return r.arrayBuffer();
    }).then(function (b) { state.tplCache[schema.id] = b; return b; });
  }
  function generate() {
    var schema = state.schema, ctx = buildCtx();
    return loadTemplate(schema).then(function (tpl) { return window.ContractEngine.generate(window.JSZip, tpl, ctx); });
  }
  function schedulePreview(ms) { clearTimeout(prevT); prevT = setTimeout(runPreview, ms); }
  function runPreview() {
    var my = ++state.seq, box = $('#preview'); if (!box || !state.schema) return;
    generate().then(function (res) {
      if (my !== state.seq) return;
      state.lastBytes = res.bytes;
      if (!window.docx) { box.innerHTML = ''; box.appendChild(h('div', { class: 'preview-msg', text: 'Pré-visualização indisponível. Baixe o .docx para ver o documento.' })); return; }
      var tmp = document.createElement('div');
      return window.docx.renderAsync(new Blob([res.bytes]), tmp, null, {
        className: 'docx', inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: false, useBase64URL: true
      }).then(function () {
        if (my !== state.seq) return;
        var top = box.scrollTop; box.innerHTML = ''; while (tmp.firstChild) box.appendChild(tmp.firstChild);
        markBlanks(box); fitPreview(); box.scrollTop = top;
        var pages = $$('section.docx', box).length; var info = $('#prevInfo'); if (info) info.textContent = pages + (pages === 1 ? ' página' : ' páginas');
      });
    }).catch(function (e) {
      if (my !== state.seq) return;
      box.innerHTML = ''; box.appendChild(h('div', { class: 'preview-msg', text: 'Erro ao gerar o documento: ' + e.message }));
      if (window.console) console.error(e);
    });
  }
  function markBlanks(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = w.nextNode())) if (n.nodeValue.indexOf(BLANK) >= 0) nodes.push(n);
    nodes.forEach(function (t) {
      var parts = t.nodeValue.split(BLANK), frag = document.createDocumentFragment();
      parts.forEach(function (p, i) {
        if (i) frag.appendChild(h('mark', { class: 'blank', text: BLANK }));
        if (p) frag.appendChild(document.createTextNode(p));
      });
      t.parentNode.replaceChild(frag, t);
    });
  }
  function fitPreview() {
    var box = $('#preview'); if (!box) return;
    var wrap = $('.docx-wrapper', box), sec = $('section.docx', box); if (!wrap || !sec) return;
    wrap.style.zoom = ''; var pw = sec.offsetWidth + 2, avail = box.clientWidth - 28;
    if (avail > 0 && pw > avail) wrap.style.zoom = (avail / pw).toFixed(3);
  }
  window.addEventListener('resize', function () { fitPreview(); });

  // ---------- download ----------
  function safeName(s) { return String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80); }
  function download() {
    var miss = missingList();
    if (miss.length) {
      state.showMissing = true; syncAll(false);
      if (!confirm('Há ' + miss.length + ' campo(s) obrigatório(s) em branco. Eles sairão como ' + BLANK + ' no documento.\n\nBaixar assim mesmo?')) return gotoNext();
    }
    var erros = state.schema.validate ? state.schema.validate(optMap()) : [];
    if (erros.length) { alert(erros.join('\n')); return; }
    var btn = $('#btnDownload'); btn.disabled = true;
    generate().then(function (res) {
      var v = buildCtx().values;
      var quem = safeName(v['RAZÃO SOCIAL'] || v['NOME COMPLETO'] || '');
      var nome = 'Contrato ' + state.schema.nome + (quem ? ' - ' + quem : '') + '.docx';
      var blob = new Blob([res.bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      var a = h('a', { href: URL.createObjectURL(blob), download: nome }); document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      if (state.form.origem && db()) marcarProposta(); else toast('Contrato baixado');
    }).catch(function (e) { alert('Não foi possível gerar o documento: ' + e.message); })
      .then(function () { btn.disabled = false; });
  }

  function marcarProposta() {
    var o = state.form.origem, u = (window.ContratosAuth && window.ContratosAuth.user) || {};
    db().collection('proposals').doc(o.propostaId).set({
      contrato: { tipo: state.schema.id, tipoNome: state.schema.nome, geradoEm: Date.now(), geradoPor: u.uid || '', geradoPorNome: u.nome || u.email || '' },
      atualizadoEm: Date.now(), atualizadoPor: u.uid || ''
    }, { merge: true }).then(function () { toast('Contrato baixado e registrado na proposta'); })
      .catch(function (e) { if (window.console) console.error('registrar', e); toast('Contrato baixado, mas não foi possível registrar na proposta'); });
  }

  // ---------- dados da CONTEQ ----------
  function openConfig() {
    var body = $('#ovBody'); body.innerHTML = '';
    body.appendChild(h('p', { class: 'hint', style: 'margin:0 0 14px', text: 'Aparecem em todos os contratos (canais oficiais de atendimento e e-mail oficial da CONTRATADA). Preencha uma vez; fica salvo neste navegador.' }));
    var inputs = {};
    [['E-MAIL CONTEQ', 'E-mail oficial da CONTEQ', 'email'], ['WHATSAPP CONTEQ', 'WhatsApp oficial', 'text', '(68) 00000-0000'], ['PORTAL CONTEQ', 'Portal do cliente (endereço)', 'text', 'https://']].forEach(function (p) {
      var inp = h('input', { type: p[2], value: state.conteq[p[0]] || '', placeholder: p[3] || null, autocomplete: 'off' }); inputs[p[0]] = inp;
      body.appendChild(h('div', { class: 'field' }, [h('label', { text: p[1] }), inp]));
    });
    body.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn btn-primary', type: 'button', onclick: function () {
      Object.keys(inputs).forEach(function (k) { state.conteq[k] = inputs[k].value.trim(); });
      ls.set(KEY_CFG, state.conteq); closeConfig(); toast('Dados da CONTEQ salvos');
      if (state.schema) syncAll(false);
    } }, ['Salvar'])]));
    $('#overlay').hidden = false; var first = $('input', body); if (first) first.focus();
  }
  function closeConfig() { $('#overlay').hidden = true; }
  $('#btnConfig').addEventListener('click', openConfig);
  $('#ovClose').addEventListener('click', closeConfig);
  $('#overlay').addEventListener('click', function (e) { if (e.target.id === 'overlay') closeConfig(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeConfig(); });

  window.ContratosAuth.start(function () {
    window.addEventListener('hashchange', route);
    route();
  });
})();
