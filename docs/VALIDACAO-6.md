# Validação da versão 6.0.0

- 50 testes unitários aprovados: 44 existentes e 6 novos de integração simulada REST/Auth, normalização, RPCs e autorização do painel.
- TypeScript (checkJs) aprovado.
- Os novos testes usam respostas HTTP simuladas. Não equivalem a um teste de integração com Supabase real.
- A instalação SQL, as políticas RLS, a concorrência do estoque e a integração real com Auth exigem um projeto Supabase de homologação. Nenhuma credencial externa foi fornecida.
- Não foi executado build esbuild (dependências não instaladas). A entrega estática mantém módulos nativos, sem build obrigatório.
- Consulte ATIVACAO.md para regras provisórias e pendências de lançamento, incluindo proteção antiabuso e forma de pagamento.

- O Chromium iniciou, mas bloqueou a navegação tanto em localhost quanto em um endereço interceptado de teste (`ERR_BLOCKED_BY_ADMINISTRATOR`). Portanto, não foi concluída a validação visual nem os testes E2E.
