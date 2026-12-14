# Ativação Google — versão 8.5

## 1. Criar a planilha e o Apps Script
1. Acesse https://script.google.com/ com a conta responsável pelo casamento. Crie um projeto novo, cole todo o arquivo `google-apps-script/Code.gs` no editor e salve.
2. Selecione `configurarCasamento` e execute. Autorize as permissões do Sheets. A função cria/reutiliza uma planilha privada com Visão geral, Confirmações, Intenções e Mensagens. O registro de execução mostra o endereço da planilha e o segredo `SYNC_SECRET`. Guarde o segredo em local privado. Não envie por chat, nem cole no HTML ou Git.
3. Em Implantar > Nova implantação > Aplicativo da Web, selecione executar como **Eu** e acesso **Qualquer pessoa** (inclusive sem login), se permitido pela conta. Copie a URL terminada em `/exec`, não `/dev`. O endpoint exige o segredo do servidor em todas as operações, inclusive leitura do mural. O Apps Script não publica a planilha.
4. Copie a URL de edição da planilha para `spreadsheetUrl` em `data/google-forms.json` (preserve o catálogo). Compartilhe a planilha somente com as contas Google autorizadas de Lucas e Emilly; não use “qualquer pessoa com o link”. O link em si não concede permissão. A coluna Situação de Mensagens permite aprovar ou ocultar recados; somente nomes e textos aprovados são exibidos no mural público. A aba Intenções permite acompanhar o contato e marcar como concluída ou cancelada. Não existem pagamentos.

## 2. Hospedar
1. Envie o conteúdo da pasta `convite-lucas-e-emilly` a um repositório Git. Não inclua credenciais. O MP3 está ignorado pelo Git por padrão: somente se houver autorização de uso, inclua-o com `git add -f assets/audio/cant-help-falling-in-love.mp3`. No Cloudflare Pages, conecte o repositório; use framework None, comando de build `npm run package:static`, diretório de saída `publicacao`, raiz do projeto onde está `package.json` e `functions/`.
2. Settings > Variables and Secrets: defina `GOOGLE_SCRIPT_URL` como a URL /exec e `GOOGLE_SYNC_SECRET` como o segredo exibido na execução (tipo Secret). Configure o ambiente de produção e reimplante. O segredo não é enviado ao navegador. Não publique só o HTML ou a pasta estática via upload de ZIP, pois a API depende da Pages Function `/api/casamento`.
3. Abra o portal publicado e confira se os botões de envio estão disponíveis. O painel fica em `/pages/admin.html` e abre a planilha privada com autenticação Google.

## 3. Homologar antes de distribuir
- Envie confirmação individual e familiar, incluindo ausência; confira totais na planilha. O servidor encerra a confirmação em 05/02/2027 00h (Brasília), bloqueia duplicação pelo nome do titular e limita acompanhantes a dez. Confirme as regras com os noivos; homônimos e mudanças de resposta requerem conferência manual. Não há validação de lista de convidados.
- Envie intenção com vários presentes; confira nomes e quantidades. Não há reserva de estoque, preços ou cobrança. O servidor usa códigos do catálogo e uma chave de idempotência para repetição do mesmo pedido.
- Envie recado; confirme que não aparece até selecionar Aprovada na coluna Situação. Confirme que e-mail/telefone não saem na resposta pública. Teste conta sem autorização para a planilha.
- Teste falhas de rede, uso em celular e, na Cloudflare, configure limitação de requisições e proteção contra abuso (ex.: Turnstile com validação no servidor se necessário). A validação do servidor e o bloqueio de duplicidade não substituem proteção anti-spam. Antes de publicar, verifique as cotas do Apps Script e a autorização de uso da música e imagens.
- Apague os registros de teste. Mantenha os dados privados e combine prazo de retenção com os noivos.

## Limitações
O código foi verificado em ambiente local e simulado. Não foi feita implantação na conta Google ou Cloudflare; a operação real depende das configurações acima e da homologação. O HTML executável é uma demonstração, não uma versão conectada ao Google. As versões anteriores de documentação relativas a Supabase, gateway ou Google Forms são históricas.

Documentação oficial: https://developers.google.com/apps-script/guides/web?hl=pt-br e https://developers.cloudflare.com/pages/functions/bindings/.
