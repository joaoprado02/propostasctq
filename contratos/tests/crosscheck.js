// Confere: todo campo do modelo existe no schema, todo campo do schema é usado, toda opção do modelo existe no schema.
global.window = global; require('../schemas.js');
const used = require('../templates/_campos_usados.json');
let bad = 0;
for (const c of CONTRATOS) {
  const toks = used[c.id] || [];
  const fields = new Set(), opts = new Set();
  toks.forEach(t => {
    if (/^(NUM|LET):/.test(t)) return;
    if (t[0] === '@') opts.add(t.slice(1).replace(/:(table|cell)$/, ''));
    else if (t[0] === '#') opts.add(t.replace(/^#!?/, ''));
    else if (t[0] === '/') return;
    else if (t.startsWith('X:')) opts.add(t.slice(2));
    else { const m = /^(.*?)\??(\|.*)?$/.exec(t); fields.add(m[1].replace(/ EXTENSO$/, '')); }
  });
  const sf = new Set(), so = new Set(), derived = new Set();
  c.sections.forEach(s => { (s.campos||[]).forEach(f => sf.add(f.k)); (s.opcoes||[]).forEach(o => so.add(o.id)); });
  const sample = {}; so.forEach(i => sample[i] = true);
  if (c.derive) Object.keys(c.derive(sample)).forEach(k => derived.add(k));
  const conteq = new Set(Object.keys(CONTEQ_PADRAO));
  const semSchema = [...fields].filter(f => !sf.has(f) && !conteq.has(f));
  const semUso = [...sf].filter(f => !fields.has(f));
  const opSem = [...opts].filter(o => !so.has(o) && !derived.has(o));
  const opSemUso = [...so].filter(o => !opts.has(o));
  const ok = !semSchema.length && !semUso.length && !opSem.length;
  if (!ok) bad++;
  console.log(c.id.padEnd(10), ok ? 'OK' : 'FALHA', semSchema.length?`| modelo sem schema: ${semSchema}`:'', semUso.length?`| schema sem uso: ${semUso}`:'', opSem.length?`| opção sem schema: ${opSem}`:'', opSemUso.length?`| (aviso) opção sem uso no modelo: ${opSemUso}`:'');
}
process.exit(bad ? 1 : 0);
