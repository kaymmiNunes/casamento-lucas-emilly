# Ativação do portal e do painel

## 1. Criar banco e aplicar o esquema

1. Crie um projeto Supabase novo, de preferência em uma região próxima aos convidados. Não use um banco com tabelas já existentes sem migração.
2. No SQL Editor do projeto, execute o conteúdo integral de `supabase/schema.sql` uma única vez. O script é para instalação inicial, não para atualizar um banco existente. A instalação pressupõe extensões pgcrypto e unaccent no schema `extensions` (padrão adotado pelo script).
3. Em Authentication, desative cadastro público de usuários. Crie duas contas de e-mail e senha em Authentication > Users: uma para Lucas e outra para Emilly. Use senhas únicas fortes e faça confirmação de e-mail. Não inclua senhas no GitHub nem no código.
4. Copie os UUIDs das contas e execute, substituindo os dois UUIDs de exemplo:

```sql
insert into public.admins (user_id, display_name) values
('UUID-REAL-DO-LUCAS', 'Lucas'),
('UUID-REAL-DA-EMILLY', 'Emilly');
```

Somente contas que constam na tabela `admins` são autorizadas a consultar e gerenciar os dados. A interface de login não concede privilégios; as políticas RLS aplicam a autorização no banco. Para redefinir senha, use os recursos administrativos de Authentication do Supabase.

## 2. Conectar ao site

Edite `src/config/backend.config.js` com a URL HTTPS do projeto no formato `https://<ref>.supabase.co` e a chave pública publishable (ou anon legada). Não use service_role, sb_secret, senha ou JWT administrativo. Não é necessário .env. Os cabeçalhos CSP aceitam HTTPS para subdomínios Supabase. A configuração vazia mantém o portal em modo informativo, sem falsos registros.

```js
export const backendConfig = {
  url: 'https://SEU-PROJETO.supabase.co',
  anonKey: 'CHAVE-PUBLICA-DO-PROJETO',
};
```

Execute `npm start`, acesse o painel em `/pages/admin.html`, entre com as contas autorizadas e cadastre convidados e presentes. O catálogo real começa vazio. O painel atualiza após alterações próprias, ao navegar e periodicamente quando visível. O portal consulta o catálogo ao carregar e após seleções próprias.

## 3. Decisões provisórias de negócio e segurança

- O link é único. Nesta implementação qualquer visitante pode registrar RSVP individual/familiar, com deduplicação por nome normalizado, consentimento e prazo verificado no servidor. Os noivos conferem as respostas com a lista de convidados. O cadastro de convidados não funciona como autorização de entrada; não há validação por código individual. Confirme essa política antes de abrir ao público. Se exigirem acesso restrito, implemente a validação de convites antes da divulgação.
- Limite técnico de até 10 familiares adicionais por resposta, provisório; não é autorização de acompanhantes. Alterações à própria resposta são permitidas até 04/02/2027 às 23h59 no horário de Brasília, usando token aleatório armazenado no aparelho do convidado. Em outro aparelho, contate os noivos. O servidor não expõe respostas alheias. Não utilize o mesmo aparelho para registrar respostas de pessoas diferentes sem limpar o histórico local.
- Presentes físicos são reservas; simbólicos são intenções de contribuir. Nenhuma cobrança é feita pelo portal. Os noivos conciliam manualmente após conferir o extrato. A forma de pagamento real permanece pendente de aprovação. Estoque é validado no servidor com bloqueio de linha; seleções canceladas liberam disponibilidade. Presentes com histórico não podem ser excluídos (oculte-os).
- O endpoint público não tem CAPTCHA/Turnstile nem limitação de taxa por visitante. Antes de divulgar o link amplamente, habilite proteção antiabuso por uma função intermediária e revogue o acesso direto às RPCs de escrita, ou implemente validação de convites. Não confunda o honeypot do frontend com controle servidor. Esta é uma pendência de segurança de lançamento.
- Não exponha o painel em link público. Isso não substitui a autorização do banco. Use HTTPS e guarde arquivos XLSX/JSON em local restrito. Exporte backup pelo painel; restauração em produção é administrativa pelo banco, não pelo navegador. Defina retenção e descarte dos dados pessoais após o evento; preserve apenas a parte pública como recordação.

## 4. Homologação obrigatória em um projeto real

- Entre com Lucas e Emilly em dois navegadores diferentes. Confirme que uma terceira conta é recusada e que requisições anônimas para tabelas privadas não retornam dados.
- Cadastre uma família e um convidado. Envie RSVP em outro navegador; confira o painel e a exportação Excel. Teste duplicidade, alteração da própria resposta e prazo fechado no servidor. Teste token inválido e acesso a registros de terceiros.
- Cadastre um presente físico com estoque 1. Reserve simultaneamente em dois navegadores: apenas uma reserva deve ser aceita. Cancele a reserva; teste disponibilidade, mensagens e contribuição simbólica. Confira o financeiro sem marcar valor como recebido até verificar extrato.
- Confira logout, sessão expirada, falha de rede e restauração após reconexão. Verifique o painel no celular.
- Apague os dados de teste antes da divulgação, mantendo os administradores e os presentes reais.
- Confirme a localização da recepção, insira fotos e áudio autorizado se disponíveis, e teste em Android/iOS. Os dados do casal e datas estão centralizados em wedding.config.js. Se mudar prazo ou limite familiar, mantenha event_settings no banco sincronizada com a configuração pública.

## 5. Publicação estática

Com o backend configurado, execute `npm run package:static`. Publique o conteúdo da pasta `publicacao/` no Cloudflare Pages. O painel estará em `https://SEU-SITE.pages.dev/pages/admin.html`. Se preferir build minificado, instale as dependências e execute `npm run build` (saída dist/).

Verifique limites, inatividade e backups do plano contratado no Supabase antes de divulgar. O pacote não cria projeto externo, contas nem domínio e não garante disponibilidade permanente de serviços gratuitos. O site informativo pode permanecer no ar após o casamento; encerre/colete os dados de RSVP no prazo e desative operações de presentes quando apropriado.
