# App de fotos para marketplace – Zuazen

Desenho para aprovação. Nada foi construído ainda.

## 1. Para que serve
Padronizar as fotos de produto para os marketplaces e acelerar o cadastro. O funcionário fotografa guiado pelo app. O robô lê a etiqueta, ajusta as fotos, confere o resultado e deixa tudo nomeado no Drive.

**Quem usa:** funcionários das lojas (fotografam, no celular) e quem faz o cadastro ou o agente treinado (pegam as fotos no Drive).

## 2. Como funciona (passo a passo)
1. **Entrar:** login individual, criado pelo Raphael.
2. **Foto 1, a etiqueta:** a IA lê código do Mitryus, cor, tamanho e marca. O funcionário confere e corrige na tela.
3. **Tipo da peça, identificado pelo robô:** pela foto da etiqueta e pelas fotos seguintes, a IA decide se é roupa ou calçado. O funcionário só confirma na tela, com um toque, se estiver errado. Isso define a sequência de fotos e o exemplo de cada pose.
4. **Fotos 2 a 5, uma por vez:** o app mostra a moldura quadrada e o exemplo da pose. No próprio celular ele avisa se a foto está tremida, escura ou torta e pede para repetir na hora.
5. **Sem espera:** cada foto vai para uma fila assim que é tirada, e o app já pede a próxima.
6. **Em segundo plano, por foto:**
   - **Roupa:** a IA tira amassados, deixa o fundo branco e refaz a posição ou o ângulo pedido.
   - **Calçado:** a IA não recria o tênis. O app só recorta, limpa o fundo, deixa branco e enquadra em 1200x1200. Isso evita mudar forma, cor ou detalhe do calçado.
   - Outra checagem da IA compara original e ajustada: cor, estampa, logotipo, forma e quantidade de peças.
   - Se reprovar, pede de novo, com a instrução corrigida, até 2 vezes.
   - Se continuar reprovando, a foto fica marcada "revisar" e o app guarda a original só com fundo e tamanho tratados, sem a IA recriar a peça.
   - A foto final sai em 1200x1200 pixels, JPEG, fundo branco.
7. **Drive:** pasta `Fotos Marketplace / CODIGO_COR /` com as subpastas `final` e `original`.
8. **Painel:** lista de produtos com ✔ pronto, ⏳ processando ou ⚠ revisar. Na revisão, as fotos aparecem lado a lado, com os botões "aprovar" e "refazer".

## 3. Nome dos arquivos
`CODIGOMITRYUS_COR_ORDEM-posicao.jpg`, por exemplo `45821_AZUL_01-etiqueta.jpg` e `45821_AZUL_02-frente.jpg`.
A ordem das fotos segue o que você quer mostrar no marketplace e muda por tipo de peça. Eu proponho esta ordem inicial, e você ajusta:
- **Roupa:** etiqueta, frente, costas, detalhe, look.
- **Calçado:** etiqueta, lateral, par, solado, detalhe. Essas fotos são sempre reais, só recortadas e com fundo branco.

## 4. Como o robô "aprende"
Não é treinar o modelo da OpenAI. O que melhora com o tempo são as instruções por tipo de peça, que ficam em um arquivo editável, e uma biblioteca de exemplos aprovados e reprovados, que cresce a cada revisão.

## 5. Como será construído (decisões minhas)
- **Site que abre no navegador do celular**, hospedado na Vercel (opção 2 que você escolheu).
- **Segundo plano durável:** Vercel Workflow, que repete passos que falham e continua depois de uma queda. Não uso `waitUntil`: ele não repete e é cancelado se o tempo da função acabar.
- **IA:** modelo de leitura de imagem para a etiqueta e a conferência, e modelo de edição de imagem para o ajuste. Os nomes dos modelos ficam em configuração, não no código, porque a OpenAI troca e desativa modelos (o `gpt-image-1`, por exemplo, foi desligado em 23/10/2026).
- **Drive:** o envio é feito pelo servidor, para um Drive compartilhado do Google Workspace da Zuazen (você confirmou que existe). Se o Workspace não permitir esse acesso, uso um arquivador próprio como alternativa.
- **Segurança:** a chave da OpenAI fica só no servidor, o login é obrigatório, as fotos temporárias são apagadas depois do envio e há limite diário de uso.

## 6. Fora do escopo (versão 1)
- Cadastrar direto no Mitryus ou no marketplace.
- Gerar título e descrição do anúncio (fica para a versão 2).
- Criar pessoa ou modelo vestindo a peça. É o maior risco de mudar a cor e o caimento. As posições da versão 1 usam cabide, manequim ou peça esticada.

## 7. O que não pode acontecer (anti-objetivos)
- A IA mudar cor, estampa, logotipo ou forma da peça e a foto seguir para o Drive sem aviso.
- O funcionário esperar a IA entre uma foto e outra.
- Gastar mais do que o limite diário definido.

## 8. Riscos e pontos em aberto
- **Drive (decidido):** Drive compartilhado do Workspace da Zuazen, com arquivador como plano B. Falta alguém com acesso de administrador do Workspace liberar a conexão na hora de construir.
- **Código do Mitryus (decidido):** o código aparece na etiqueta. A IA lê, o funcionário confere e corrige se preciso.
- **Custo:** o preço por imagem editada não foi verificado. O painel mostra o custo estimado por produto, e o limite diário evita susto.
- **Regras de cada marketplace:** a versão 1 usa um único padrão (1200x1200, fundo branco). Eu não conferi as regras individuais de cada marketplace.

## 9. Como saberemos que deu certo
Teste com 10 produtos reais antes de liberar para as lojas. Critério: nenhuma foto com cor alterada chega ao Drive e pelo menos 9 em 10 produtos ficam prontas sem revisão manual.

## 10. Etapas de construção
1. Captura guiada, leitura da etiqueta, identificação roupa ou calçado, nomes e envio ao Drive, ainda sem ajuste por IA.
2. Ajuste por IA, conferência automática e tentativas de refazer, em segundo plano.
3. Painel de status e revisão lado a lado.
4. Teste com 10 produtos reais.
5. Revisão de código, teste de segurança por outro agente e pesquisa de boas práticas de segurança.
