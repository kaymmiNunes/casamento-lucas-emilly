# Análise inicial da versão 4

Arquivo analisado: `convite-casamento/index.html` (72 kB, 119 linhas, HTML + CSS + JS + SVG no mesmo arquivo) e `LEIA-ME.txt`.

## Arquitetura

- CSS em **três camadas sobrepostas** ("V1", "V2 — choreographed motion", "V3 — Fuchsia fine-art"), com `:root` declarado três vezes e regras redefinindo as anteriores (`.hero`, `.btn`, `.count`, `.envelope`, `.reveal.ready` neutralizado depois). Difícil prever qual regra vale.
- Dados do casamento espalhados entre HTML (datas, endereços, versículo) e JS (presentes, prazo do RSVP, data da contagem).
- Painel administrativo dentro da página pública, num `<dialog>`, sem separação de área.
- Funções globais e acesso direto ao `localStorage` nas telas; sem camada de dados.

## Animações

- Envelope: a carta terminava com `scale(2.6)` + `opacity: 0` enquanto a página aparecia por baixo — não havia continuidade entre carta e portal.
- `z-index` trocado dentro de `@keyframes` (49%→51%) para a aba e a carta: gera "estalos" e depende do navegador.
- Remoção de animações ociosas no clique (salto de posição do selo/envelope).
- Pétalas: uma única animação 2D (`translate3d + rotate`), sem profundidade; densidade reduzida só por `nth-child` no CSS.
- `MutationObserver` no `body` para reobservar revelações — custo desnecessário.
- `filter: blur()` animado em elementos de entrada do hero.

## Desempenho

- `@import` de fontes dentro do CSS (cadeia bloqueante).
- `filter: drop-shadow` em elementos grandes (cartão do hero), repintado a cada quadro de animação dos filhos.
- `setInterval` de 1 s para a contagem (deriva) e de 30 s para o prazo.
- `getBoundingClientRect` duas vezes por dígito a cada segundo.

## Acessibilidade

- Dourado `#A1855E`/`#A68146` usado em textos pequenos (≈3,4:1, abaixo de 4,5:1).
- Campo "familiares" com `hidden` e `style="display:none"` simultâneos; `select` para sim/não (área de toque pequena).
- Contagem regressiva sem texto alternativo legível.
- Mensagens de sucesso mostradas com `display:block`, sem gerenciamento de foco.

## Segurança

- `innerHTML` com template dos presentes (dados estáticos hoje, mas um risco se vierem do usuário/admin).
- `confirm()` nativo para limpar dados.
- Sem limites/normalização de nomes; duplicidade não tratada.
- Sem cabeçalhos de segurança/CSP.

## Funcionalidades incompletas ou ausentes

- Não havia galeria, apresentação do casal, cadastro de convidados, controle financeiro, mensagens, exportação Excel nem configurações.
- Presentes: 3 itens fixos, sem quantidade, filtro, pesquisa, estados, imagens ou histórico; reserva e contribuição tratadas igualmente.
- RSVP: confirmação familiar como texto livre; sem edição; sem consentimento (LGPD).
- Música só via arquivo local selecionado pelo usuário; sem fade nem volume.

## Experiência móvel

- Navegação horizontal com rolagem escondida; botão "Confirmar presença" oculto.
- Envelope sem adaptação para paisagem baixa além de `scale(.78)` no conteúdo.

## O que foi preservado

Paleta, envelope marfim com selo, papel artesanal com borda irregular (deckle), florais com flores em camadas, pétalas, tipografia Cormorant + Montserrat, todos os textos e dados oficiais, link para a gravação de referência, migração dos registros de teste já existentes.
