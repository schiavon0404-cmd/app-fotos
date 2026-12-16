# App de fotos para marketplace – Plano de construção

> **Para quem for executar:** use superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa por tarefa. Os passos usam caixas `- [ ]` para acompanhar.

**Objetivo:** app de navegador, no celular, que guia as fotos do produto, lê a etiqueta, ajusta roupas com IA, confere o resultado e entrega tudo nomeado no Drive compartilhado.

**Arquitetura:** Next.js na Vercel. Supabase guarda login, banco e fotos temporárias. O trabalho pesado roda em segundo plano com Vercel Workflow (passos que repetem sozinhos em caso de falha). O OpenAI lê a etiqueta, edita roupas e confere o resultado. O `sharp` padroniza o tamanho e o fundo. O envio ao Drive é feito pelo servidor.

**Stack:** Next.js (App Router) + TypeScript, Vitest, Supabase (Auth, Postgres, Storage), SDK `openai`, `sharp`, `googleapis`, Workflow SDK (`'use workflow'` e `'use step'`).

**Desenho:** `docs/superpowers/specs/2026-12-15-app-fotos-marketplace-design.md` (aprovado pelo Raphael em 15/12/2026).

## Restrições globais (valem para todas as tarefas)
- Foto final: **1200x1200 pixels, JPEG, fundo branco**, de 4 a 5 fotos por produto.
- Nome do arquivo: `CODIGOMITRYUS_COR_ORDEM-posicao.jpg`. Ordem inicial (editável em um só lugar): roupa = etiqueta, frente, costas, detalhe, look; calçado = etiqueta, lateral, par, solado, detalhe.
- Pasta no Drive: `Fotos Marketplace / CODIGO_COR / final` e `/ original`, dentro de um Drive compartilhado.
- **Calçado nunca é recriado por IA.** O app só recorta, limpa o fundo, deixa branco e enquadra.
- **Sem pessoa ou modelo humano** nas imagens geradas. A posição "look" usa cabide ou manequim.
- A conferência compara original e ajustada em: cor, estampa, logotipo, forma, quantidade de peças. No máximo 2 refazer. Depois disso, a foto fica "revisar".
- Nenhuma foto ajustada por IA vai para `final` sem passar na conferência.
- Chave da OpenAI só no servidor. Nomes dos modelos e preços ficam em variáveis de ambiente, nunca no código.
- Fotos temporárias são apagadas depois do envio ao Drive. Há limite diário de gasto.
- Toda a interface é em português.

## Pontos de atenção (cada um tem teste na tarefa dona)
1. Etiqueta ilegível ou sem código: o app não deixa seguir até alguém digitar o código. *(Tarefa 3)*
2. Cor com acento, espaço ou barra (ex.: "Azul Marinho/Branco"): o nome do arquivo e da pasta ficam limpos e sem barra. *(Tarefa 1)*
3. Mesmo código e cor fotografados duas vezes, ou foto refeita: nada é sobrescrito sem aviso. Cada envio guarda a versão. *(Tarefa 6)*
4. Celular perde o sinal ou fecha o navegador no meio do envio: a foto não se perde e o envio recomeça. *(Tarefa 4)*
5. OpenAI fora do ar, lenta ou com erro na conferência: a foto vai para "revisar" e nunca para `final`. *(Tarefa 9)*

## Estrutura de arquivos
- `src/regras/` – regras de negócio em um só lugar: `sequencias.ts`, `nomes.ts`, `config.ts`
- `src/ia/` – `etiqueta.ts`, `ajusteRoupa.ts`, `conferencia.ts`, `cliente.ts`
- `src/imagem/` – `padronizar.ts`, `calcado.ts`, `qualidade.ts`
- `src/drive/enviar.ts`
- `src/fluxo/processarFoto.ts` – o trabalho em segundo plano
- `src/app/` – telas (`login`, `produtos`, `capturar/[id]`, `revisar/[id]`) e rotas `api/`
- `instrucoes/roupa.json` – instruções editáveis do robô, por posição
- `exemplos/` – biblioteca de exemplos aprovados e reprovados
- `supabase/migrations/` – tabelas e regras de acesso

---

### Task 0: Fundação

**Arquivos:** criar o projeto Next.js + TS, `vitest.config.ts`, `.env.example`, `supabase/migrations/001_base.sql`, `src/regras/config.ts`

**Interfaces – produz:**
- `config: { modeloVisao: string; modeloImagem: string; limiteDiarioUsd: number; precoImagemUsd: number; maxRefazer: 2 }`, lida do ambiente. Falha com mensagem clara se faltar variável.
- Tabelas: `produtos(id, codigo, cor, tipo, marca, tamanho, criado_por, criado_em)`, `fotos(id, produto_id, ordem, posicao, status, versao, tentativas, custo_usd, caminho_original, caminho_final, drive_id, observacao)`. `status` vale `pendente | processando | pronta | revisar`.
- Acesso por linha ligado: cada funcionário só vê os produtos da empresa depois de logado.

- [ ] **Passo 1:** teste `config falha sem OPENAI_API_KEY` esperando erro com o nome da variável.
- [ ] **Passo 2:** rodar `npx vitest run` e ver falhar.
- [ ] **Passo 3:** implementar `config.ts` e a migração. Rodar de novo e ver passar.
- [ ] **Passo 4:** `git init` e commit "fundação do projeto".

### Task 1: Regras de nome e sequência

**Arquivos:** `src/regras/nomes.ts`, `src/regras/sequencias.ts`, `tests/regras.test.ts`

**Interfaces – produz:**
- `type Tipo = 'roupa' | 'calcado'`
- `type Posicao = 'etiqueta'|'frente'|'costas'|'detalhe'|'look'|'lateral'|'par'|'solado'`
- `sequenciaPorTipo(tipo: Tipo): Posicao[]`
- `limparCor(cor: string): string`
- `nomeArquivo(p: { codigo: string; cor: string; ordem: number; posicao: Posicao }): string`
- `nomePasta(p: { codigo: string; cor: string }): string`

- [ ] **Passo 1:** testes:
  - `nomeArquivo({codigo:'45821', cor:'Azul', ordem:2, posicao:'costas'}) === '45821_AZUL_02-costas.jpg'`
  - `limparCor('Azul Marinho/Branco') === 'AZUL-MARINHO-BRANCO'`
  - `limparCor('Cinza Açaí') === 'CINZA-ACAI'`
  - `nomePasta({codigo:'45821', cor:'Azul'}) === '45821_AZUL'`
  - `sequenciaPorTipo('roupa')` e `sequenciaPorTipo('calcado')` iguais às listas das restrições globais.
  - `nomeArquivo` com código vazio lança erro.
- [ ] **Passo 2:** ver falhar. **Passo 3:** implementar (maiúsculas, sem acento, só letras, números e hífen). **Passo 4:** ver passar. **Passo 5:** commit.

### Task 2: Login e telas base

**Arquivos:** `src/app/login/page.tsx`, `src/app/produtos/page.tsx`, `src/middleware.ts`, `tests/login.test.ts`

**Interfaces – produz:** `exigirUsuario(req): Promise<{ id: string; email: string }>`. Lança 401 se não houver login.

- [ ] **Passo 1:** teste: rota `/produtos` sem login redireciona para `/login`; rota `api/*` sem login devolve 401.
- [ ] **Passo 2:** ver falhar, implementar com Supabase Auth (e-mail e senha, usuários criados pelo Raphael, sem cadastro aberto), ver passar. A tela de lista de produtos mostra os produtos com status. Visual conforme `anthropic-skills:zuazen-marca` e `anthropic-skills:frontend-design`.
- [ ] **Passo 3:** commit.

### Task 3: Leitura da etiqueta

**Arquivos:** `src/ia/cliente.ts`, `src/ia/etiqueta.ts`, `tests/etiqueta.test.ts`

**Interfaces – produz:**
- `type DadosEtiqueta = { codigo: string | null; cor: string | null; tamanho: string | null; marca: string | null; tipo: Tipo; confianca: number }`
- `lerEtiqueta(imagem: Buffer, cliente: ClienteIA): Promise<DadosEtiqueta>`. Usa a Responses API com imagem e saída em JSON de formato fixo. O `ClienteIA` é injetado, para o teste usar um falso.

- [ ] **Passo 1:** testes com cliente falso: devolve `codigo:null` e o resultado mantém `null`, sem inventar; resposta fora do formato lança erro claro; `tipo` só aceita `roupa` ou `calcado`.
- [ ] **Passo 2:** a tela de etiqueta (em `capturar/[id]`) mostra os campos, mostra o tipo identificado (roupa ou calçado) com um toque para trocar se estiver errado, e **bloqueia o botão "continuar" enquanto `codigo` estiver vazio** (ponto de atenção 1). Teste do componente para isso.
- [ ] **Passo 3:** implementar, ver passar, commit.
- [ ] **Passo 4 (uso real):** testar com 5 etiquetas reais da Zuazen. Se o código não for lido em 4 de 5, ajustar o prompt antes de seguir.

### Task 4: Captura guiada e envio das fotos

**Arquivos:** `src/app/capturar/[id]/page.tsx`, `src/imagem/qualidade.ts`, `src/app/api/fotos/route.ts`, `tests/qualidade.test.ts`

**Interfaces – produz:**
- `avaliarQualidade(img: ImageData): { nitida: boolean; clara: boolean; fundoClaro: boolean }`, roda no navegador.
- `POST /api/fotos` recebe `{ produtoId, ordem, posicao, arquivo }`, guarda no Storage, cria a linha em `fotos` com `status:'pendente'` e dispara o Tarefa 7.

- [ ] **Passo 1:** testes de `avaliarQualidade` com imagens de exemplo: tremida ⇒ `nitida:false`; escura ⇒ `clara:false`.
- [ ] **Passo 2:** a tela mostra moldura quadrada, exemplo da pose (por tipo) e avisa para repetir antes de enviar.
- [ ] **Passo 3:** fila local no navegador: se o envio falhar, a foto fica guardada (IndexedDB) e é reenviada sozinha quando voltar o sinal. Teste: simular falha de rede e ver a foto ser reenviada (ponto de atenção 4).
- [ ] **Passo 4:** a tela vai para a próxima pose logo após o envio, sem esperar processamento.
- [ ] **Passo 5:** commit.

### Task 5: Padronização da imagem

**Arquivos:** `src/imagem/padronizar.ts`, `tests/padronizar.test.ts`

**Interfaces – produz:**
- `padronizar(buf: Buffer): Promise<Buffer>` – JPEG 1200x1200, fundo branco, imagem centralizada, sem esticar.
- `fundoEhBranco(buf: Buffer): Promise<boolean>` – confere as bordas.

- [ ] **Passo 1:** testes: foto 3000x2000 vira 1200x1200; foto retrato mantém proporção com bordas brancas; `fundoEhBranco` verdadeiro para o resultado e falso para uma foto de fundo cinza escuro.
- [ ] **Passo 2:** implementar com `sharp`, ver passar, commit.

### Task 6: Envio ao Drive

**Arquivos:** `src/drive/enviar.ts`, `tests/drive.test.ts`

**Interfaces – produz:** `enviarParaDrive(p: { pasta: string; subpasta: 'final'|'original'; nome: string; arquivo: Buffer; versao: number }, drive: ClienteDrive): Promise<{ driveId: string }>`. Cria as pastas se não existirem. Usa `supportsAllDrives: true`. Se o nome já existir, grava como `..._v2.jpg` e nunca sobrescreve (ponto de atenção 3).

- [ ] **Passo 1:** testes com cliente falso: cria `Fotos Marketplace/45821_AZUL/final`; segundo envio do mesmo nome vira `_v2`; erro do Drive sobe com mensagem clara.
- [ ] **Passo 2:** implementar. A conta de serviço entra como membro do Drive compartilhado (a Zuazen libera no admin do Workspace). Passo manual: o Raphael ou o administrador adiciona o e-mail da conta de serviço ao Drive compartilhado.
- [ ] **Passo 3:** teste real com uma foto de exemplo, conferir no Drive. Commit.

### Task 7: Segundo plano, versão 1 (sem IA de ajuste)

**Arquivos:** `src/fluxo/processarFoto.ts`, `tests/fluxo.test.ts`

**Interfaces – consome:** `padronizar`, `enviarParaDrive`, `nomeArquivo`, `nomePasta`. **Produz:** `processarFoto(fotoId: string): Promise<void>`, com passos separados (`'use step'`) para carregar, padronizar, enviar e fechar.

- [ ] **Passo 1:** testes: foto pendente termina com `status:'pronta'`, a original vai para a subpasta `original`, a padronizada vai para `final` e `drive_id` fica preenchido; falha temporária do Drive é repetida; ao terminar, a foto temporária some do Storage.
- [ ] **Passo 2:** implementar e ligar à rota de envio (Tarefa 4). Nesta versão, a foto vai padronizada, sem IA. É a **primeira entrega usável**.
- [ ] **Passo 3:** commit.

### Task 8: Calçado (só recorte e fundo)

**Arquivos:** `src/imagem/calcado.ts`, `tests/calcado.test.ts`

**Interfaces – produz:** `processarCalcado(buf: Buffer): Promise<Buffer>` – recorta o tênis, deixa o fundo branco e chama `padronizar`. Nunca chama IA generativa.

- [ ] **Passo 1:** testes: resultado tem 1200x1200 e `fundoEhBranco`; a função não importa nada de `src/ia/ajusteRoupa`.
- [ ] **Passo 2:** testar duas opções de remoção de fundo (biblioteca local de remoção de fundo e recorte por contraste) com 5 fotos reais de tênis. Escolher a que não corta cadarço nem solado. Anotar a escolha no código.
- [ ] **Passo 3:** ligar ao fluxo para `tipo === 'calcado'`. Commit.

### Task 9: Ajuste de roupa e conferência

**Arquivos:** `src/ia/ajusteRoupa.ts`, `src/ia/conferencia.ts`, `instrucoes/roupa.json`, `tests/ia.test.ts`

**Interfaces – produz:**
- `ajustarRoupa(original: Buffer, posicao: Posicao, cliente: ClienteIA): Promise<Buffer>` – chamada de edição de imagem. A instrução por posição vem de `instrucoes/roupa.json`.
- `type Veredito = { aprovado: boolean; problemas: ('cor'|'estampa'|'logotipo'|'forma'|'quantidade')[]; observacao: string }`
- `conferir(original: Buffer, ajustada: Buffer, cliente: ClienteIA): Promise<Veredito>`

- [ ] **Passo 1:** testes com cliente falso: veredito com `problemas:['cor']` ⇒ `aprovado:false`; resposta fora do formato ⇒ `aprovado:false` com observação "conferência inválida"; erro ou tempo esgotado ⇒ `aprovado:false` (ponto de atenção 5).
- [ ] **Passo 2:** em `processarFoto`, para roupa: ajustar ⇒ conferir ⇒ se reprovar, refazer com os `problemas` na instrução, até `config.maxRefazer`. Depois disso, `status:'revisar'` e a original só padronizada vai para `original`, nunca para `final`. Teste dos dois caminhos.
- [ ] **Passo 3:** registrar `custo_usd` por foto. Se a soma do dia passar de `config.limiteDiarioUsd`, a foto fica `pendente` com aviso e nada é cobrado a mais. Teste.
- [ ] **Passo 4 (uso real):** rodar 10 fotos reais de roupa. Medir quantas passam sem revisão. Ajustar `instrucoes/roupa.json`. Commit.

### Task 10: Painel e revisão

**Arquivos:** `src/app/produtos/page.tsx`, `src/app/revisar/[id]/page.tsx`, `src/app/api/revisao/route.ts`, `tests/revisao.test.ts`

**Interfaces – produz:** `POST /api/revisao` recebe `{ fotoId, acao: 'aprovar'|'refazer', motivo? }`. "Aprovar" envia a ajustada para `final`. "Refazer" volta para a fila, com o motivo na instrução, e grava a decisão em `exemplos/`.

- [ ] **Passo 1:** testes: aprovar move para `final`; refazer incrementa `versao`; sem login devolve 401.
- [ ] **Passo 2:** o painel mostra ✔ pronto, ⏳ processando e ⚠ revisar por produto, com o custo estimado. A revisão mostra original e ajustada lado a lado. Commit.

### Task 11: Segurança e teste real

- [ ] **Passo 1:** usar `superpowers:requesting-code-review` (única revisão de código) e corrigir o que for grave.
- [ ] **Passo 2:** pesquisar boas práticas atuais de segurança (chaves, acesso por linha, limite de uso, envio de arquivos) e comparar com o projeto.
- [ ] **Passo 3:** pedir a outro agente que tente invadir o app: acessar sem login, ler fotos de outro usuário, estourar o limite, enviar arquivo falso. Corrigir e repetir.
- [ ] **Passo 4:** teste com **10 produtos reais** (roupa e calçado). Critério: nenhuma foto com cor alterada em `final` e pelo menos 9 em 10 produtos prontos sem revisão manual.
- [ ] **Passo 5:** conferir os nomes e as pastas no Drive e o gasto do teste contra a fatura da OpenAI. Só então liberar para as lojas, com autorização do Raphael.
