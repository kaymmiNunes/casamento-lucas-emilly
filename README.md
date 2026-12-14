# Lucas & Emilly — versão 8.5

Convite digital · 01/05/2027. Sem gateway financeiro, sem cobrança e sem reserva automática de presentes.

## Ativação

Siga **[docs/ATIVACAO-GOOGLE.md](docs/ATIVACAO-GOOGLE.md)**. A fonte de dados de produção é uma planilha privada Google Sheets, com Apps Script e uma Cloudflare Pages Function que mantém o segredo de integração fora do frontend. O painel de produção encaminha à planilha (autenticação Google). O HTML executável e o painel local são prévias, não enviam dados reais.

## Desenvolvimento

- `npm start`: servidor estático local, sem a API Google.
- `npm run preview:local`: portal e painel de demonstração (dados fictícios neste navegador).
- `npm test` / `npm run typecheck`: validação unitária e estática.
- `npm run standalone`: gera os dois HTML de demonstração (instale as dependências de desenvolvimento).
- `npm run package:static`: gera publicacao/ para o Cloudflare Pages. Publique via integração Git, com functions/ na raiz, não como upload estático isolado.

O catálogo, a música em loop e as ilustrações da versão 8.4 foram preservados. As instruções de versões anteriores em docs/ são apenas históricas; não execute as antigas rotinas Supabase/Google Forms. Nenhum segredo acompanha este projeto.
