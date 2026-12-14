> Relatório histórico recebido no projeto 5.0.1. Os resultados abaixo não certificam a versão de entrega 5.1.0; consulte ENTREGA.md para a validação atual.

# Relatório de testes — v5.0.0

Executado em 13/12/2026, em ambiente Linux (2 núcleos, sem GPU), Node.js 22, Chromium (Playwright 1.63) e PostgreSQL 16.
Todos os resultados abaixo foram **efetivamente executados**. O que não pôde ser testado está listado ao final.

## Resumo

| Suíte | Comando | Resultado |
|---|---|---|
| Checagem de tipos | `npm run typecheck` | 0 erros |
| Unitários | `npm test` | **44/44** aprovados |
| E2E (código-fonte) | `npm run test:e2e` | **19/19** aprovados (2 execuções seguidas) |
| E2E (build de produção) | `npm run test:e2e:dist` | **19/19** aprovados |
| Esquema do backend | `psql -f supabase/schema.sql` + roteiro de testes | carregou sem erros; comportamento verificado |

## Testes unitários (44)

- **Dados oficiais (teste-guarda):** nomes dos noivos, coerência do `<title>`/`og:title` com a configuração, cerimônia, recepção, prazo, 100 convidados, versículo, música; nenhum dado do casal inventado; configuração imutável.
- **Regras do RSVP:** normalização de nomes, familiares (limite, duplicados, titular repetido), ausência, consentimento, contato, honeypot, prazo exatamente à 00h00 de 05/02/2027 (Brasília).
- **Regras de presentes:** disponibilidade (disponível, última unidade, esgotado, oculto), estoque, busca sem acentos, filtros e ordenação.
- **Contagem regressiva:** decomposição e frases acessíveis, estados "hoje" e "depois".
- **Utilitários:** limpeza de texto (incluindo marcas bidi), dinheiro pt-BR, CRC32 de referência, estrutura ZIP, XLSX escapado, CSV contra injeção de fórmulas, ICS (UTC, escapes, linhas ≤ 75), aleatório determinístico.
- **Serviços:** LocalStore (namespace, JSON corrompido, memória), duplicidade de RSVP e atualização, convidados e vínculo, reserva × contribuição com estoque, validação de cadastro (imagem `javascript:` rejeitada), migração v4 idempotente, validação de backup.
- **Contraste WCAG:** 14 combinações de texto ≥ 4,5:1 (o teste detectou o placeholder em 4,35:1, corrigido).

## Testes E2E (19 cenários, Chromium)

| Cenário | Verifica |
|---|---|
| Abertura cinematográfica completa | portal inerte durante o envelope, nome acessível do selo, sequência completa, foco no título, folha de transição removida, conteúdo visível |
| Rever, Esc e reabrir | reabertura sem resíduos (aba fechada), Esc pula, nova abertura completa |
| Movimento reduzido | sem classe `motion`, sem pétalas, abertura < 1,5 s |
| Contagem e pós-evento | valores corretos com data simulada; mensagem do dia |
| RSVP familiar e edição | erros com `aria-invalid`, confirmação com 2 pessoas, persistência após recarregar, edição |
| Duplicidade de outro aparelho | aviso exibido, sem permitir sobrescrever, sem registro duplicado |
| Encerramento do prazo | aberto em 04/02 23h59; encerrado após 00h00 de 05/02 |
| Presentes | busca sem acentos, filtro simbólico, reserva → "Já reservado" e botão desabilitado, contribuição com aviso de não cobrança, histórico, cancelamento libera o item |
| Música sem arquivo | painel, play desabilitado, status, Esc fecha |
| Música com arquivo | toca no toque do selo, pausa, retoma, volume |
| Painel | acesso, 7 rotas, cadastro familiar, exportação XLSX e CSV, sair |
| Galeria com fotos | `loading="lazy"`, dimensões explícitas, lightbox, setas, volta ao início, Esc |
| Responsivo 320×640, 390×844, 768×1024, 1024×768, 1440×900, 844×390 | envelope inteiro na tela, selo ≥ 44 px, **sem rolagem horizontal** |
| Acessibilidade básica | IDs únicos, um `h1`, nomes em botões/links, rótulos em campos, `alt`, `noopener`, âncoras válidas, `role=img` rotulado, foco visível por teclado |

Os arquivos exportados no teste foram abertos com **openpyxl**: 3 abas ("Convidados", "Confirmações", "Pessoas confirmadas"), cabeçalho, formatação monetária, filtro e linha congelada; CSV com BOM UTF-8 e separador `;`.

Em todos os cenários, qualquer erro de console, exceção ou resposta HTTP ≥ 400 reprova o teste (exceto as fontes do Google, bloqueadas pela rede do ambiente).

## Defeitos encontrados pelos testes e corrigidos

1. Cartões de presente se sobrepunham no desktop (`min-height: 100%` da arte do layout móvel).
2. Rolagem horizontal de 60 px no celular (florais de canto) — `overflow-x: clip` nas seções.
3. Clique "errando" a opção após sair do campo de nome: a mensagem de erro deslocava o layout entre o toque e o clique. Validação passou a aguardar a liberação do ponteiro.
4. Link com âncora (ex.: `#rsvp`) rolava suavemente enquanto o convidado já tocava no formulário — rolagem passou a ser instantânea.
5. Contagem com 3 dígitos quebrava em duas linhas no desktop.
6. Placeholder dos campos abaixo do contraste AA.
7. SQL: coluna `status` ambígua na função `select_gift`.

### Observação sobre fontes (v5.0.1)

Um cenário do RSVP falhava de forma intermitente: quando a requisição ao Google Fonts (bloqueada neste ambiente) falhava, o texto era remedido num instante aleatório e o layout se deslocava sob o clique. A suíte agora bloqueia as fontes externas de forma determinística (19/19 em três execuções seguidas + build). Em produção, o mesmo efeito pode ocorrer em redes lentas quando a fonte chega tarde; **hospedar as fontes localmente** (`assets/fonts/README.md`) reduz esse risco.

## Desempenho (indicativo)

Medido com `requestAnimationFrame` durante a abertura do envelope (≈5 s), neste ambiente **sem GPU** (pior caso):

| Situação | Antes da otimização | Depois |
|---|---|---|
| Taxa média | 36 fps | **50 fps** |
| Mediana do quadro | 16,7 ms | 16,7 ms |
| p95 do quadro | 83 ms | **33 ms** |
| Quadros > 50 ms | 26 | 5–7 (pontuais) |
| CLS | 0 | **0** |

Otimização aplicada: `box-shadow` no lugar de `filter: drop-shadow` no cartão, sem `blur` nas pétalas e sem `backdrop-filter` em aparelhos modestos. Os picos restantes coincidem com a criação da folha que voa (a carta está parada nesse instante) e com o primeiro desenho dos florais do portal. Em aparelhos com GPU, a expectativa é de resultados melhores. Com CPU 4× mais lenta (simulando um celular intermediário), os números foram equivalentes (49 fps, p95 33 ms).

Tamanho entregue (gzip, após `npm run build`): HTML 5,7 kB · CSS 14 kB · JS 25,4 kB · ilustrações 5,1 kB · ícones 2,1 kB — ≈ 53 kB, sem contar as fontes.

## Backend (PostgreSQL 16, com stub do esquema `auth` do Supabase)

- `submit_rsvp`: cria resposta; recusa nome duplicado (mesmo com acentos/espaços diferentes), falta de consentimento e envio após o prazo; deduplica familiares e calcula `party_size`.
- `select_gift`: reserva a única unidade e recusa a segunda (`gift_unavailable`); contribuição de 3 cotas = R$ 600,00, status `pending_payment`; token errado não cancela.
- `gift_catalog` mostra apenas agregados (`held`).
- RLS: anônimo **não** lê `rsvps` (permissão negada) mas lê o catálogo; noivo autenticado lê tudo, **não consegue marcar "pago"** (violação de RLS) e consegue marcar "recebido"; outro usuário autenticado não vê nada.

## O que não pôde ser testado

- **Firefox e Safari/iOS:** não disponíveis no ambiente (apenas Chromium). Recursos usados têm suporte nos navegadores atuais, mas recomenda-se teste manual em iPhone e Android reais — especialmente a perspectiva 3D da aba e o áudio no iOS.
- **Lighthouse/Core Web Vitals oficiais:** Lighthouse não estava instalado; nenhum escore é informado. As medições acima são próprias e indicativas.
- **Fontes web:** o acesso ao Google Fonts foi bloqueado pela rede do ambiente; capturas e medições usaram as fontes de fallback.
- **Leitores de tela reais** (NVDA, VoiceOver, TalkBack): verificados apenas atributos e estrutura de forma automatizada.
- **Supabase real:** o esquema foi validado em PostgreSQL puro com stub de `auth`; a integração do frontend com o Supabase ainda não existe.
