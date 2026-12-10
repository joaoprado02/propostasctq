# Conteq CRM — versão Firebase (produção)

> **Desde dez/2026 o painel é um hub com dois módulos: Propostas e Contratos.**
> Depois do login abre a tela **Início**, com os dois módulos e a lista de propostas
> aceitas que ainda não têm contrato. O seletor no topo da barra lateral troca de módulo.
> O gerador de contratos fica em `/contratos/` e usa o mesmo login e a mesma lista de usuários.

App de CRM + gerador de propostas da Conteq Soluções Contábeis, com login,
banco de dados próprio (Firestore) e papéis de usuário.

## Arquivos

| Arquivo | O que é | Vai para a Vercel? |
|---|---|---|
| `index.html` | O painel (login, clientes, serviços, calculadora, propostas) | sim |
| `proposta.html` | A página que o **cliente** abre pelo link da proposta | sim |
| `proposta-doc.js` | O documento da proposta, usado pelo painel e pela página do cliente | sim |
| `firebase-config.js` | Chaves do projeto Firebase (já preenchidas) | sim |
| `firestore.rules` | Regras de segurança — cola no Console do Firebase | não |
| `LEIA-ME.md` | Este arquivo | tanto faz |

> Os quatro primeiros precisam ficar **na mesma pasta**, lado a lado. Se faltar
> um, o app abre pela metade e sem aviso claro.

## Passo a passo (uma vez só)

### 1. Criar o projeto Firebase
1. Acesse `console.firebase.google.com` → **Adicionar projeto** → nome: `conteq-crm`.
2. Pode desativar o Google Analytics (não é usado aqui).

### 2. Ativar o login por e-mail e senha
1. Menu lateral → **Criação** → **Authentication** → **Começar**.
2. Aba **Sign-in method** → **E-mail/senha** → ativar o primeiro botão → **Salvar**.
   (Não ative "link de e-mail".)

### 3. Criar o banco de dados
1. Menu lateral → **Criação** → **Firestore Database** → **Criar banco de dados**.
2. Escolha o modo **produção** e a região `southamerica-east1` (São Paulo).
3. Depois de criado, abra a aba **Regras**, apague tudo e cole o conteúdo do
   arquivo `firestore.rules` → **Publicar**.

### 4. Criar o SEU usuário (o primeiro admin)
Como ninguém tem acesso ainda, o primeiro usuário nasce pelo Console:
1. **Authentication** → aba **Users** → **Adicionar usuário** → seu e-mail e uma senha.
2. Copie o **UID** que aparece na lista (coluna "Identificador do usuário").
3. **Firestore Database** → **Iniciar coleção** → ID da coleção: `users`.
4. **ID do documento**: cole o UID copiado. Adicione os campos:

   | Campo | Tipo | Valor |
   |---|---|---|
   | `nome` | string | Seu nome |
   | `email` | string | Seu e-mail |
   | `role` | string | `admin` |
   | `ativo` | boolean | `true` |

5. Salvar. A partir daqui, todos os outros usuários você cria dentro do
   próprio app, na aba **Usuários** — não precisa mais mexer no Console.

### 5. Chaves do app web — FEITO
O `firebase-config.js` já está preenchido com as chaves do projeto `propostas-ctq`.
Nada a fazer aqui.

### 6. Publicar na Vercel — automático desde dez/2026

Este repositório está conectado ao projeto `propostas-ctq` na Vercel. Todo commit
na branch `main` publica sozinho, no mesmo endereço de sempre
(`propostas-ctq.vercel.app`). Não há build: é site estático.

Os arquivos listados no `.vercelignore` (`LEIA-ME.md` e `firestore.rules`) ficam
no repositório mas não vão para o site público.

As instruções abaixo valem apenas se um dia a conexão com o Git for desfeita.

#### Publicação manual (só se necessário)
1. Coloque os três arquivos (`index.html`, `firebase-config.js` e, se quiser,
   este `LEIA-ME.md`) numa pasta só. O `firestore.rules` não precisa ir junto —
   ele já foi publicado no Firebase e não faz parte do site.
2. Acesse `vercel.com/new`.
3. Procure a opção de subir arquivos direto (**"deploy a template or upload"** /
   arrastar a pasta). Arraste a pasta inteira — não só o `index.html`, senão o
   app abre sem as chaves do Firebase.
4. Não há build nem framework: é site estático. Pode deixar tudo no padrão.

### 6b. Republicar as regras do Firestore — OBRIGATÓRIO nesta versão
O `firestore.rules` mudou: ele agora libera a coleção `public_proposals`, que é
o que permite o cliente abrir a proposta pelo link e registrar o aceite.

Console do Firebase → **Firestore Database** → aba **Regras** → apague tudo,
cole o conteúdo novo do `firestore.rules` → **Publicar**.

Sem isso, o botão "Gerar link" falha com erro de permissão.

### 7. Liberar o domínio no Firebase — OBRIGATÓRIO
Terminado o deploy, a Vercel te dá um endereço (ex.: `propostas-ctq.vercel.app`).
Volte ao Console do Firebase → **Authentication → Settings → Domínios autorizados**
→ **Adicionar domínio** → cole esse endereço (só o domínio, sem `https://`).

Sem isso o login é recusado no ar, mesmo com tudo certo. É o erro mais comum
dessa etapa: o app abre, você digita a senha e nada acontece.

## Importar clientes de uma planilha

Aba **Clientes** → **⭳ Importar planilha**.

1. **Baixar planilha modelo** gera `modelo-clientes-conteq.xlsx` com as colunas
   certas e duas linhas de exemplo — apague os exemplos antes de importar.
2. Preencha uma linha por cliente. Só a coluna de nome é obrigatória; cidade em
   branco vira "Rio Branco – Acre" e tipo em branco vira PJ.
3. Envie a planilha preenchida. Antes de gravar, o app mostra o que vai importar
   e o que vai ignorar.

Aceita `.xlsx`, `.xls` e `.csv`. Os nomes das colunas não precisam ser idênticos
aos do modelo: "Cliente", "Razão social", "WhatsApp", "Celular", "Cidade" e
variações são reconhecidos. Clientes que já existem no cadastro (mesmo nome e
mesma empresa) são ignorados, e repetições dentro da própria planilha também.

## Como enviar uma proposta ao cliente

1. Gere a proposta normalmente.
2. Na aba **Propostas**, clique em **Gerar link**. O link já vai copiado para a
   área de transferência e a proposta passa a constar como "enviada".
3. Cole o link no WhatsApp ou no e-mail. O cliente abre no celular, lê e, se
   concordar, preenche nome e CPF/CNPJ e clica em **Aceitar proposta**.
4. O aceite é gravado com data e hora. No seu painel, clique em **↻ Atualizar**:
   o status vira "Aceita" sozinho, com o nome de quem aceitou.

O aceite só pode ser dado uma vez por proposta — depois disso, as regras do
Firestore recusam qualquer alteração naquele registro. O botão de aceite que
aparece na pré-visualização dentro do painel é apenas ensaio e avisa isso.

## Papéis

| | Administrador | Comercial |
|---|---|---|
| Criar clientes e propostas | sim | sim |
| Editar clientes | sim | sim |
| Excluir clientes e propostas | sim | **não** |
| Editar biblioteca de serviços | sim | **não** (só consulta) |
| Gerenciar usuários | sim | **não** |

## Sobre segurança

As chaves em `firebase-config.js` são públicas por natureza — ficam visíveis no
navegador de qualquer visitante. Isso é esperado no Firebase. Quem protege os
dados são as regras em `firestore.rules`: estar logado não basta, a pessoa só
enxerga alguma coisa se existir um documento `users/{uid}` com `ativo: true`.
Alguém que crie uma conta por fora não lê nada.

Endurecimento opcional: em **Authentication → Settings → User actions**, desmarcar
a criação de contas pelo cliente fecha de vez o cadastro externo — mas aí a aba
**Usuários** do app para de funcionar e todo usuário novo passa a ser criado no
Console do Firebase.

## Limites do plano gratuito (Spark)

Cota diária do Firestore: 50 mil leituras, 20 mil escritas e 1 GiB de
armazenamento. Para o uso de um escritório contábil, com algumas dezenas de
propostas por mês, isso não chega perto do teto. Diferente do Supabase, o
projeto não pausa por inatividade.

## Módulo de contratos (`/contratos/`)

- Os 7 modelos da CONTEQ: Simples Nacional, Lucro Presumido, Lucro Real, Produtor Rural,
  Empregador Doméstico, Pessoa Física e Departamento Pessoal.
- **Gerar contrato** numa proposta aceita abre o contrato já com razão social, contato
  (como representante), e-mail do cliente, município/UF, honorário mensal e dia de
  vencimento. O regime da proposta escolhe o modelo (Simples, Presumido, Real e Rural);
  nos outros regimes a pessoa escolhe o tipo.
- CPF/CNPJ, endereço e dados do representante não existem na proposta: são preenchidos
  no contrato.
- Ao baixar o `.docx` de um contrato que veio de proposta, a proposta recebe o campo
  `contrato` (tipo, data e quem gerou). É isso que move a proposta de "Falta contrato"
  (amarelo) para "Contrato gerado" (preto). Não exige mudança nas regras do Firestore.
- Os rascunhos dos contratos e os "Dados da CONTEQ" (WhatsApp, portal) ficam no navegador
  de quem usa. Os modelos e as instruções de manutenção estão em `contratos/LEIA-ME.md`
  e `contratos/tools/` (fora do site publicado).
