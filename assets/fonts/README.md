# Fontes

Por padrão as fontes vêm do Google Fonts (`display=swap`, com fontes de fallback de métricas ajustadas em `tokens.css`).

## Hospedar localmente (recomendado para produção)

Hospedar as fontes no próprio domínio melhora o carregamento e evita enviar o IP do convidado a terceiros (boa prática de LGPD).

1. Baixe os arquivos WOFF2 de **Cormorant Garamond** (400, 500, 600, itálicos 400/500), **Montserrat** (400, 500, 600) e **Pinyon Script** (400) — por exemplo, com o google-webfonts-helper.
2. Coloque-os nesta pasta.
3. Crie `src/styles/fonts.css` com as regras abaixo, adicione o `<link>` antes de `tokens.css` em `index.html` e `pages/admin.html` e remova os `<link>` do Google Fonts.

```css
@font-face { font-family: 'Cormorant Garamond'; font-style: normal; font-weight: 400; font-display: swap; src: url('../../assets/fonts/cormorant-garamond-400.woff2') format('woff2'); }
@font-face { font-family: 'Cormorant Garamond'; font-style: italic; font-weight: 400; font-display: swap; src: url('../../assets/fonts/cormorant-garamond-400-italic.woff2') format('woff2'); }
@font-face { font-family: 'Montserrat'; font-style: normal; font-weight: 400 600; font-display: swap; src: url('../../assets/fonts/montserrat-variable.woff2') format('woff2'); }
@font-face { font-family: 'Pinyon Script'; font-style: normal; font-weight: 400; font-display: swap; src: url('../../assets/fonts/pinyon-script-400.woff2') format('woff2'); }
```

4. Remova `https://fonts.googleapis.com` e `https://fonts.gstatic.com` da CSP em `_headers` e `scripts/serve.mjs`.
