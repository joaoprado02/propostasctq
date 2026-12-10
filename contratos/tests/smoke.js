// Gera cada modelo com valores-exemplo (nome do campo como valor) para conferência visual.
const fs = require('fs'), path = require('path');
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const Engine = require('../engine.js');
const root = path.join(__dirname, '..');
const used = JSON.parse(fs.readFileSync(path.join(root, 'templates/_campos_usados.json'), 'utf8'));

function run(type, opts, remove, out, blank) {
  const names = new Set();
  used[type].forEach(t => {
    if (/^[#\/@X]/.test(t) || t.startsWith('X:')) return;
    names.add(t.replace(/\?.*$/, ''));
  });
  const values = {};
  names.forEach(n => { values[n] = blank && blank.has(n) ? '' : '«' + n + '»'; });
  const tpl = fs.readFileSync(path.join(root, 'templates', type + '.docx'));
  return Engine.generate(JSZip, tpl, { values, options: opts, remove }, { DOMParser, XMLSerializer })
    .then(r => { fs.writeFileSync(out, r.bytes); return r; });
}
(async () => {
  const outdir = process.argv[2] || '/tmp/smoke'; fs.mkdirSync(outdir, { recursive: true });
  const cases = [
    ['pf', { MOD_LIBERAL: true, MOD_LOCADOR: false, PACOTE_NFSE: false, IRPF_INCLUIDA: true, IRPF_APARTE: false, AMBOS: false }, true, 'pf_so_liberal_remover'],
    ['pf', { MOD_LIBERAL: true, MOD_LOCADOR: true, PACOTE_NFSE: true, IRPF_INCLUIDA: false, IRPF_APARTE: true, AMBOS: true }, true, 'pf_tudo_remover'],
    ['pf', { MOD_LIBERAL: true, MOD_LOCADOR: false, PACOTE_NFSE: false, IRPF_INCLUIDA: true, IRPF_APARTE: false, AMBOS: false }, false, 'pf_manter'],
    ['simples', { SOLIDARIO: false, CONJUGE: false, TESTEMUNHAS: true }, true, 'simples_basico'],
    ['simples', { SOLIDARIO: true, CONJUGE: false, TESTEMUNHAS: false }, true, 'simples_solidario'],
    ['simples', { SOLIDARIO: true, CONJUGE: true, TESTEMUNHAS: true }, true, 'simples_completo'],
    ['presumido', { SOLIDARIO: false, CONJUGE: false, TESTEMUNHAS: true }, true, 'presumido'],
    ['real', { SOLIDARIO: false, CONJUGE: false, TESTEMUNHAS: true }, true, 'real'],
    ['produtor', { PACOTE_NFSE: false, TESTEMUNHAS: true }, true, 'produtor_sem_pacote'],
    ['produtor', { PACOTE_NFSE: true, TESTEMUNHAS: false }, true, 'produtor_com_pacote'],
    ['domestico', {}, true, 'domestico'],
    ['dp', { SOLIDARIO: false, CONJUGE: false, TESTEMUNHAS: true }, true, 'dp'],
  ];
  for (const [t, o, rm, name] of cases) {
    const r = await run(t, o, rm, path.join(outdir, name + '.docx'));
    console.log(name.padEnd(26), 'ok', r.unknown.length ? 'UNKNOWN:' + r.unknown : '');
  }
})().catch(e => { console.error(e); process.exit(1); });
