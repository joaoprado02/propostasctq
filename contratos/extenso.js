/* Números por extenso em português (pt-BR): valores em reais e números inteiros (dias). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Extenso = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var UN = ['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze',
            'quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
  var DZ = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
  var CT = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];

  function ate999(n) {                       // 1..999
    if (n === 100) return 'cem';
    var c = Math.floor(n / 100), r = n % 100, out = [];
    if (c) out.push(CT[c]);
    if (r) {
      if (r < 20) out.push(UN[r]);
      else { var d = Math.floor(r / 10), u = r % 10; out.push(u ? DZ[d] + ' e ' + UN[u] : DZ[d]); }
    }
    return out.join(' e ');
  }

  function inteiro(n) {                      // 0..999.999.999.999
    if (n === 0) return 'zero';
    var grupos = [];
    while (n > 0) { grupos.push(n % 1000); n = Math.floor(n / 1000); }
    var nomes = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões']];
    var partes = [];                          // do bloco maior para o menor
    for (var g = grupos.length - 1; g >= 0; g--) {
      var v = grupos[g];
      if (!v) continue;
      var txt;
      if (g === 0) txt = ate999(v);
      else if (g === 1) txt = v === 1 ? 'mil' : ate999(v) + ' mil';
      else txt = ate999(v) + ' ' + nomes[g][v === 1 ? 0 : 1];
      partes.push({ txt: txt, v: v });
    }
    var out = partes[0].txt;
    for (var k = 1; k < partes.length; k++) {
      var ultimo = k === partes.length - 1;
      var liga = ultimo && (partes[k].v < 100 || partes[k].v % 100 === 0);
      out += (liga ? ' e ' : ', ') + partes[k].txt;
    }
    return out;
  }

  function reais(valor) {                    // valor numérico -> "mil e quinhentos reais"
    var cent = Math.round(Math.abs(valor) * 100);
    var r = Math.floor(cent / 100), c = cent % 100;
    var partes = [];
    if (r > 0) {
      var txt = inteiro(r);
      var deMilhao = r >= 1000000 && r % 1000000 === 0;
      partes.push(txt + (deMilhao ? ' de ' : ' ') + (r === 1 ? 'real' : 'reais'));
    }
    if (c > 0) partes.push(inteiro(c) + ' ' + (c === 1 ? 'centavo' : 'centavos'));
    if (!partes.length) return 'zero real';
    return partes.join(' e ');
  }

  return { inteiro: inteiro, reais: reais };
});
