# Imagens

- `originals/` — coloque aqui as fotos originais (não são publicadas; ignoradas pelo Git).
- `gallery/` — versões otimizadas geradas por `npm run images` (AVIF, WebP e JPEG, até 1600px, sem metadados EXIF/GPS).

Depois de gerar, copie o trecho impresso no terminal para `gallery.photos` em `src/config/wedding.config.js` e **descreva cada foto** no campo `alt` (acessibilidade).

Retratos dos noivos (seção "Os noivos"): use `gallery.couplePortrait: [{ src, alt, width, height }, { ... }]`.
Imagens próprias dos presentes: informe o caminho (ex.: `assets/images/presentes/jantar.webp`) no cadastro do presente no painel ou em `data/gifts.json`.
