# Arquitetura

## Objetivos que orientaram as decisões

1. Fluidez da abertura e das animações em celulares intermediários.
2. Pouco código entregue ao convidado e publicação sem etapa obrigatória de build.
3. Dados do casamento centralizados e fáceis de substituir.
4. Camada de dados trocável (protótipo local → backend real) sem reescrever telas.
5. Segurança e privacidade compatíveis com o estágio atual e preparadas para produção.

## Decisão: JavaScript nativo

Avaliamos migrar para **React + TypeScript + Vite** e optamos por **ES Modules nativos**:

| Critério | Nativo (escolhido) | React + Vite |
|---|---|---|
| JS no celular do convidado | ≈25 kB gzip (tudo incluso) | +45 kB só do runtime React, antes do código do site |
| Publicação | Arquivos estáticos; build opcional | Build obrigatório |
| Natureza do site | Conteúdo + poucas interações (adequado) | Brilha em estado complexo e muitas telas |
| Animação | WAAPI/CSS direto no DOM, sem reconciliação | Motion exige o runtime e o ciclo de render |
| Tipos | JSDoc + `tsc --checkJs` (`npm run typecheck`) | TypeScript |

O painel administrativo é a parte com mais estado; ele usa um padrão simples de **visões como funções assíncronas** que retornam DOM, re-renderizadas quando os repositórios emitem mudanças. Se o painel crescer muito (ex.: edição colaborativa em tempo real), ele pode ser migrado isoladamente para um framework sem afetar o portal.

GSAP foi avaliado e descartado: a Web Animations API cobre a sequência (promessas `finished`, cancelamento, `fill`), sem dependência nem licença.

## Camadas

```
src/
├── config/        Dados (wedding.config.js) e parâmetros técnicos (app.config.js) — congelados (deepFreeze)
├── utils/         Funções puras e helpers de DOM (h(), qs, xlsx, zip, csv, ics, text, format, clock, motion)
├── components/    UI reutilizável sem regra de negócio (Modal, confirm, toast, monograma)
├── services/      Acesso a dados: LocalStore → Collection → repositórios; auth; pagamentos; migrações
└── modules/       Funcionalidades (envelope, rsvp, gifts, admin…). Cada uma separa:
                     *-rules.js  → regras puras (testáveis, espelháveis no servidor)
                     *.js        → interface e eventos
```

Dependências apontam sempre para baixo (`modules → services → utils`); `config` é lido pelas pontas (`main.js`, `admin-main.js`) e injetado nos módulos.

## Camada de dados

`Collection` oferece `list/get/insert/update/remove/replaceAll/subscribe` com **API assíncrona** — a mesma forma de um cliente HTTP. Repositórios especializam regras de integridade:

| Repositório | Integridade garantida |
|---|---|
| `RsvpRepository` | Um nome normalizado = uma resposta (`DuplicateRsvpError`) |
| `GuestRepository` | Normalização, nomes únicos, vínculo com respostas (`matchGuestsToRsvps`) |
| `GiftRepository` | Validação de valor, quantidade, ícone e caminho de imagem seguro |
| `SelectionRepository` | Estoque (`assertCanHold`), contribuição sempre como `pending_payment` |

`createServices()` em `services/data-source.js` compõe tudo. Para o backend: implementar repositórios remotos com a mesma interface (chamando as RPCs de `supabase/schema.sql`) e trocar `dataSource: 'remote'`.

O evento nativo `storage` propaga alterações entre abas: o painel aberto em uma aba atualiza quando um convidado confirma em outra (útil na demonstração).

### Migração

`migrateLegacyV4()` importa uma única vez os registros de teste da v4 (`weddingDemo:*`), sem apagar as chaves antigas.

## Abertura do envelope

**Camadas sem `preserve-3d`.** Cada parte (fundo, carta, bolso, aba, fita, selo) é um elemento achatado com `z-index` explícito; a aba gira em 3D pela `perspective` do envelope. Isso evita os problemas de ordenação de profundidade do Safari com planos que se cruzam.

**Troca de face aos 90°.** A aba anima `rotateX(0→90°)` escurecendo (sombra interna), troca para a face do forro e passa para trás da carta exatamente quando está de perfil (invisível), depois completa `90°→180°` iluminando-se.

**Carta → portal (FLIP).** A página já está renderizada sob o envelope. Quando a carta sai, criamos uma cópia fixa na mesma posição, medimos o cartão do portal (`getBoundingClientRect`) e animamos a cópia com `transform` (translate + scale) até ele, enquanto o fundo do envelope se dissolve. No destino, o cartão real assume (mesmo papel, mesma borda) e seu conteúdo surge em sequência. Não há tela vazia nem salto.

**Cancelável.** Toda animação é registrada; "Ir direto ao convite"/Esc incrementa um token de execução, cancela tudo e aplica o estado final. "Rever o envelope" restaura o estado inicial sem resíduos.

**Animações ociosas pausadas, não removidas.** Ao abrir, o balanço do envelope e a respiração do selo recebem `animation-play-state: paused` (removê-las faria a peça saltar).

**Movimento reduzido.** Com `prefers-reduced-motion`, o envelope apenas esmaece e nenhuma pétala é criada.

## Animações e desempenho

- Somente `transform`/`translate`/`rotate`/`scale` e `opacity` são animados.
- **Pétalas:** um elemento por pétala com três animações em propriedades independentes (`translate` = queda, `transform` = balanço, `rotate` = giro 3D). Três planos de profundidade (tamanho, velocidade e opacidade). Distribuição estratificada e determinística. Quantidade por nível do aparelho (`performanceTier`) e redução automática se a taxa de quadros cair (`monitorFrames`). Campos fora da tela são pausados.
- **Revelação:** `IntersectionObserver` dispara uma única vez; ao terminar, os atributos são removidos para não interferir em hover.
- **Parallax:** um único `requestAnimationFrame` por quadro, leituras antes de escritas, apenas camadas visíveis.
- **Sombras:** cartões de papel usam `box-shadow` (não `filter`), para que filhos animados não forcem repintura de filtros — medido: p95 do quadro caiu de 83 ms para 33 ms no ambiente de teste.
- **Contagem regressiva:** `setTimeout` alinhado à virada do segundo (sem deriva), anima só dígitos alterados e só quando visível; para em aba oculta.
- **Layout estável:** `scrollbar-gutter: stable`, fontes de fallback com métricas ajustadas, imagens com dimensões explícitas. CLS medido: 0.

## Segurança

- **XSS:** nenhum `innerHTML` com dados; `h()` cria nós e usa `textContent`. Caminhos de imagem são validados (somente `assets/` ou `https://`). Ícones aceitos por padrão `^i-[a-z-]+$`.
- **Exportações:** CSV neutraliza fórmulas (`=`, `+`, `-`, `@`); XLSX usa *inline strings* escapadas (nunca fórmulas).
- **Entradas:** limpeza de caracteres de controle e marcas bidirecionais, limites de tamanho, honeypot anti-robô.
- **Backups importados** são validados (estrutura, tamanho, quantidade de registros).
- **CSP e cabeçalhos** em `_headers` (e no servidor local): `script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, HSTS, `nosniff`, `Permissions-Policy`.
- **Área administrativa** separada, `noindex` (meta + `X-Robots-Tag` + `robots.txt`), `no-store`.
- **localStorage não é tratado como seguro:** não há senha embutida no frontend (seria uma proteção falsa); o painel exibe claramente que é demonstrativo.

## Backend previsto (Supabase)

`supabase/schema.sql` foi **executado e testado em PostgreSQL 16** (com um stub do esquema `auth`):

- Tabelas `guests`, `rsvps`, `gifts`, `gift_selections`, `admins`, `event_settings`, com restrições de tamanho, domínio e unicidade (`name_key` gerado, sem acentos).
- RPCs `submit_rsvp` (prazo, consentimento, limite de familiares, duplicidade; devolve token de edição), `select_gift` (bloqueio `FOR UPDATE` contra corrida pela última unidade) e `cancel_selection` (exige token).
- RLS: anônimos só leem o catálogo agregado (`gift_catalog`, sem dados pessoais); os noivos (`is_admin()`) gerenciam tudo, mas **não podem marcar "pago"** (reservado ao webhook com `service_role`).

Fluxo de pagamento previsto: frontend → Edge Function `create-contribution` (credenciais só no servidor) → provedor → webhook → Edge Function atualiza o status → frontend apenas lê.
