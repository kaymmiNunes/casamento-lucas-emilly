# Lucas & Emilly | Convite digital

Convite digital de casamento com identidade visual personalizada, abertura animada do envelope, trilha sonora, confirmação de presença, lista de presentes e mural de mensagens.

Desenvolvido por **Kaymmi Nunes**.

## Funcionalidades

- Abertura detalhada em 2D nos celulares, com transições suaves e proteção contra travamentos; coreografia 3D nos computadores compatíveis.
- Convite responsivo com menu compacto em dispositivos móveis, monograma, elementos florais e animação contínua de pétalas.
- Contagem regressiva, informações sobre cerimônia e recepção, com cartões padronizados e links para o Google Maps.
- Confirmação individual ou familiar, com registro de adultos e crianças.
- Carrinho de intenções de presente, sem preços, cobranças ou reserva automática.
- Mural de mensagens com moderação e gestão privada pelos noivos. Interface administrativa adaptada a celulares, com menu compacto, indicadores e registros em cartões no modo local.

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
3. Preencha `spreadsheetUrl` em `data/google-forms.json` com o link de edição da planilha. Compartilhe-a apenas com as contas Google autorizadas dos noivos. O painel em `/pages/admin.html` encaminha a essa planilha; as permissões são controladas pelo Google.
4. Conecte o repositório ao Cloudflare Pages. Framework: **None**. Comando de build: `npm run package:static`. Diretório de saída: `publicacao`. Mantenha `functions/` na raiz do projeto.
5. Nas variáveis do ambiente de produção, configure `GOOGLE_SCRIPT_URL` com a URL `/exec` e `GOOGLE_SYNC_SECRET` como **Secret**. Reimplante o projeto. Não publique apenas os arquivos estáticos, pois `/api/casamento` precisa da Pages Function.

### Homologação

Antes de distribuir o link, valide confirmações individuais e familiares, ausências, duplicidades, intenções com múltiplos presentes e moderação do mural. Verifique que os dados pessoais não são retornados pela API pública. Configure proteção contra abuso e limitação de requisições; confirme a política de acompanhantes, o prazo de retenção dos dados e a localização exata da recepção no mapa. Exclua os registros de homologação. A implantação real depende das credenciais e da configuração dos serviços externos.

## Personalização e direitos

Os dados do casamento ficam em `src/config/wedding.config.js`. O catálogo usado no site e no Apps Script deve permanecer sincronizado. As referências das fotografias do catálogo estão em `assets/images/fontes-presentes.json` (27 imagens Pexels selecionadas e três imagens fornecidas pelo cliente). As imagens do Pexels são carregadas sob demanda por URL; as três imagens do cliente estão em `assets/images/presentes/`. A autorização de uso comercial das imagens fornecidas pelo cliente deve ser confirmada antes da publicação.

A gravação musical fornecida pelo cliente está ignorada pelo Git por padrão. Somente se houver autorização para a publicação, inclua o MP3 no repositório com `git add -f assets/audio/cant-help-falling-in-love.mp3`, ou disponibilize uma trilha devidamente licenciada e ajuste a configuração. Não publique credenciais, dados de convidados ou arquivos com informações pessoais.

**Kaymmi Nunes** · [WhatsApp](https://wa.me/5583993416591) · [E-mail](mailto:kaymminunes@gmail.com)

© 2026 Kaymmi Nunes. Todos os direitos reservados. Recursos de terceiros permanecem sujeitos às respectivas licenças.
