# Revisão v8.30

Base: arquivos operacionais do ZIP v8.29 comparados por hash de blob com a árvore GitHub `main` de commit `345637bee1ef003564c7fcdf6ced3bedea5dc72f`. O MP3 coincide com o blob remoto, 2.918.828 bytes, duração medida de 182,4 s. O `.gitignore` do pacote anterior divergia do remoto: foi ajustado para permitir especificamente a faixa configurada, sem liberar outras gravações. O catálogo, Apps Script, funções Cloudflare, HTML e estilos permanecem inalterados. A entrega segue o ZIP enxuto anterior (documentos antigos e módulos Supabase históricos do remoto não foram copiados; não é necessário apagá-los no GitHub).

- Volume inicial de 15%, início pelo selo e loop nativo preservados; cancelamento seguro de fades e retomada sem redefinir a posição.
- Servidor local suporta HTTP Range (206 para intervalos válidos) e HEAD.
- Empacotamento continua bloqueando a publicação quando o áudio configurado está ausente ou vazio.
- O ZIP contém apenas os fontes e recursos, sem `publicacao/`, que é gerada pelo Cloudflare.

## Publicação
Extraia sobre seu clone, preservando `.git` e arquivos locais de ambiente. Após confirmar autorização de publicação da música, rode `git add .`, `git ls-files assets/audio/cant-help-falling-in-love.mp3`, `npm test`, `npm run package:static`, `git commit -m "fix: stabilize wedding soundtrack and deployment"` e `git push origin main`. Mantenha o comando de build `npm run package:static` e a saída `publicacao`. Não precisa reconfigurar o Apps Script ou o OAuth.

## Limites
Validados testes unitários, tipos, empacotamento, inclusão Git e HTTP Range local. Chromium bloqueou a navegação no ambiente; reprodução em navegador e celular reais e implantação Cloudflare não foram homologadas. Não houve alteração remota.
