> Documentação histórica da versão 5.0.1. Consulte o README da raiz para a entrega atual.

# Convite digital de casamento · Tropical Elegante

Portal de casamento que se comporta como a extensão digital de um convite físico de alto padrão: envelope em marfim com forro fúcsia, fita de cetim e selo de cera que se rompe; a carta sai do envelope e se transforma no cartão principal do portal, sem cortes.

> **Versão 5.0 — protótipo demonstrativo.** Confirmações, presentes e painel funcionam com dados salvos **apenas no navegador**. Não há autenticação nem pagamentos reais. Veja [Funcionalidades demonstrativas](#funcionalidades-demonstrativas) e [Limitações](#limitações-atuais).

---

## Sumário

1. [Visão geral](#visão-geral)
2. [Tecnologias](#tecnologias)
3. [Arquitetura](#arquitetura)
4. [Estrutura de diretórios](#estrutura-de-diretórios)
5. [Pré-requisitos, instalação e execução local](#pré-requisitos-instalação-e-execução-local)
6. [Build e publicação](#build-e-publicação)
7. [Configurar os dados do casamento](#configurar-os-dados-do-casamento)
8. [Fotografias](#fotografias)
9. [Música](#música)
10. [Identidade visual](#identidade-visual)
11. [Funcionalidades](#funcionalidades)
12. [Testes](#testes)
13. [Limitações atuais e integrações futuras](#limitações-atuais)

---

## Visão geral

| Área | O que oferece |
|---|---|
| **Abertura** | Envelope 3D com entrada suave, florais balançando, selo pulsante, rompimento do selo, abertura da aba com troca de face e iluminação, carta deslizando para fora e voando até virar o cartão do portal. Atalhos: "Ir direto ao convite" e tecla **Esc**. |
| **Portal** | Monograma, apresentação do casal, contagem regressiva, versículo, história, galeria, cerimônia e recepção com Google Maps, orientações, RSVP, lista de presentes, música e agradecimento. |
| **Painel dos noivos** | `pages/admin.html`: visão geral, convidados (individuais e famílias), confirmações, presentes e disponibilidade, controle financeiro, mensagens, exportação **Excel (.xlsx)** e CSV, backup e configurações. |

## Tecnologias

- **HTML semântico + CSS moderno + JavaScript modular nativo (ES Modules).** Nenhuma dependência em produção.
- **Web Animations API** para a coreografia do envelope (cancelável, sequencial e sincronizada), **CSS Animations/Transitions** para movimentos contínuos, **IntersectionObserver** para revelação e pausa fora da tela e um único **requestAnimationFrame** para o parallax.
- **SVG** próprio para as ilustrações botânicas (monstera, palmeira, hibisco, buganvília, eucalipto), ícones e selo de cera.
- Ferramentas opcionais de desenvolvimento: **esbuild** (build), **Playwright** (testes E2E), **sharp** (otimização de fotos) e **TypeScript** (checagem de tipos via JSDoc).

**Por que não React/TypeScript/Vite?** O site é majoritariamente conteúdo com algumas interações. JavaScript nativo entrega menos código ao celular do convidado (≈25 kB gzip), dispensa build para publicar e simplifica a manutenção. A tipagem vem do JSDoc + `tsc --checkJs`. A decisão completa está em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#decisão-javascript-nativo).

## Arquitetura

```
 config/  ──►  modules/ (telas e interações)  ──►  services/ (dados)  ──►  LocalStore (hoje) │ Supabase (futuro)
   ▲                   │                                 │
   └── dados do        └── components/ + utils/          └── repositórios com API assíncrona
       casamento           (modal, toast, h(), xlsx…)        list/get/insert/update/remove/subscribe
```

- **Fonte única de dados:** tudo que aparece no site vem de `src/config/wedding.config.js`.
- **Camada de dados isolada:** as telas usam repositórios; trocar o `localStorage` por API não altera as telas.
- **Regras de negócio puras** (`*-rules.js`): testadas sem navegador e reaproveitáveis no servidor.
- **Segurança por construção:** todo conteúdo dinâmico é inserido como texto (`textContent`), nunca como HTML.

Detalhes em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Estrutura de diretórios

```text
wedding-invitation/
├── index.html                 Portal do convidado
├── pages/admin.html           Painel dos noivos (noindex)
├── src/
│   ├── main.js                Composição do portal
│   ├── admin-main.js          Composição do painel
│   ├── compat.js              Script clássico: no-js/js, aviso para file://, rede de segurança
│   ├── config/                wedding.config.js (dados) · app.config.js (técnico)
│   ├── components/            modal, confirm, toast, monogram
│   ├── modules/
│   │   ├── envelope/          Abertura cinematográfica (WAAPI + FLIP)
│   │   ├── animations/        Pétalas 3D, revelação, parallax, pausa fora da tela
│   │   ├── content/           Renderização do conteúdo a partir da configuração
│   │   ├── countdown/         Contagem regressiva (+ cálculo puro)
│   │   ├── audio/             Música com fades (Web Audio)
│   │   ├── gallery/           Galeria + lightbox
│   │   ├── navigation/        Menu, link ativo, progresso
│   │   ├── calendar/          "Adicionar à agenda" (.ics)
│   │   ├── rsvp/              Formulário + regras
│   │   ├── gifts/             Lista de presentes + regras
│   │   └── admin/             Painel: app, ui, exportações e visões
│   ├── services/              LocalStore, repositórios, autenticação, pagamentos, migração v4
│   ├── styles/                tokens · reset · typography · layout · components · envelope · animations · responsive · admin
│   ├── utils/                 dom, texto, datas, xlsx, zip, csv, ics, movimento…
│   └── types.d.ts             Tipos globais para o typecheck
├── assets/                    illustrations/ · icons/ · images/ · fonts/ · audio/
├── data/                      gifts.demo.json · guests.demo.json (fictícios)
├── supabase/schema.sql        Esquema PostgreSQL + RLS + RPCs (preparação, validado em PostgreSQL 16)
├── scripts/                   serve.mjs · build.mjs · optimize-images.mjs
├── tests/                     unit/ (node:test) · e2e/ (Playwright)
├── docs/                      ARCHITECTURE · REQUIREMENTS · ROADMAP · ANALYSIS · TEST-REPORT
├── _headers                   Cabeçalhos de segurança/cache (Cloudflare Pages)
├── robots.txt · .env.example · .gitignore · package.json · jsconfig.json · CHANGELOG.md
```

## Pré-requisitos, instalação e execução local

**Para apenas abrir o site:** qualquer servidor estático. Navegadores bloqueiam módulos JavaScript abertos direto do disco (`file://`); nesse caso o site mostra instruções em vez de uma tela vazia.

```bash
# Opção 1 — Node.js 18+ (sem instalar nada)
npm start                      # http://localhost:8080

# Opção 2 — Python 3
python3 -m http.server 8080
```

**Para desenvolver (build, testes, imagens):**

```bash
npm install                    # esbuild, playwright, sharp, typescript (somente desenvolvimento)
npx playwright install chromium
```

Painel: `http://localhost:8080/pages/admin.html` → "Entrar em modo demonstração".

**Simular datas (modo demonstrativo):** `?agora=2027-02-05T00:00:00-03:00` testa o encerramento do RSVP; `?agora=2027-05-01T17:00:00-03:00` mostra o estado do dia do casamento. Desative com `demo.allowClockOverride: false` em `app.config.js`.

## Build e publicação

O site funciona **sem build**. O build é recomendado para produção (menos requisições, arquivos minificados com hash para cache de longo prazo):

```bash
npm run build      # gera dist/
npm run preview    # serve dist/ em http://localhost:4173
```

### Cloudflare Pages

1. Crie um projeto conectado ao repositório.
2. **Build command:** `npm run build` · **Output directory:** `dist`
   (ou, sem build: command vazio e output `/`).
3. O arquivo `_headers` aplica CSP, HSTS, `noindex` no painel e cache imutável para `build/`.

Antes de publicar para os convidados, revise a lista "Antes de publicar" na visão geral do painel e defina `demo.enabled: false` em `app.config.js` quando houver backend real.

## Configurar os dados do casamento

> Ao alterar `meta.title`, atualize também `<title>` e `og:title` em `index.html` — a prévia do link no WhatsApp lê o HTML, não o JavaScript. Um teste avisa se ficarem diferentes.

Edite **apenas** `src/config/wedding.config.js`:

| Campo | Exemplo | Observação |
|---|---|---|
| `couple.partners[]` | `{ name: 'Lucas', fullName: 'Lucas Diniz' }` | **Preenchido.** `name` aparece em destaque (título, carta, retratos); `fullName` na apresentação e no título da página |
| `couple.monogramInitials` | `['L', 'E']` | Derivado dos nomes até o desenho definitivo do monograma; `null` volta ao "&" |
| `couple.intro` | texto | Apresentação do casal |
| `story.milestones` | `{ title, date, text }` | `text: null` mostra placeholder identificado |
| `guidance[].text` | texto | Traje, acompanhantes, crianças |
| `thanks.message` | texto | Mensagem de agradecimento definitiva |
| `rsvp.maxFamilyMembers` | `10` | Limite demonstrativo até a política ser definida |

Os dados oficiais (nomes, cerimônia, recepção, prazo, versículo, música) estão protegidos por um **teste-guarda** (`tests/unit/official-data.test.mjs`): se forem alterados por engano, `npm test` falha.

## Fotografias

```bash
# 1. originais em assets/images/originals/   2. gerar versões otimizadas
npm run images
# 3. colar o trecho impresso em gallery.photos e descrever cada foto em "alt"
```

Gera AVIF, WebP e JPEG (até 1600 px, sem metadados EXIF/GPS). A galeria usa `loading="lazy"`, dimensões explícitas (sem deslocamento de layout) e visualização ampliada com teclado (← →, Esc) e gesto de deslizar. Detalhes em [`assets/images/README.md`](assets/images/README.md).

## Música

O áudio **não acompanha o projeto** (direitos autorais). Coloque um arquivo autorizado em `assets/audio/` e informe `music.src`. A música começa com *fade-in* ao romper o selo e tem controles discretos de reprodução, pausa e volume. Ver [`assets/audio/README.md`](assets/audio/README.md). Para testes, o painel da música permite escolher um arquivo local (reproduzido só no navegador).

## Identidade visual

Os tokens ficam em `src/styles/tokens.css`. Regra de contraste: tons base (`--c-fuchsia`, `--c-gold`, `--c-eucalyptus`) são **decorativos**; para **texto** use as variantes `-ink`, validadas em teste automatizado (WCAG AA ≥ 4,5:1).

| Token | Cor | Uso |
|---|---|---|
| `--c-fuchsia` | `#C21878` | Florais, selo, destaques |
| `--c-fuchsia-deep` | `#A51B60` | Títulos, botões |
| `--c-rose` | `#F3E1E5` | Fundos de seção |
| `--c-ivory` | `#FFFDF7` | Papel, envelope |
| `--c-eucalyptus` | `#658377` | Folhagens |
| `--c-gold` | `#A1855E` | Filetes e ornamentos (texto: `--c-gold-ink`) |
| `--c-royal` | `#2445B8` | Pontual: foco, contribuições, mapas |

As ilustrações são geradas por `scripts/gen_botanicals.py` (determinístico); edite as composições `bouquet` e `sprig` para variar os arranjos.

## Funcionalidades

**Implementadas:** envelope animado e interativo · monograma · apresentação do casal · contagem regressiva (sem deriva, pausa em aba oculta, estados do dia e pós-evento) · versículo · história em linha do tempo · galeria com lightbox · cerimônia e recepção com rota e mapa sob demanda · "Adicionar à agenda" (.ics) · orientações · RSVP individual e familiar com validação, prevenção de duplicidade, edição e encerramento automático no prazo · lista de presentes com pesquisa, filtros, ordenação, quantidades, estados de disponibilidade, reserva física × contribuição simbólica, mensagem e histórico com cancelamento · música com fades · agradecimento · painel completo com exportação Excel/CSV · backup/importação · migração automática dos registros de teste da v4 · modo de movimento reduzido · densidade de pétalas adaptada ao aparelho.

### Funcionalidades demonstrativas

| Funcionalidade | Hoje | Exige para produção |
|---|---|---|
| RSVP, presentes, convidados | `localStorage` do navegador | Supabase (tabelas + RPCs já em `supabase/schema.sql`) |
| Acesso ao painel | Botão "modo demonstração", sem senha | Supabase Auth para os dois noivos (+ MFA) e RLS |
| Contribuições | Registradas como **intenção** (`pending_payment`) | Provedor de pagamento via Edge Function + webhook |
| "Recebido" | Marcação manual dos noivos | Conciliação automática pelo webhook |
| Validação de convidados | Comparação de nomes (heurística) | Método a definir (código por convite, lista prévia etc.) |
| Anti-spam | Campo-armadilha (honeypot) | Cloudflare Turnstile + limite de taxa no servidor |

## Testes

```bash
npm test            # 44 testes unitários (node:test) — regras, utilitários, repositórios, contraste, dados oficiais
npm run test:e2e    # 19 cenários em Chromium real (envelope, RSVP, presentes, música, painel, responsividade, a11y)
npm run test:e2e:dist   # os mesmos cenários contra o build de produção
npm run typecheck   # tsc --checkJs
```

Resultados efetivamente executados e limitações em [`docs/TEST-REPORT.md`](docs/TEST-REPORT.md).

## Limitações atuais

- Dados apenas no navegador: cada aparelho vê só os próprios registros; limpar o navegador apaga os dados.
- Sem autenticação real nem pagamentos.
- Monograma definitivo, fotos, história, presentes definitivos, agradecimento e orientações aguardam o cliente (nomes já configurados).
- A cidade da recepção não foi informada (exibida como "a confirmar"; a busca do mapa assume Esperança – PB).
- Testes automatizados apenas em Chromium (Firefox e Safari não estavam disponíveis no ambiente).

## Integrações futuras

Ver [`docs/ROADMAP.md`](docs/ROADMAP.md): Supabase (PostgreSQL, Auth, RLS, Storage, Edge Functions), Cloudflare Pages + Turnstile, pagamentos (ex.: Pix), envio de lembretes e código individual de convite.
