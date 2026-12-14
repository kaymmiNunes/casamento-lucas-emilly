# Roadmap

## Fase 1 — Conteúdo do cliente (sem código novo)

- [x] Nomes dos noivos (Lucas Diniz e Emilly Fernandes)
- [ ] Desenho definitivo do monograma (hoje: iniciais L & E) e texto de apresentação do casal
- [ ] Fotografias (`npm run images`) e retratos
- [ ] História, orientações (traje, acompanhantes, crianças) e mensagem de agradecimento
- [ ] Lista definitiva de presentes (painel ou `data/gifts.json`)
- [ ] Arquivo de música autorizado
- [ ] Cidade da recepção
- [ ] Hospedar as fontes localmente (`assets/fonts/README.md`)

## Fase 2 — Backend (Supabase, plano gratuito)

1. Criar projeto, executar `supabase/schema.sql`, cadastrar as duas contas dos noivos em `admins` e ativar MFA.
2. Implementar `services/remote/*-repository.js` com a mesma interface dos repositórios locais, chamando `submit_rsvp`, `select_gift`, `cancel_selection` e lendo `gift_catalog`.
3. Guardar `edit_token`/`cancel_token` no aparelho do convidado (substitui o `DeviceHistory` local).
4. Trocar `DemoAuthProvider` por Supabase Auth (link mágico) no painel.
5. `dataSource: 'remote'`, `demo.enabled: false`; ajustar `connect-src` da CSP para o domínio do Supabase.
6. Cloudflare Turnstile no RSVP e nos presentes, validado em Edge Function; limite de taxa por IP.

## Fase 3 — Pagamentos (após a definição pelos noivos)

- Edge Function `create-contribution` → provedor (ex.: Pix com QR dinâmico); credenciais apenas no servidor.
- Webhook → Edge Function com `service_role` atualiza `status = 'paid'` e `payment_reference`.
- Frontend mostra instruções/QR e apenas lê o status.

## Fase 4 — Validação de convidados (método a definir)

Opções avaliadas: código individual por convite (`guests.invite_code`), lista prévia com confirmação por nome + telefone, ou link único com aprovação manual pelos noivos. A estrutura de dados já comporta as três.

## Melhorias futuras

- Lembretes por e-mail/WhatsApp perto do prazo do RSVP.
- Página "Como chegar" com transporte e hospedagem.
- Mural de mensagens público (opt-in) após o casamento.
- Testes E2E em WebKit e Firefox em CI (GitHub Actions + Playwright).
- Lighthouse CI com orçamento de desempenho.
