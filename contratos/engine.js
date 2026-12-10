/* Motor de preenchimento dos modelos .docx da CONTEQ.
   Funciona no navegador (DOMParser/XMLSerializer nativos) e no Node (xmldom injetado, para os testes).
   Sintaxe dos campos: veja tools/build_templates.py */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ContractEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var XMLNS = 'http://www.w3.org/XML/1998/namespace';
  var BLANK = '__________';

  function byTag(node, name) { return Array.prototype.slice.call(node.getElementsByTagNameNS(W, name)); }
  function ancestor(node, name) {
    for (var n = node.parentNode; n; n = n.parentNode) {
      if (n.localName === name && n.namespaceURI === W) return n;
    }
    return null;
  }
  function setText(t, text) {
    while (t.firstChild) t.removeChild(t.firstChild);
    t.appendChild(t.ownerDocument.createTextNode(text));
    t.setAttributeNS(XMLNS, 'xml:space', 'preserve');
  }

  /**
   * ctx = { values: {NOME: 'texto'}, options: {ID: true/false}, remove: true|false }
   * remove=true  -> itens não contratados saem do documento
   * remove=false -> o texto original fica inteiro, apenas com ( X ) nos itens marcados
   * Devolve { xml, missing: [campos sem valor], unknown: [campos que o modelo pede e o app não conhece] }
   */
  function fillXml(xmlString, ctx, env) {
    var DP = (env && env.DOMParser) || DOMParser;
    var XS = (env && env.XMLSerializer) || XMLSerializer;
    var doc = new DP().parseFromString(xmlString, 'application/xml');
    var values = ctx.values || {}, options = ctx.options || {}, remove = !!ctx.remove;
    var missing = {}, unknown = {};

    var counters = {};
    var ROMANOS = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
    function seq(raw) {                     // {{NUM:grupo}} -> I, II, III...  {{LET:grupo}} -> a, b, c...
      var n = (counters[raw] = (counters[raw] || 0) + 1);
      return raw.slice(0, 3) === 'NUM' ? (ROMANOS[n - 1] || String(n)) : String.fromCharCode(96 + n);
    }
    function opt(id) { return !!options[id]; }
    function keepBlock(neg, id) {
      if (!remove) return !neg;               // modo "manter": texto original
      return neg ? !opt(id) : opt(id);
    }

    // 1) marcadores de remoção {{@ID}}, {{@ID:table}}, {{@ID:cell}}
    var todo = [];
    byTag(doc, 'p').forEach(function (p) {
      byTag(p, 't').forEach(function (t) {
        var s = t.textContent;
        if (s.indexOf('{{@') < 0) return;
        var re = /\{\{@([A-Z_]+)(?::(table|cell))?\}\}/g, m;
        while ((m = re.exec(s))) todo.push({ p: p, id: m[1], scope: m[2] || 'p' });
        setText(t, s.replace(re, ''));
      });
    });
    var removed = [];
    todo.forEach(function (it) {
      if (!(remove && !opt(it.id))) return;
      var target;
      if (it.scope === 'table') target = ancestor(it.p, 'tbl');
      else if (it.scope === 'cell') target = ancestor(it.p, 'tc');
      else target = it.p;
      if (!target || removed.indexOf(target) >= 0) return;
      removed.push(target);
      if (it.scope === 'cell') {
        Array.prototype.slice.call(target.childNodes).forEach(function (c) {
          if (!(c.localName === 'tcPr' && c.namespaceURI === W)) target.removeChild(c);
        });
        target.appendChild(doc.createElementNS(W, 'w:p'));
      } else if (target.parentNode) {
        target.parentNode.removeChild(target);
      }
    });

    // 2) blocos condicionais e 3) campos, dentro de cada <w:t>
    byTag(doc, 't').forEach(function (t) {
      var s = t.textContent;
      if (s.indexOf('{{') < 0) return;
      s = s.replace(/\{\{#(!?)([A-Z_]+)\}\}([\s\S]*?)\{\{\/\1\2\}\}/g, function (_, neg, id, inner) {
        return keepBlock(!!neg, id) ? inner : '';
      });
      s = s.replace(/\{\{([^{}]+)\}\}/g, function (_, raw) {
        if (raw.indexOf('X:') === 0) return opt(raw.slice(2)) ? 'X' : ' ';
        if (/^(NUM|LET):/.test(raw)) return seq(raw);
        var m = /^(.*?)(\?)?(?:\|(.*))?$/.exec(raw);
        var name = m[1], optional = !!m[2], prefix = m[3] || '';
        if (!(name in values)) unknown[name] = 1;
        var v = (values[name] == null ? '' : String(values[name])).trim();
        if (!v) {
          if (!optional) missing[name] = 1;
          return optional ? '' : BLANK;
        }
        return prefix + v;
      });
      setText(t, s);
    });

    var out = new XS().serializeToString(doc);
    if (/\{\{|\}\}/.test(out.replace(/<[^>]*>/g, ''))) throw new Error('Campo não resolvido no modelo');
    return { xml: out, missing: Object.keys(missing), unknown: Object.keys(unknown) };
  }

  /** Gera o .docx preenchido. JSZip: classe; template: ArrayBuffer/Uint8Array do modelo. */
  function generate(JSZip, template, ctx, env) {
    return JSZip.loadAsync(template).then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (xml) {
        var res = fillXml(xml, ctx, env);
        zip.file('word/document.xml', res.xml);
        return zip.generateAsync({
          type: 'uint8array', compression: 'DEFLATE',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        }).then(function (bytes) { return { bytes: bytes, missing: res.missing, unknown: res.unknown }; });
      });
    });
  }

  return { fillXml: fillXml, generate: generate, BLANK: BLANK };
});
