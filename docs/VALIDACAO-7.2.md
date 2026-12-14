# Validação v7.2
- 55 testes unitários aprovados (Node.js).
- HTML executável testado em Chromium, 390×844 e 1440×900, com preferência por movimento reduzido. Verificados abertura pelo selo, ausência do atalho, 6→12→18→24→30 cartões, recolhimento, pesquisa, filtros e fallback dos ícones. Nenhum erro de execução JavaScript ou rolagem horizontal excedente nesses testes.
- A rede externa do ambiente não permitiu baixar ou renderizar o conjunto de fotos. Foram identificadas páginas de origem de 30 fotografias gratuitas do Pexels. URLs CDN seguem o padrão do provedor e precisam de homologação com rede real. O recorte de exibição é horizontal 16:9; não se afirma que todos os originais sejam horizontais.
- Formulários Google e áudio licenciado permanecem pendentes de ativação, como na versão anterior.
