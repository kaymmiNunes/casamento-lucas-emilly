## 8.5.0 — Google e intenções de presente

- Gateway removido; carrinho sem cobrança ou reserva.
- Formulários nativos conectáveis ao Google Sheets por Apps Script e proxy Cloudflare.
- Créditos de Kaymmi Nunes no rodapé e nomenclatura Confirmação.
- Prévia local preservada.

# 8.4.0 — Refinamento floral

- Removidos os arcos da capa e da seção Os noivos; monograma livre e divisor discreto abaixo do título.
- Mantidos os recursos originais, áudio e funcionalidades.

# Versão 8.2.0

- Gravação completa em MP3, sem cortes, com repetição nativa.
- Volume inicial de 30%, com nova chave de preferência para não herdar o volume anterior.
- Mantém o acionamento pelo selo e controles de áudio.

# Versão 7.7.0

- Substitui a trilha pelo trecho de 00:02 a 00:07 (5 segundos), em loop.
- Mantém o início ao tocar no selo e os controles de áudio.

# Versão 7.6.0

- Repetição exclusiva dos primeiros sete segundos da faixa, em WAV com microfades.
- Áudio incorporado no HTML e na pasta modular.
- Mantém o acionamento no toque do selo.

# Versão 7.5.0

- Incorpora o MP3 fornecido pelo usuário e otimizado para a web.
- HTML executável com trilha sonora independente de arquivos externos.
- Sincroniza o conteúdo da história na edição HTML com a configuração modular.

# 7.2.0 — Refinamento do convite

- Atalho de abertura removido; selo rosa claro.
- Catálogo com 6 itens iniciais, expansão progressiva e fotografias temáticas Pexels.
- Fotografias externas, com fallback de ícone e carregamento preguiçoso.

# 7.1.0 — Identidade E & L

- Monograma fornecido pelo cliente, aplicado ao selo, carta, portal e painel.
- Paleta de fúcsia fechado, rosa antigo e marfim; ornamentos florais de traço fino.
- Funcionalidades e integrações preservadas.

# 7.0.0 — Google Forms

- RSVP individual e familiar com links pré-preenchidos.
- Catálogo com 30 sugestões, pesquisa, filtros e links individuais.
- Gerador Apps Script de formulários e planilha privada; área dos noivos com acesso à planilha.
- Preservação do painel Supabase como fluxo separado.
- 54 testes unitários aprovados e verificação de tipos. Ativação Google pendente.

# Changelog

## 5.1.0 — Versão de entrega visual

- Interface pública sem rótulos de demonstração, dados fictícios e molduras vazias.
- Conteúdo genérico quando faltam informações; galeria oculta até receber fotografias.
- Catálogo vazio, sem importação automática de registros antigos.
- Modo local opcional, restrito ao navegador local; RSVP e painel indisponíveis publicamente até integração segura.
- Música sem controle inativo, com link de referência enquanto não houver arquivo autorizado.
- Documentação atualizada e testes de entrega adicionados.

# Changelog

## [5.0.1] — 2026-12-13

### Adicionado
- Nomes dos noivos: **Lucas Diniz e Emilly Fernandes** (configuração central).
- Título do cartão principal com os nomes ("Lucas & Emilly"), carta do envelope, retratos com nome e nome completo, assinatura do agradecimento, título da página, prévia de link (`og:title`/descrição) e evento da agenda.
- Monograma com as iniciais L & E (selo de cera, navegação, cartões), enquanto o desenho definitivo não é fornecido; escala reduzida para três glifos.
- Teste-guarda para os nomes e para manter `<title>`/`og:title` coerentes com a configuração.

## [5.0.0] — 2026-12-13

Reescrita completa a partir da v4, preservando identidade visual, dados oficiais e funcionalidades.

### Arquitetura
- Projeto separado em HTML, CSS modular (8 folhas + painel), módulos JS nativos, ilustrações, ícones, dados e configuração.
- Fonte única de dados do casamento (`wedding.config.js`) e configuração técnica (`app.config.js`), imutáveis em runtime.
- Camada de dados com repositórios assíncronos (prontos para troca por backend) e regras de negócio puras.
- Painel administrativo movido para `pages/admin.html` (área separada, `noindex`).
- Build opcional com esbuild (JS/CSS empacotados, minificados e com hash).
- Esquema Supabase (tabelas, RLS, RPCs) validado em PostgreSQL 16.

### Abertura e animações
- Novo envelope em camadas: forro fúcsia com folhagens douradas, fita de cetim com brilho, selo de cera irregular que se parte em duas metades.
- Aba com giro 3D real, troca de face a 90° e iluminação dinâmica; carta desliza para fora e se transforma no cartão principal (FLIP), sem tela vazia.
- Sequência cancelável ("Ir direto ao convite", Esc) e "Rever o envelope" sem resíduos.
- Pétalas com 3 planos de profundidade, giro 3D, balanço orgânico, densidade por aparelho e redução automática se a taxa de quadros cair.
- Revelação ao rolar por elemento, títulos palavra a palavra, parallax sutil, folhagens que balançam (pausadas fora da tela), bordas de papel entre seções, contagem com troca animada de dígitos, modais com entrada e saída.

### Novas funcionalidades
- Apresentação do casal, linha do tempo da história, galeria com lightbox (teclado e gesto), mapa sob demanda, "Adicionar à agenda" (.ics).
- RSVP: opções em cartão, lista dinâmica de familiares, contato opcional, consentimento (LGPD), prevenção de duplicidade, edição da resposta, encerramento automático no prazo.
- Presentes: catálogo com descrição, categoria, quantidade e imagem; pesquisa, filtros, ordenação; reserva física × contribuição simbólica; histórico e cancelamento.
- Música: reprodução após o toque no selo, fades (Web Audio), volume, pausa em aba oculta.
- Painel: visão geral, convidados, confirmações, presentes, financeiro, mensagens, configurações, exportação Excel (.xlsx real) e CSV, backup/importação.
- Migração automática dos registros de teste da v4.

### Qualidade
- Contraste AA validado por teste; cores de texto separadas das decorativas.
- Segurança: sem `innerHTML` com dados, CSP, cabeçalhos, proteção contra injeção de fórmulas, validação de backups.
- 42 testes unitários e 19 cenários E2E (Chromium) aprovados; `tsc --checkJs` sem erros.

### Corrigido
- Sobreposição de regras CSS entre versões; `z-index` em keyframes; saltos ao remover animações; rolagem horizontal no celular; dourado ilegível em textos pequenos; contagem com deriva.
- Deslocamento de layout entre toque e clique na validação do RSVP; rolagem suave em links com âncora interferindo no toque; contagem de 3 dígitos quebrando linha.

## 6.0.0

Integração REST/Auth com Supabase, repositórios compartilhados, login de administradores autorizados, RPCs com recibos e tokens privados, controle de estoque no banco, exportações administrativas e documentação de ativação. Sem dados fictícios, chaves, pagamentos reais ou contas externas pré-criadas.

## 7.4.0
- Trilha configurada para iniciar no toque do selo, com solicitação de reprodução antes de aguardar a retomada do contexto de áudio.
- Pré-carregamento e fade-in de 650 ms. MP3 autorizado ainda pendente.

## 8.3.0
- Coleção floral enviada pelo cliente aplicada no convite e nas pétalas animadas.
- Gerador HTML atualizado para incorporar a gravação completa e as ilustrações.
