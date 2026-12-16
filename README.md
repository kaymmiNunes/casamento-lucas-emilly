# Emilly & Lucas | Convite digital

Convite digital de casamento com identidade visual personalizada, abertura animada do envelope, trilha sonora, confirmação de presença, lista de presentes e mural de mensagens.

Desenvolvido por **Kaymmi Nunes**.

## Funcionalidades

- Abertura detalhada em 2D nos celulares, com transições suaves e proteção contra travamentos; coreografia 3D nos computadores compatíveis.
- Convite responsivo com menu compacto em dispositivos móveis, monograma, elementos florais e animação contínua de pétalas, com rotação 2D e balanço discreto em dispositivos móveis.
- Indicador de rolagem com setas suaves e instruções específicas para toque e mouse, sem atalhos na capa.
- Contagem regressiva, informações sobre cerimônia e recepção, com cartões padronizados e links para o Google Maps.
- Carrinho de contribuições simbólicas com valores em reais, sem cobranças ou reserva automática, exibido antes da confirmação de presença.
- Confirmação individual ou familiar, com registro de acompanhantes adultos. Os campos de crianças permanecem na planilha e na administração para preservar registros anteriores e a compatibilidade da integração.
- Mural de mensagens com moderação e gestão privada pelos noivos. Painel administrativo responsivo com login Google, indicadores, cadastro de convidados, confirmações, intenções, moderação e exportação Excel.

## Prévia de compartilhamento

A imagem `assets/images/og-preview.jpg` (1200 × 630 px) é referenciada pelas meta tags Open Graph e Twitter Card de `index.html`, com URLs absolutas do domínio de produção. Se o domínio mudar, atualize `og:url`, `og:image`, `og:image:secure_url` e `twitter:image`. A imagem é incluída automaticamente em `publicacao/` pelo comando `npm run package:static`. Plataformas de compartilhamento podem manter a prévia anterior em cache.

## Tecnologias

HTML5, CSS3, JavaScript (ES Modules), Google Apps Script, Google Sheets e Cloudflare Pages Functions. Node.js 18+ para desenvolvimento e testes.

## Estrutura

```text
├── assets/              # Identidade visual, ícones, áudio e imagens
├── data/                # Catálogo e configuração pública
├── functions/api/       # Proxy de integração com Google
├── google-apps-script/  # Processamento e persistência de registros
├── pages/              # Área dos noivos
├── scripts/            # Desenvolvimento e empacotamento
├── src/                # Componentes, módulos, estilos e configuração
├── tests/              # Testes automatizados
└── index.html          # Portal público
```

## Executar localmente

```bash
npm install
npm start
```

Acesse `http://localhost:8080`. O servidor estático não executa a API de produção. Para avaliar as interações com armazenamento isolado no navegador, use `npm run preview:local` (porta 8081). `npm run standalone` gera arquivos HTML independentes para avaliação; esses arquivos não devem ser publicados como versão de produção.

```bash
npm test
npm run typecheck
npm run package:static
```

## Integração e implantação

1. Crie um projeto em [Google Apps Script](https://script.google.com/), cole `google-apps-script/Code.gs` e execute `configurarCasamento`. Autorize o acesso ao Google Sheets. A rotina cria/reutiliza uma planilha privada e gera um segredo de sincronização. Guarde-o fora do repositório.
2. Implante o script como aplicativo da Web, executando como proprietário e permitindo acesso a qualquer pessoa (quando autorizado pela política da conta). Copie o endereço terminado em `/exec`. O script exige o segredo do servidor em todas as operações; a planilha continua privada.
3. Preencha `spreadsheetUrl` em `data/google-forms.json` com o link de edição da planilha. Compartilhe-a apenas com as contas Google autorizadas dos noivos. O painel em `/pages/admin.html` usa login Google e mantém o link da planilha privada como alternativa.
4. Conecte o repositório ao Cloudflare Pages. Framework: **None**. Comando de build: `npm run package:static`. Diretório de saída: `publicacao`. Mantenha `functions/` na raiz do projeto.
5. Nas variáveis do ambiente de produção, configure `GOOGLE_SCRIPT_URL` com a URL `/exec` e `GOOGLE_SYNC_SECRET` como **Secret**. Reimplante o projeto. Não publique apenas os arquivos estáticos, pois `/api/casamento` precisa da Pages Function.

### Ativação do painel administrativo (v8.18)

Para uma instalação já funcional, **não crie outra planilha e não troque o segredo existente**.

1. No projeto Apps Script existente, substitua o conteúdo de `Code.gs` pela versão deste repositório. Salve e execute `atualizarPainel` uma vez. A função acrescenta a aba Convidados à planilha existente, sem apagar registros. Se for uma instalação nova, execute `configurarCasamento` antes.
2. Em **Implantar > Gerenciar implantações**, edite a implantação atual, selecione **Nova versão** e implante mantendo a URL `/exec`. Confira a URL e o segredo já cadastrados no Cloudflare.
3. No [Google Cloud Console](https://console.cloud.google.com/), escolha/crie um projeto, configure Google Auth Platform (Branding, Audience e Data Access). Use público externo se as contas forem Gmail pessoais; em modo Testing, inclua os e-mails autorizados como usuários de teste. Solicite somente `openid` e `email`. Selecione o tipo de cliente OAuth **Web application** e cadastre o URI de redirecionamento exato `https://casamento-lucas-emilly.pages.dev/api/admin` (sem barra final). Se usar outro domínio, ajuste o URI e ADMIN_ORIGIN.
4. Cloudflare Pages > Settings > Variables and Secrets > Production: mantenha as duas variáveis Google existentes e acrescente:

| Variável | Tipo | Valor |
|---|---|---|
| ADMIN_ORIGIN | Text | `https://casamento-lucas-emilly.pages.dev` |
| GOOGLE_OAUTH_CLIENT_ID | Text | ID do cliente Web |
| GOOGLE_OAUTH_CLIENT_SECRET | Secret | Segredo do cliente Web |
| ADMIN_ALLOWED_EMAILS | Text | E-mails autorizados, separados por vírgula, sem aspas |
| ADMIN_SESSION_SECRET | Secret | Chave aleatória de pelo menos 32 caracteres; use `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

O servidor aceita e-mails verificados do Gmail ou de organizações Google Workspace para as quais o Google é autoritativo. Não armazena o token de acesso Google no navegador. A sessão assinada usa cookie Secure/HttpOnly/SameSite=Lax e dura até oito horas; remover um e-mail da lista bloqueia novas requisições após a reimplantação. Trocar ADMIN_SESSION_SECRET invalida sessões anteriores. O cadastro de convidados é uma lista de planejamento independente das confirmações; não há correspondência automática entre as duas listas. O painel sincroniza ao entrar, ao atualizar e após alterações. Exclusões são definitivas e alterações concorrentes detectadas pela comparação do registro original; edições diretas simultâneas no Sheets não participam do bloqueio do Apps Script. Mantenha backups privados.

5. Publique a versão no GitHub e reimplante em produção. Abra `/pages/admin.html`, faça login com cada conta permitida e teste uma conta não autorizada. Teste edição, moderação, exportação Excel e acesso direto à planilha. A API `/api/casamento` continua restrita às ações públicas; `/api/admin` exige autenticação. A planilha não precisa ser compartilhada publicamente. O painel HTML avulso continua uma prévia local e não é uma interface de produção.

### Homologação

Antes de distribuir o link, valide confirmações individuais e familiares, ausências, duplicidades, intenções com múltiplos presentes e moderação do mural. Verifique que os dados pessoais não são retornados pela API pública. Configure proteção contra abuso e limitação de requisições; confirme a política de acompanhantes, o prazo de retenção dos dados e a localização exata da recepção no mapa. Exclua os registros de homologação. A implantação real depende das credenciais e da configuração dos serviços externos.

## Personalização e direitos

Os dados do casamento ficam em `src/config/wedding.config.js`. O catálogo usado no site e no Apps Script deve permanecer sincronizado. As referências das 30 fotografias temáticas do Pexels estão em `assets/images/fontes-presentes.json`. As imagens são carregadas sob demanda por URL. Confira o carregamento e enquadramento após publicar.

A gravação musical fornecida pelo cliente está incluída no pacote. O `.gitignore` permite especificamente o MP3 configurado e continua ignorando outras gravações. Publique somente se houver autorização de uso; caso contrário, substitua por uma trilha licenciada e ajuste a configuração. Não publique credenciais, dados de convidados ou arquivos com informações pessoais.

**Kaymmi Nunes** · [WhatsApp](https://wa.me/5583993416591) · [E-mail](mailto:kaymminunes@gmail.com)

© 2026 Kaymmi Nunes. Todos os direitos reservados. Recursos de terceiros permanecem sujeitos às respectivas licenças.

### Catálogo simbólico (8.27)

Todos os presentes representam contribuições em dinheiro, sem entrega física e sem pagamento pelo site. Os valores em BRL são sugestões editáveis no catálogo `data/google-forms.json` e devem ser iguais aos de `CATALOGO` no `google-apps-script/Code.gs`. O servidor calcula o valor a partir dos IDs e quantidades, e grava o resumo com os valores e o total na coluna Presentes da aba Intenções, sem mudar os cabeçalhos. Os IDs S01–S30 são novos; registros anteriores permanecem intactos.

**Implantação:** antes de publicar o novo catálogo, atualize o `Code.gs` do projeto existente e publique uma nova versão na implantação utilizada por `GOOGLE_SCRIPT_URL` (mantendo URL, planilha e segredo). Não é necessário executar a função de criação da planilha. Homologue um registro com mais de uma cota e confira o total no painel. Durante a troca, o catálogo antigo deixa de aceitar novas intenções após a atualização do script; faça a publicação do site em seguida.

### Trilha sonora integral (8.31)

O player usa `HTMLAudioElement.play()` diretamente no gesto do visitante, sem depender de Web Audio. A faixa original otimizada (`assets/audio/cant-help-falling-in-love.mp3`) tem 3min02s, volume inicial de 15% e loop integral. Em dispositivos que não permitem ajustar `audio.volume` via JavaScript, é utilizada a versão integral com ganho de amplitude de 0,15 (`assets/audio/cant-help-falling-in-love-15pct.mp3`); o ajuste de volume é feito pelos botões do aparelho. O player distingue bloqueio de reprodução, erro de rede e falha no formato, e permite nova tentativa. O empacotamento valida a presença de ambos os MP3. Confirme autorização para publicar a gravação. O volume salvo de versões antigas é reinicializado uma vez; ajustes posteriores são preservados. O servidor local aceita HTTP Range. A implantação não exige novas variáveis no Cloudflare.

Após extrair sobre o repositório, confirme `git ls-files assets/audio/` após adicionar os arquivos e faça nova implantação. Em caso de problema, teste a URL direta do MP3 e o status apresentado pelo player; confirme que o Cloudflare publicou o commit atualizado. 

### Reajuste dos presentes (8.32)

Todos os 30 presentes simbólicos passam a custar a partir de R$ 200,00, com centavos diferentes de zero. Os 14 valores originalmente abaixo de R$ 200,00 foram elevados; nos demais 16, apenas os centavos foram acrescentados. O catálogo do site e a constante `CATALOGO` no Apps Script contêm os mesmos valores.

Para evitar divergências entre a lista pública e os valores registrados no painel, atualize **também** o arquivo `google-apps-script/Code.gs` no projeto Apps Script existente e edite a implantação atual para uma nova versão (mantendo a mesma URL), próximo à publicação do site. Não recrie a planilha, não altere as credenciais nem execute as funções de configuração novamente. Os registros antigos mantêm os valores históricos.
