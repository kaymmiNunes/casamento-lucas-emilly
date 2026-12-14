# Requisitos e rastreabilidade

Legenda: ✅ implementado · 🧪 demonstrativo (exige backend) · ⏳ aguardando cliente

## Requisitos funcionais

| # | Requisito | Status | Onde |
|---|---|---|---|
| 1 | Envelope animado e interativo | ✅ | `modules/envelope/envelope.js`, `styles/envelope.css` |
| 2 | Monograma dos noivos | ✅ iniciais L & E · ⏳ desenho definitivo | `components/monogram.js`, `couple.monogramInitials` |
| 3 | Apresentação do casal | ✅ nomes (Lucas Diniz e Emilly Fernandes) · ⏳ fotos e texto | `content.js#renderCouple` |
| 4 | Contagem regressiva | ✅ | `modules/countdown/` |
| 5 | Versículo bíblico (Isaías 41:20) | ✅ | `wedding.verse` |
| 6 | História dos noivos | ✅ estrutura · ⏳ texto | `content.js#renderStory` |
| 7 | Galeria de fotografias | ✅ (lazy, AVIF/WebP, lightbox) · ⏳ fotos | `modules/gallery/` |
| 8 | Cerimônia religiosa | ✅ | `wedding.ceremony` |
| 9 | Recepção | ✅ · ⏳ cidade | `wedding.reception` |
| 10 | Google Maps | ✅ rota + mapa sob demanda | `content.js#renderEvents` |
| 11 | Orientações aos convidados | ✅ estrutura · ⏳ textos | `wedding.guidance` |
| 12 | RSVP individual/familiar | ✅ · 🧪 persistência | `modules/rsvp/` |
| 13 | Lista de presentes interativa | ✅ · 🧪 persistência/pagamento | `modules/gifts/` |
| 14 | Controle de música | ✅ · ⏳ arquivo autorizado | `modules/audio/` |
| 15 | Mensagem de agradecimento | ✅ · ⏳ texto definitivo | `wedding.thanks` |
| 16 | Painel administrativo | ✅ · 🧪 autenticação | `pages/admin.html`, `modules/admin/` |

## Dados oficiais (protegidos por `tests/unit/official-data.test.mjs`)

Noivos: Lucas Diniz e Emilly Fernandes · Cerimônia 01/05/2027 às 16h30, Capela Nossa Senhora das Graças, Rua Barão do Rio Branco, Esperança – PB · Recepção no Privê, Rua Juscelino Kubitschek, 143, após a cerimônia · RSVP até 04/02/2027, encerrando ao fim do dia (Brasília) · 100 convidados · link único · confirmação individual ou familiar · sem identificação personalizada na abertura · versículo Isaías 41:20 · música *Can't Help Falling in Love* — Elvis Presley.

## Lista de presentes

| Requisito | Status |
|---|---|
| Presentes físicos e simbólicos | ✅ tipos `physical` (reserva) e `symbolic` (contribuição) |
| Imagens próprias | ✅ campo `image` (assets/ ou https) com fallback de ícone |
| Nome, descrição, valores, quantidade | ✅ |
| Filtros e pesquisa | ✅ tipo, somente disponíveis, ordenação, busca sem acentos |
| Reserva | ✅ com controle de estoque |
| Mensagem aos noivos | ✅ |
| Estados de disponibilidade | ✅ disponível, última unidade, X de Y, esgotado/reservado, indisponível |
| Histórico de seleções | ✅ "Minhas escolhas neste aparelho" (com cancelamento) e painel financeiro |
| Diferenciar reserva × contribuição | ✅ cores, selos, textos, botões e status distintos |
| Sem simular transações | ✅ contribuição sempre "intenção registrada"; nunca "pago" no frontend |

## Painel administrativo

| Requisito | Status |
|---|---|
| Dashboard | ✅ |
| Gerenciamento de convidados, cadastro individual e familiar | ✅ |
| Acompanhamento das confirmações, ausências e pendências | ✅ (vínculo automático ou manual) |
| Gerenciamento da lista e disponibilidade | ✅ (CRUD, visível/oculto, restaurar exemplos) |
| Controle financeiro | ✅ reservas, intenções, conferência manual, cancelamento |
| Mensagens recebidas | ✅ |
| Exportação em Excel | ✅ `.xlsx` real (3 abas) + CSV |
| Configurações da conta | ✅ sessão, backup/importação, limpeza · 🧪 credenciais |
| Noivos não editam identidade/textos/fotos | ✅ conteúdo só em `wedding.config.js` |

## Não funcionais

| Requisito | Como foi atendido |
|---|---|
| Mobile-first, sem rolagem horizontal | Testado em 320, 390, 768, 1024, 1440 px e paisagem 844×390 |
| Áreas seguras | `env(safe-area-inset-*)` no envelope, navegação, música e rodapé |
| `prefers-reduced-motion` | Experiência alternativa (sem pétalas, esmaecimento) |
| WCAG 2.2 AA (objetivo) | Contraste testado, foco visível, rótulos, teclado, `aria-live`, foco em modais |
| LGPD | Consentimento explícito, minimização, contato opcional, orientações de retenção, mapa só sob demanda |
| Sem serviços pagos | Nenhum; Supabase/Cloudflare têm planos gratuitos suficientes para 100 convidados |
