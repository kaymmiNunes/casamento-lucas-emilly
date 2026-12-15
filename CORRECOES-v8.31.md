# Revisão 8.31 — Trilha sonora

Base: ZIP 8.30. O GitHub confirmou o commit 56bcd07ae6218ea0379af218229494e46495b4f9, a presença do MP3 integral e o check Cloudflare Pages concluído com sucesso. A origem exata da falha em produção não foi confirmada: o ambiente não conseguiu acessar o domínio publicado. O player anterior aguardava também `AudioContext.resume()` e tratava erros distintos como falha genérica. O novo player utiliza reprodução nativa e indica a categoria do erro.

- Volume padrão 15%, faixa integral em loop, início no gesto de abertura do selo.
- Dispositivos sem controle programático de volume recebem a versão integral atenuada e usam o controle de volume do aparelho.
- URLs com versão e cache de código revalidado.
- Nenhuma mudança em Google Apps Script, OAuth, dados do casamento ou catálogo.
- 82 testes unitários aprovados, verificação de tipos e empacotamento estático concluídos.
- Homologação isolada em Chromium com o MP3 real: decodificação, avanço de posição, duração de 182,36 segundos, volume 0,15 e retomada da mesma posição. O navegador estava com saída de áudio silenciada para o teste. A navegação HTTP do Chromium e o acesso ao site publicado estavam bloqueados pelo ambiente; a homologação no domínio real e em celulares físicos permanece pendente.
