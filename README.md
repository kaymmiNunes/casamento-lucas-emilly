# Versão 8.0 — Lucas & Emilly

**Leia [docs/VERSAO-8.md](docs/VERSAO-8.md)** para prévia, ativação e limitações. Este documento tem precedência sobre instruções históricas abaixo.

# Lucas & Emilly — versão 7.0 | Google Forms

**Ativação atual:** siga [docs/GOOGLE-FORMS.md](docs/GOOGLE-FORMS.md). O portal agora usa Google Forms para presença e presentes, com área dos noivos apontando à planilha privada. As instruções de Supabase abaixo são históricas/opcionais e não sincronizam respostas do Google.

---

# Lucas & Emilly — Convite de casamento

01 de maio de 2027 · 16h30 · Esperança, PB

## Executar localmente

Extraia a pasta e execute `npm start` com Node.js 18 ou superior. Abra http://127.0.0.1:8080/ e http://127.0.0.1:8080/pages/admin.html para o painel. O arquivo ABRIR-CONVITE.bat é uma alternativa no Windows. Não abra index.html diretamente: os módulos precisam de HTTP.

O portal funciona sem configuração como convite informativo. Para habilitar as operações compartilhadas e o painel autenticado, siga **docs/ATIVACAO.md**. Nenhuma senha ou credencial secreta acompanha a entrega.

## Arquitetura

- HTML, CSS e JavaScript ES Modules, sem dependências de execução.
- `src/config/wedding.config.js`: informações e conteúdo do casamento; fotografias e áudio autorizados.
- `src/config/backend.config.js`: URL e chave pública do Supabase.
- `src/modules/`: envelope, animações, RSVP, presentes, administração e exportação XLSX.
- `src/services/remote/`: cliente REST, autenticação e repositórios remotos.
- `supabase/schema.sql`: instalação inicial de PostgreSQL, RLS e operações transacionais.
- `pages/admin.html`: área administrativa, com login de e-mail e senha após ativação.

O catálogo e os convidados começam vazios. Os noivos cadastrarão seus próprios presentes e convidados pelo painel depois de ativá-lo. As fotografias ausentes permanecem ocultas; os textos genéricos não inventam a história do casal. Para incluir música, coloque a gravação autorizada em assets/audio/ e defina music.src.

## Publicar

Use a pasta de publicação gerada por `npm run package:static` (diretório `publicacao/`). Ela contém somente os arquivos necessários, incluindo a área administrativa. Configure o backend antes de gerar a pasta e publique-a no Cloudflare Pages como site estático, sem comando de build. Não envie documentação, testes, .env, ou SQL à hospedagem pública. A versão estática também pode ser gerada com `npm install && npm run build`, usando dist/.

## Verificação

`npm test` executa os testes unitários sem instalar dependências adicionais. `npm run typecheck` usa TypeScript. `npm run build` e `npm run test:e2e` requerem instalar dependências de desenvolvimento. Consulte docs/ATIVACAO.md e docs/VALIDACAO-6.md para limites e testes de homologação.

## Avaliar o painel sem Supabase

Execute `npm run preview:local`. Abra http://127.0.0.1:8081/pages/admin.html para experimentar o painel e http://127.0.0.1:8081/ para testar o portal. Esse modo isolado é apenas para dados fictícios e não é uma autenticação real. O modo público não é alterado. Nunca publique a pasta de avaliação.
