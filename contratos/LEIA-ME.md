# Conteq · Gerador de contratos

App estático (HTML, CSS e JavaScript puro, sem build e sem login) que preenche os contratos da CONTEQ.
Escolhe-se o tipo de contrato, preenchem-se os campos, vê-se o documento ao lado e baixa-se o `.docx`.

## Tipos de contrato
Simples Nacional · Lucro Presumido · Lucro Real · Produtor Rural · Empregador Doméstico · Pessoa Física · Departamento Pessoal

## Como funciona
- `templates/*.docx`: os contratos originais, com os campos marcados como `{{NOME DO CAMPO}}`.
- `schemas.js`: para cada contrato, a lista de campos, as opções (módulos, devedor solidário, testemunhas, pacote de NFS-e) e as validações.
- `engine.js`: abre o modelo no navegador (JSZip), troca os campos, remove o que não foi contratado e devolve o `.docx`.
- `extenso.js`: valores e dias por extenso, automáticos.
- `app.js` + `app.css`: a interface. Rascunhos e dados da CONTEQ ficam só no `localStorage` do navegador.

## Sintaxe dos modelos
| Marca | Efeito |
|---|---|
| `{{CAMPO}}` | valor do campo; em branco vira `__________` |
| `{{CAMPO?}}` / `{{CAMPO?\|prefixo}}` | opcional; some se vazio |
| `{{CAMPO EXTENSO}}` | valor ou dia por extenso, automático |
| `{{X:OPCAO}}` | `X` se a opção está marcada, espaço se não: `( X )` |
| `{{@OPCAO}}` | remove o parágrafo se a opção não foi contratada (`:table` remove a tabela, `:cell` esvazia a célula) |
| `{{#OPCAO}}…{{/OPCAO}}` / `{{#!OPCAO}}…{{/!OPCAO}}` | trecho que só aparece se a opção está (ou não está) marcada |
| `{{NUM:grupo}}` / `{{LET:grupo}}` | numeração romana (I, II…) ou por letras (a, b…) sempre sequencial, mesmo quando itens são removidos |

## Alterar um contrato
1. Ajuste o texto no `.docx` original (em `/build/orig`, fora deste repositório) ou diretamente em `tools/build_templates.py`.
2. `python3 tools/build_templates.py <pasta dos originais desempacotados> templates`
3. `node tests/crosscheck.js` confere se modelo e `schemas.js` estão alinhados.
4. Publicar: `git push` (a Vercel publica sozinha).

## Dados da CONTEQ
O botão **Dados da CONTEQ** (barra lateral) guarda e-mail oficial, WhatsApp e portal, que entram em todos os contratos.
O e-mail já vem como `comercial@conteqsolucoes.com`; para mudar o padrão, edite `CONTEQ_PADRAO` em `schemas.js`.

## Rodar localmente
```
python3 -m http.server 8000   # e abrir http://localhost:8000
```
