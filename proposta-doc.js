/* ============================================================
   Conteq — gerador do documento da proposta
   Compartilhado pelo painel (index.html) e pela página pública
   da proposta (proposta.html). Não depende do Firebase.
============================================================ */

const COMPANY = {
  nome:"Conteq Soluções Contábeis",
  crcFirma:"CRC/AC 000145/O",
  endereco:"Tv. Rio Branco, 832 – Cerâmica",
  cidadeCep:"Rio Branco – AC, 69905-058",
  telefone:"(68) 2102-1914",
  email:"contato@conteqcontabilidade.com.br",
  site:"conteqcontabilidade.com.br",
  instagram:"@conteqsolucoes",
  responsavelNome:"Vandré da Costa Prado",
  responsavelCred:"Contador — CRC/AC nº 001142/O-9 • Advogado — OAB/AC nº 3880",
  sobre:"Com mais de 20 anos de experiência, a Conteq Soluções Contábeis oferece soluções contábeis estratégicas para o crescimento dos negócios de seus clientes, com compromisso com a agilidade, a inovação e a excelência e um atendimento personalizado e eficiente. Sediada em Rio Branco – Acre, a Conteq conta com uma equipe altamente qualificada para otimizar a gestão financeira e tributária de empresas de diversos segmentos, com atuação destacada junto a profissionais liberais, produtores rurais e comércio.",
  missao:"Garantir soluções contábeis eficientes, impulsionando o crescimento sustentável dos nossos clientes.",
  visao:"Ir além da contabilidade tradicional, oferecendo planejamento estratégico e soluções personalizadas.",
  valores:"Ética profissional e compromisso com o desenvolvimento do empreendedorismo.",
  responsavelTexto:"A Conteq tem como sócio titular e responsável técnico Vandré da Costa Prado, contador e advogado. Essa dupla formação é um diferencial decisivo: a estruturação societária, os contratos e a regularização de empreendimentos caminham lado a lado com a contabilidade, a escrituração e o planejamento fiscal — assessoria contábil e jurídica integradas, sob uma única responsabilidade técnica, dando segurança jurídica e consistência técnica em todas as decisões."
};

function esc(str){
  return String(str==null?"":str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function brl(n){
  n = Number(n)||0;
  return "R$ " + n.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
}

function fmtDate(iso){
  if(!iso) return "—";
  const d = new Date(iso+"T00:00:00");
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"});
}

function tipoContratacaoLabel(t){ return t==="continuo"?"Contínuo / mensal":t==="avulso"?"Avulso / pontual":t==="misto"?"Misto":"Não informado"; }

function buildProposalHTML(p){
  const com = p.comercial || {};
  const comLinhas = [];
  if(com.formaPagamento) comLinhas.push(["Forma de pagamento", com.formaPagamento]);
  if(com.diaVencimento) comLinhas.push(["Vencimento", "Todo dia " + com.diaVencimento + " de cada mês"]);
  if(com.inicioVigencia) comLinhas.push(["Início dos trabalhos", com.inicioVigencia]);
  if(com.decimoTerceiro) comLinhas.push(["13º honorário", com.decimoTerceiro]);
  if(com.reajuste) comLinhas.push(["Reajuste", com.reajuste]);
  const comercialHtml = comLinhas.length ? `
    <div class="comercial-box">
      <h4>Condições comerciais</h4>
      <table class="comercial-table">
        <tbody>
          ${comLinhas.map(l=>`<tr><td>${esc(l[0])}</td><td>${esc(l[1])}</td></tr>`).join("")}
        </tbody>
      </table>
    </div>` : "";
  const valorFmt = brl(p.investimento.valor);
  const perLabel = p.investimento.periodicidade==='mensal' ? 'por mês' : p.investimento.periodicidade==='anual' ? 'por ano' : 'valor único';
  let rateioLine = "";
  if(p.investimento.rateio.ativo && p.investimento.rateio.numSocios>0){
    const porSocio = p.investimento.valor / p.investimento.rateio.numSocios;
    rateioLine = `<p class="persocio">Para um grupo de ${p.investimento.rateio.numSocios} sócios, isso representa <strong>${brl(porSocio)}</strong> ${p.investimento.periodicidade==='mensal'?'mensais':p.investimento.periodicidade==='anual'?'anuais':''} por sócio.</p>`;
  }
  const servicosHtml = p.servicos.map(s=>`
    <div class="phase">
      <h4>${esc(s.titulo)}</h4>
      <ul>${s.itens.map(i=>`<li>${esc(i)}</li>`).join("")}</ul>
    </div>`).join("");
  const pl = p.plano || null;
  const planoTitulo = pl ? (pl.grupo==="inativa" ? "Plano anual — " + pl.regime : "Plano mensal " + (pl.cod ? pl.cod + " — " : "") + pl.regime) : "";
  const planoEscopoHtml = pl ? `
    <div class="phase">
      <h4>${esc(planoTitulo)}</h4>
      ${pl.faixa?`<p class="ph-faixa">${esc(pl.faixa)}${pl.complexidade?` &nbsp;·&nbsp; complexidade ${esc(pl.complexidade)}`:""}</p>`:""}
      <ul>${(pl.inclui||[]).map(i=>`<li>${esc(i)}</li>`).join("")}</ul>
      ${pl.obs?`<p class="ph-obs">${esc(pl.obs)}</p>`:""}
    </div>
    ${pl.dp?`
    <div class="phase">
      <h4>Departamento pessoal — DP Digital ${esc(pl.dp.cod)}</h4>
      <p class="ph-faixa">${esc(pl.dp.faixa)}</p>
      <ul>${(pl.dp.inclui||[]).map(i=>`<li>${esc(i)}</li>`).join("")}</ul>
    </div>`:""}` : "";
  const difereDaTabela = pl && Math.abs(pl.total - (Number(p.investimento.valor)||0)) > 0.01;
  const composicaoHtml = pl ? `
    <div class="composicao">
      <h4>Como o valor é composto</h4>
      <table class="avulsos-table">
        <tbody>
          <tr>
            <td>${esc(planoTitulo)}${pl.complexidade?` · complexidade ${esc(pl.complexidade)}`:""}</td>
            <td>${brl(pl.planoValor)}</td>
          </tr>
          ${pl.dp?`<tr><td>DP Digital ${esc(pl.dp.cod)} — ${esc(pl.dp.faixa)}</td><td>${brl(pl.dp.valor)}</td></tr>`:""}
          <tr class="tot"><td>Total ${pl.periodicidade==='anual'?'por ano':'por mês'}</td><td>${brl(pl.total)}</td></tr>
          ${difereDaTabela?`<tr class="tot"><td>Valor proposto</td><td>${brl(p.investimento.valor)}</td></tr>`:""}
        </tbody>
      </table>
    </div>` : "";
  const avulsos = (p.investimento.avulsos && p.investimento.avulsos.itens && p.investimento.avulsos.itens.length) ? p.investimento.avulsos : null;
  const avulsosHtml = avulsos ? `
    <div class="avulsos-box">
      <h4>Serviços avulsos</h4>
      <p class="hint-doc">Cobrados à parte, somente quando solicitados ou utilizados.</p>
      <table class="avulsos-table">
        <tbody>
          ${avulsos.itens.map(it=>`<tr><td>${esc(it.titulo)}${it.prazo?`<span class="prazo">Prazo de entrega: ${esc(it.prazo)}</span>`:""}</td><td>${brl(it.valor)}</td></tr>`).join("")}
        </tbody>
      </table>
      <p class="avulsos-total">Total em serviços avulsos: <strong>${brl(avulsos.total)}</strong></p>
    </div>` : "";
  const condicoesHtml = `
    <li>Validade da proposta: ${p.validadeDias} dias a contar da data de emissão;</li>
    ${p.condicoes.map(c=>`<li>${esc(c)}</li>`).join("")}
  `;
  let __sec = 0;
  const nSec = () => ++__sec;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Proposta de Prestação de Serviços — Conteq Soluções Contábeis</title>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{
  color-scheme: light;
  --yellow:#FFFC00; --yellow-2:#FFFD76; --yellow-4:#FFFEC4; --yellow-5:#FFFFEB;
  --black:#020202; --gray-900:#141414; --gray-800:#292929; --gray-700:#3D3D3D; --gray-600:#666666;
  --gray-400:#949494; --gray-200:#C7C7C7; --gray-100:#D3D3D3;
  --ink:#1A1A1A; --muted:#666666; --paper:#FFFFFF; --mist:#F6F6F4; --line:#E4E4E1;
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{font-family:"Poppins",system-ui,sans-serif;color:var(--ink);background:var(--mist);line-height:1.65;font-size:16.5px;font-weight:400;}
.sheet{max-width:900px;margin:0 auto;background:var(--paper);box-shadow:0 2px 40px rgba(0,0,0,.14);}
.cover{position:relative;background:var(--black);color:#fff;padding:72px 64px 64px;overflow:hidden;}
.cover .motif{position:absolute;right:-90px;top:-70px;width:340px;height:340px;pointer-events:none;}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:8px;position:relative;z-index:1}
.brand .logomark{width:34px;height:34px;flex-shrink:0}
.brand h1{font-family:"Poppins",sans-serif;font-weight:700;font-size:1.9rem;letter-spacing:.01em;text-transform:lowercase;color:#fff}
.brand span{font-size:.72rem;letter-spacing:.28em;text-transform:uppercase;color:var(--gray-200);}
.cover .crc{font-size:.8rem;color:var(--gray-400);letter-spacing:.06em;margin-bottom:56px;position:relative;z-index:1}
.cover .eyebrow{font-size:.76rem;letter-spacing:.3em;text-transform:uppercase;color:var(--yellow);margin-bottom:14px;font-weight:600;position:relative;z-index:1}
.cover h2{font-family:"Poppins",sans-serif;font-size:2.3rem;line-height:1.2;font-weight:700;max-width:16em;color:#fff;position:relative;z-index:1}
.cover .subtitle{margin-top:16px;font-size:1.05rem;color:var(--gray-200);max-width:34em;position:relative;z-index:1}
.cover .dest{margin-top:52px;padding-top:24px;border-top:1px solid rgba(255,255,255,.18);display:flex;flex-wrap:wrap;gap:40px;font-size:.95rem;position:relative;z-index:1}
.cover .dest b{display:block;font-size:.7rem;letter-spacing:.2em;text-transform:uppercase;color:var(--yellow);margin-bottom:4px;font-weight:600}
main{padding:56px 64px 24px}
section{margin-bottom:60px}
.sec-label{display:flex;align-items:center;gap:12px;margin-bottom:18px;}
.sec-label .n{font-family:"Poppins",sans-serif;font-weight:700;color:var(--black);background:var(--yellow);font-size:1rem;border-radius:50%;width:34px;height:34px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.sec-label h3{font-family:"Poppins",sans-serif;font-weight:700;font-size:1.5rem;color:var(--black);}
section p{margin-bottom:14px;text-align:justify}
section p:last-child{margin-bottom:0}
strong{color:var(--black);font-weight:600}
.mvv{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:24px}
.mvv div{background:#fff;border:1px solid var(--line);border-top:3px solid var(--yellow);border-radius:8px;padding:18px 18px 16px;}
.mvv b{display:block;font-size:.7rem;letter-spacing:.2em;text-transform:uppercase;color:var(--black);margin-bottom:8px;font-weight:700}
.mvv p{font-size:.9rem;text-align:left;margin:0;color:var(--muted)}
.rt{margin-top:26px;background:var(--black);color:#EFEFEF;border-radius:10px;padding:26px 28px;display:flex;gap:22px;align-items:flex-start;}
.rt .seal{flex-shrink:0;width:58px;height:58px;border-radius:50%;background:var(--yellow);display:flex;align-items:center;justify-content:center;font-family:"Poppins",sans-serif;font-weight:700;font-size:1.05rem;color:var(--black);}
.rt h4{font-family:"Poppins",sans-serif;font-weight:700;font-size:1.15rem;color:#fff;margin-bottom:4px}
.rt .cred{font-size:.8rem;letter-spacing:.1em;text-transform:uppercase;color:var(--yellow);margin-bottom:10px;font-weight:600}
.rt p{font-size:.96rem;text-align:left;margin-bottom:0;color:var(--gray-200)}
.timeline{position:relative;margin-top:10px;padding-left:34px}
.timeline::before{content:"";position:absolute;left:11px;top:8px;bottom:8px;width:2px;background:linear-gradient(var(--yellow) 0%, var(--line) 100%);}
.phase{position:relative;margin-bottom:34px}
.phase:last-child{margin-bottom:0}
.phase::before{content:"";position:absolute;left:-30px;top:6px;width:14px;height:14px;border-radius:50%;background:var(--paper);border:3px solid var(--yellow);}
.phase .ph-tag{display:inline-block;font-size:.7rem;letter-spacing:.24em;text-transform:uppercase;color:var(--gray-700);font-weight:700;margin-bottom:4px;}
.phase h4{font-family:"Poppins",sans-serif;font-weight:700;font-size:1.15rem;color:var(--black);margin-bottom:8px}
.phase ul{margin:0 0 0 18px}
.phase li{margin-bottom:6px}
.phase li:last-child{margin-bottom:0}
.invest{display:grid;grid-template-columns:auto 1fr;gap:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-top:8px;}
.invest .price{background:var(--black);color:var(--yellow);padding:34px 40px;display:flex;flex-direction:column;justify-content:center;text-align:center;}
.invest .price .val{font-family:"Poppins",sans-serif;font-weight:700;font-size:2.3rem;line-height:1;}
.invest .price .per{font-size:.82rem;letter-spacing:.16em;text-transform:uppercase;color:var(--gray-200);margin-top:8px}
.invest .terms{padding:26px 30px;background:#fff}
.invest .terms p{text-align:left;font-size:.98rem}
.persocio{margin-top:16px;font-size:.95rem;color:var(--muted);border-left:3px solid var(--yellow);padding-left:14px;}
.ph-faixa{font-size:.86rem;color:var(--muted);margin:-2px 0 10px;text-align:left}
.ph-obs{font-size:.84rem;color:var(--muted);margin-top:8px;text-align:left;font-style:italic}
.composicao{margin-top:28px;border:1px solid var(--line);border-left:4px solid var(--yellow);border-radius:0 10px 10px 0;padding:20px 24px}
.composicao h4{font-family:"Poppins",sans-serif;font-weight:700;font-size:1rem;color:var(--black);margin-bottom:12px}
.avulsos-table tr.tot td{border-top:1.5px solid var(--black);border-bottom:none;font-weight:700;color:var(--black);padding-top:10px}
.avulsos-box{margin-top:30px;background:var(--mist);border-radius:10px;padding:22px 24px}
.avulsos-box h4{font-family:"Poppins",sans-serif;font-weight:700;font-size:1rem;color:var(--black);margin-bottom:4px}
.avulsos-box .hint-doc{font-size:.84rem;color:var(--muted);margin-bottom:12px}
.avulsos-table{width:100%;border-collapse:collapse}
.avulsos-table td{padding:7px 0;border-bottom:1px solid var(--line);font-size:.92rem;text-align:left}
.avulsos-table td:last-child{text-align:right;font-weight:600;color:var(--black);white-space:nowrap;padding-left:14px}
.avulsos-table tr:last-child td{border-bottom:none}
.avulsos-total{margin-top:12px;font-size:.95rem;text-align:right}
.cond ul{margin-left:20px}
.cond li{margin-bottom:8px}
.aceite{background:var(--mist);border-radius:12px;padding:34px 40px 30px;}
.sigs{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:44px}
.sig{text-align:center}
.sig .linha{border-top:1.5px solid var(--ink);padding-top:8px}
.sig b{color:var(--black);font-size:.95rem;letter-spacing:.04em}
.sig small{display:block;color:var(--muted);font-size:.82rem;margin-top:2px}
.accept-wrap{text-align:center;margin-top:30px}
.accept-form{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:16px}
.accept-form input{border:1px solid var(--line);border-radius:8px;padding:11px 14px;font-family:"Poppins",sans-serif;font-size:.94rem;background:#fff;color:var(--ink);min-width:230px}
.accept-form input:focus{outline:2px solid var(--black);outline-offset:1px}
.accept-hint{font-size:.8rem;color:var(--muted);margin-top:12px}
.accept-btn:disabled{opacity:.6;cursor:wait}
.prazo{display:block;font-size:.78rem;color:var(--muted);margin-top:2px}
.comercial-box{margin-top:28px;border:1px solid var(--line);border-radius:10px;padding:20px 24px}
.comercial-box h4{font-family:"Poppins",sans-serif;font-weight:700;font-size:1rem;color:var(--black);margin-bottom:10px}
.comercial-table{width:100%;border-collapse:collapse}
.comercial-table td{padding:7px 0;border-bottom:1px solid var(--line);font-size:.92rem;vertical-align:top}
.comercial-table td:first-child{color:var(--muted);width:40%;padding-right:16px}
.comercial-table td:last-child{color:var(--black);font-weight:600}
.comercial-table tr:last-child td{border-bottom:none}
.accept-btn{background:var(--yellow);color:var(--black);border:none;border-radius:8px;padding:14px 30px;font-size:1rem;font-weight:700;cursor:pointer;font-family:"Poppins",sans-serif;}
.accept-btn:hover{background:var(--yellow-2)}
.accepted-msg{margin-top:16px;background:var(--black);color:var(--yellow);border-radius:8px;padding:14px 18px;font-size:.92rem;display:none;font-weight:600}
.accepted-msg.show{display:block}
footer{background:var(--black);color:var(--gray-200);padding:30px 64px;display:flex;flex-wrap:wrap;gap:28px;justify-content:space-between;font-size:.86rem;}
footer b{display:block;color:var(--yellow);font-size:.7rem;letter-spacing:.2em;text-transform:uppercase;margin-bottom:4px;font-weight:600}
@media(max-width:760px){.cover,main,footer{padding-left:26px;padding-right:26px}.cover h2{font-size:1.9rem}.mvv,.invest,.sigs{grid-template-columns:1fr}.rt{flex-direction:column}}
@media print{body{background:#fff}.sheet{box-shadow:none;max-width:100%}.cover{-webkit-print-color-adjust:exact;print-color-adjust:exact}section{page-break-inside:avoid}.aceite{page-break-inside:avoid}.accept-wrap{display:none}}
</style>
</head>
<body>
<div class="sheet">
  <header class="cover">
    <svg class="motif" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="60" cy="42" r="58" fill="#FFFC00"/>
      <polygon points="2,42 103,4 103,80" fill="#020202"/>
    </svg>
    <div class="brand">
      <svg class="logomark" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="50" cy="50" r="48" fill="#FFFC00"/>
        <polygon points="2,50 86,18 86,82" fill="#020202"/>
      </svg>
      <h1>conteq</h1>
    </div>
    <div class="crc">${COMPANY.crcFirma} &nbsp;•&nbsp; ${COMPANY.site}</div>
    <div class="eyebrow">Proposta de prestação de serviços</div>
    <h2>${esc(p.titulo)}</h2>
    ${p.subtitulo?`<p class="subtitle">${esc(p.subtitulo)}</p>`:""}
    <div class="dest">
      <div><b>Destinatário</b>${esc(p.clienteSnapshot.nome)}${p.clienteSnapshot.empresaGrupo?"<br>"+esc(p.clienteSnapshot.empresaGrupo):""}</div>
      <div><b>Local</b>${esc(p.local)}</div>
      <div><b>Data</b>${fmtDate(p.dataEmissao)}</div>
      <div><b>Validade</b>${p.validadeDias} dias</div>
      <div><b>Tipo</b>${tipoContratacaoLabel(p.tipoContratacao)}</div>
    </div>
  </header>
  <main>
    <section>
      <div class="sec-label"><span class="n">${nSec()}</span><h3>Quem é a Conteq</h3></div>
      <p>${esc(COMPANY.sobre)}</p>
      <div class="mvv">
        <div><b>Missão</b><p>${esc(COMPANY.missao)}</p></div>
        <div><b>Visão</b><p>${esc(COMPANY.visao)}</p></div>
        <div><b>Valores</b><p>${esc(COMPANY.valores)}</p></div>
      </div>
      <div class="rt">
        <div class="seal">C·A</div>
        <div>
          <h4>${esc(COMPANY.responsavelNome)} — sócio titular e responsável técnico</h4>
          <div class="cred">${esc(COMPANY.responsavelCred)}</div>
          <p>${esc(COMPANY.responsavelTexto)}</p>
        </div>
      </div>
    </section>

    ${p.contexto ? `
    <section>
      <div class="sec-label"><span class="n">${nSec()}</span><h3>O projeto</h3></div>
      <p>${esc(p.contexto)}</p>
    </section>` : ""}

    ${(p.servicos.length || planoEscopoHtml) ? `
    <section>
      <div class="sec-label"><span class="n">${nSec()}</span><h3>Escopo dos serviços</h3></div>
      <div class="timeline">${planoEscopoHtml}${servicosHtml}</div>
    </section>` : ""}

    <section>
      <div class="sec-label"><span class="n">${nSec()}</span><h3>Investimento</h3></div>
      <div class="invest">
        <div class="price"><div class="val">${valorFmt}</div><div class="per">${perLabel}</div></div>
        <div class="terms">
          <p>Honorários no valor de <strong>${valorFmt}</strong>, devidos a partir do aceite desta proposta.</p>
          ${p.investimento.complemento?`<p>${esc(p.investimento.complemento)}</p>`:""}
          ${rateioLine}
        </div>
      </div>
      ${composicaoHtml}
      ${avulsosHtml}
      ${comercialHtml}
    </section>

    <section class="cond">
      <div class="sec-label"><span class="n">${nSec()}</span><h3>Condições gerais</h3></div>
      <ul>${condicoesHtml}</ul>
    </section>

    <section>
      <div class="sec-label"><span class="n">${nSec()}</span><h3>Aceite</h3></div>
      <div class="aceite">
        <p>Estando de acordo com os termos desta proposta, solicitamos a confirmação abaixo, que autoriza o início dos trabalhos.</p>
        <div class="sigs">
          <div class="sig"><div class="linha"><b>CONTEQ SOLUÇÕES CONTÁBEIS</b><small>${esc(COMPANY.responsavelNome)} — ${esc(COMPANY.responsavelCred)}</small></div></div>
          <div class="sig"><div class="linha"><b>${esc(p.clienteSnapshot.nome.toUpperCase())}</b><small>De acordo, em ____/____/______</small></div></div>
        </div>
        <div class="accept-wrap" id="acceptWrap">
          <div class="accept-form">
            <input type="text" id="acceptNome" placeholder="Seu nome completo">
          </div>
          <button class="accept-btn" id="acceptBtn" onclick="handleAccept()">Aceitar proposta</button>
          <p class="accept-hint">Ao confirmar, o aceite é registrado com data e hora e comunicado à Conteq.</p>
        </div>
        <div class="accepted-msg" id="acceptedMsg"></div>
      </div>
    </section>
  </main>
  <footer>
    <div><b>Endereço</b>${esc(COMPANY.endereco)}<br>${esc(COMPANY.cidadeCep)}</div>
    <div><b>Telefone</b>${esc(COMPANY.telefone)}</div>
    <div><b>E-mail</b>${esc(COMPANY.email)}</div>
    <div><b>Web</b>${esc(COMPANY.site)}<br>${esc(COMPANY.instagram)}</div>
  </footer>
</div>
<script>
  var STORAGE_KEY = "conteq_aceite_${p.id}";
  var JA_ACEITA = ${p.aceite && p.aceite.em ? JSON.stringify(fmtDate(String(p.aceite.em).slice(0,10)) + (p.aceite.nome ? " por " + p.aceite.nome : "")) : "null"};

  function mostrarAceito(texto){
    var w = document.getElementById("acceptWrap");
    if(w) w.style.display = "none";
    var msg = document.getElementById("acceptedMsg");
    msg.textContent = "Proposta aceita em " + texto + ".";
    msg.classList.add("show");
  }
  function handleAccept(){
    var nome = (document.getElementById("acceptNome").value || "").trim();
    if(nome.length < 3){ alert("Informe seu nome para registrar o aceite."); return; }
    var now = new Date();
    var dataStr = now.toLocaleDateString("pt-BR") + " às " + now.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
    var btn = document.getElementById("acceptBtn");
    btn.disabled = true;
    btn.textContent = "Registrando…";
    var enviado = false;
    try{
      if(window.parent && window.parent !== window && typeof window.parent.conteqRegistrarAceite === "function"){
        window.parent.conteqRegistrarAceite({nome:nome, em:now.toISOString(), texto:dataStr});
        enviado = true;
      }
    }catch(e){}
    if(!enviado){
      try{ localStorage.setItem(STORAGE_KEY, dataStr); }catch(e){}
      mostrarAceito(dataStr);
    }
  }
  // chamado pela página hospedeira quando o registro no banco termina
  window.conteqAceiteConfirmado = function(texto){ mostrarAceito(texto); };
  window.conteqAceiteFalhou = function(motivo){
    var btn = document.getElementById("acceptBtn");
    btn.disabled = false;
    btn.textContent = "Aceitar proposta";
    alert(motivo || "Não foi possível registrar o aceite. Tente novamente.");
  };
  (function(){
    try{
      if(JA_ACEITA){ mostrarAceito(JA_ACEITA); return; }
      var saved = localStorage.getItem(STORAGE_KEY);
      if(saved) mostrarAceito(saved);
    }catch(e){}
  })();
<\/script>
</body>
</html>`;
}
