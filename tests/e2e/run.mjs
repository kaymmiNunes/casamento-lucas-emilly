#!/usr/bin/env node
/**
 * Testes ponta a ponta em navegador real (Chromium via Playwright).
 *   npm run test:e2e            (requer: npm i -D playwright && npx playwright install chromium)
 * Gera capturas em tests/e2e/output/ e um resumo no terminal.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, 'output');
mkdirSync(out, { recursive: true });

const { chromium } = await import('playwright').catch(() => import(process.env.PLAYWRIGHT_MODULE ?? 'playwright'));

const PORT = 8000 + Math.floor(Math.random() * 900);
const BASE = `http://localhost:${PORT}`;
const serveDir = process.env.E2E_ROOT ? join(root, process.env.E2E_ROOT) : root; // E2E_ROOT=dist testa o build
const server = spawn(process.execPath, [join(root, 'scripts', 'serve.mjs'), String(PORT), serveDir], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

const results = [];
const IGNORE = /fonts\.(googleapis|gstatic)|ERR_FAILED|ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|google\.com\/maps/;
const browser = await chromium.launch();

/** Executa um cenário isolado (contexto limpo = navegador novo, sem dados). */
async function scenario(name, fn, ctxOpts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true, ...ctxOpts });
  // Fontes externas bloqueadas de forma determinística: sem isso, a falha/atraso
  // da rede troca a fonte num momento aleatório e desloca o layout no meio do teste.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const localOnly = /^(Contagem regressiva|RSVP:|Presentes:|Painel:)/.test(name);
  if (localOnly) {
    if (process.env.E2E_ROOT) { await ctx.close(); results.push({ name, ok: true, skipped: true, ms: 0 }); return; }
    await ctx.route('**/src/config/app.config.js', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace('enabled: false', 'enabled: true').replace('allowClockOverride: false', 'allowClockOverride: true');
      await route.fulfill({ response, body });
    });
    if (name.startsWith('Presentes:')) await ctx.route('**/data/gifts.json', (route) => route.fulfill({ path: join(here, 'fixtures/gifts.json'), contentType: 'application/json' }));
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORE.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && !IGNORE.test(r.url())) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  const t0 = Date.now();
  try {
    await fn(page, ctx);
    if (errors.length) throw new Error(`erros no console: ${errors.join(' | ')}`);
    results.push({ name, ok: true, ms: Date.now() - t0 });
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - t0, error: err.message.split('\n')[0] });
    await page.screenshot({ path: join(out, `FALHA-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {});
  }
  await ctx.close();
}

const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const open = async (page, path = '/') => { await page.goto(BASE + path, { waitUntil: 'networkidle' }); };
const skipGate = async (page) => { await page.click('[data-seal]', { force: true }); await page.waitForSelector('#gate.is-closed', { state: 'attached', timeout: 15000 }); };

// ---------------------------------------------------------------------------
await scenario('Envelope: abertura cinematográfica completa', async (page) => {
  await open(page);
  await page.waitForSelector('#gate.is-ready');
  assert(await page.locator('#site').getAttribute('inert') !== null, 'portal deveria estar inerte durante o envelope');
  assert(await page.getByRole('button', { name: 'Romper o selo e abrir o convite' }).count() === 1, 'selo sem nome acessível');
  await page.screenshot({ path: join(out, 'envelope-fechado.png') });
  await page.click('[data-seal]', { force: true });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, 'envelope-abrindo.png') });
  await page.waitForSelector('#gate.is-closed', { state: 'attached', timeout: 8000 });
  assert(await page.locator('#site').getAttribute('inert') === null, 'portal continuou inerte');
  assert(await page.evaluate(() => document.activeElement?.id) === 'hero-title', 'foco não foi para o título');
  assert(await page.locator('.letter-sheet').count() === 0, 'folha de transição não foi removida');
  await page.waitForTimeout(2600);
  const op = await page.$eval('[data-hero-card] h1', (el) => getComputedStyle(el).opacity);
  assert(op === '1', `título do cartão invisível (opacity ${op})`);
  await page.screenshot({ path: join(out, 'portal-aberto.png') });
});

await scenario('Envelope: rever, Esc para pular e reabrir sem resíduos', async (page) => {
  await open(page);
  await skipGate(page);
  await page.click('[data-reopen]');
  assert(await page.locator('#gate').isVisible(), 'envelope não reapareceu');
  assert(await page.locator('[data-env-flap]').getAttribute('class').then((c) => !c.includes('is-open')), 'aba continuou aberta');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#gate.is-closed', { state: 'attached' });
  await page.click('[data-reopen]');
  await page.click('[data-seal]', { force: true });
  await page.waitForSelector('#gate.is-closed', { state: 'attached', timeout: 8000 });
});

await scenario('Envelope: movimento reduzido abre com esmaecimento simples', async (page) => {
  await open(page);
  assert(!(await page.evaluate(() => document.documentElement.classList.contains('motion'))), 'classe motion presente');
  assert(await page.locator('.petal').count() === 0, 'pétalas não deveriam existir');
  const t0 = Date.now();
  await page.click('[data-seal]', { force: true });
  await page.waitForSelector('#gate.is-closed', { state: 'attached' });
  assert(Date.now() - t0 < 1500, 'abertura reduzida demorou demais');
}, { reducedMotion: 'reduce' });

await scenario('Contagem regressiva e estados pós-evento', async (page) => {
  await open(page, '/?agora=2027-04-30T16:29:30-03:00'); // 1 dia e 30 s antes
  await skipGate(page);
  assert((await page.textContent('[data-unit="days"]')).trim() === '01', 'dias incorretos');
  assert((await page.textContent('[data-unit="hours"]')).trim() === '00', 'horas incorretas');
  await open(page, '/?agora=2027-05-01T17:00:00-03:00');
  await skipGate(page);
  assert(await page.locator('[data-countdown-done]').isVisible(), 'mensagem do dia não apareceu');
});

await scenario('RSVP: validação acessível, confirmação familiar e edição', async (page) => {
  await open(page, '/#rsvp');
  await page.click('[data-rsvp-root] button[type="submit"]');
  assert(await page.locator('[data-rsvp-root] [aria-invalid="true"]').count() >= 1, 'erros não marcados com aria-invalid');
  await page.fill('[data-rsvp-root] input[name="name"]', 'Lúcia Andrade Costa');
  await page.check('input[name="attendance"][value="yes"]', { force: true });
  await page.check('input[name="type"][value="family"]', { force: true });
  await page.fill('[data-member] >> nth=0', 'Pedro Costa');
  await page.check('input[name="consent"]', { force: true });
  await page.click('[data-rsvp-root] button[type="submit"]');
  await page.waitForSelector('.success-card');
  assert((await page.textContent('.success-card .summary')).includes('2'), 'quantidade de pessoas incorreta');
  await page.reload({ waitUntil: 'networkidle' });
  assert((await page.textContent('[data-rsvp-root] h3')).includes('já está conosco'), 'resposta não persistiu');
  await page.click('text=Alterar minha resposta');
  await page.check('input[name="attendance"][value="no"]', { force: true });
  await page.click('[data-rsvp-root] button[type="submit"]');
  await page.waitForSelector('.success-card');
  assert((await page.textContent('.success-card')).includes('Não poderei'), 'edição não aplicada');
});

await scenario('RSVP: duplicidade vinda de outro aparelho é bloqueada', async (page, ctx) => {
  await open(page, '/#rsvp');
  // simula uma resposta existente criada em outro dispositivo
  await page.evaluate(() => localStorage.setItem('lucas-emilly-entrega:v1:rsvps', JSON.stringify([{ id: 'x1', name: 'Rui Barros', nameKey: 'rui barros', attendance: 'yes', type: 'individual', members: [], partySize: 1, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' }])));
  await page.reload({ waitUntil: 'networkidle' });
  await page.fill('[data-rsvp-root] input[name="name"]', 'rui  BARROS');
  await page.check('input[name="attendance"][value="yes"]', { force: true });
  await page.check('input[name="consent"]', { force: true });
  await page.click('[data-rsvp-root] button[type="submit"]');
  await page.waitForSelector('[data-duplicate]');
  assert(await page.locator('[data-duplicate] button').count() === 0, 'permitiu sobrescrever resposta de outro aparelho');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lucas-emilly-entrega:v1:rsvps')).length);
  assert(stored === 1, 'registro duplicado foi criado');
  void ctx;
});

await scenario('RSVP: encerramento no prazo (Brasília)', async (page) => {
  await open(page, '/?agora=2027-02-04T23:59:00-03:00#rsvp');
  assert(await page.locator('[data-rsvp-root] form').count() === 1, 'formulário deveria estar aberto em 04/02 às 23h59');
  await open(page, '/?agora=2027-02-05T00:00:30-03:00#rsvp');
  assert((await page.textContent('[data-rsvp-root]')).includes('Confirmações encerradas'), 'não encerrou após o prazo');
});

await scenario('Presentes: busca, filtros, reserva, contribuição, histórico e cancelamento', async (page) => {
  await open(page, '/#presentes');
  await page.waitForSelector('[data-gift="jantar"]');
  await page.fill('.gift-toolbar input[type="search"]', 'tacas');
  await page.waitForTimeout(350);
  assert(await page.locator('.gift-grid .gift').count() === 1, 'busca sem acentos falhou');
  await page.fill('.gift-toolbar input[type="search"]', '');
  await page.click('.chip[data-filter="symbolic"]');
  await page.waitForTimeout(100);
  assert(await page.locator('.gift--physical').count() === 0, 'filtro simbólico mostrou presentes físicos');
  await page.click('.chip[data-filter="all"]');
  await page.click('[data-gift="cafeteira"] button');
  await page.fill('#gift-name-cafeteira', 'Teresa Nunes');
  await page.click('#gift-dialog button[type="submit"]');
  await page.waitForSelector('#gift-dialog .success-card');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert((await page.textContent('[data-gift="cafeteira"] .gift__stock')).includes('Já reservado'), 'estoque não atualizou');
  assert(await page.locator('[data-gift="cafeteira"] button').isDisabled(), 'botão deveria ficar desabilitado');
  await page.click('[data-gift="lua-de-mel"] button');
  await page.click('#gift-dialog [aria-label="Aumentar quantidade"]');
  await page.click('#gift-dialog button[type="submit"]');
  await page.waitForSelector('#gift-dialog .success-card');
  assert((await page.textContent('#gift-dialog')).includes('Nenhuma cobrança'), 'contribuição sem aviso de não pagamento');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.click('.gift-history summary');
  assert(await page.locator('.history-item').count() === 2, 'histórico incompleto');
  await page.click('.history-item:has-text("Cafeteira") button');
  await page.waitForTimeout(300);
  assert(!(await page.locator('[data-gift="cafeteira"] button').isDisabled()), 'cancelamento não liberou o presente');
});

await scenario('Música: controles acessíveis sem arquivo configurado', async (page) => {
  await open(page);
  await skipGate(page);
  await page.click('[data-music-toggle]');
  assert(await page.locator('[data-music-panel]').isVisible(), 'painel não abriu');
  assert(await page.locator('[data-music-play]').isDisabled(), 'play deveria estar desabilitado sem áudio');
  assert(!(await page.locator('[data-music-play]').isVisible()), 'controle sem áudio deveria estar oculto');
  assert(await page.locator('[data-music-reference]').isVisible(), 'link da trilha sonora ausente');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('[data-music-panel]').isVisible()), 'Esc não fechou o painel');
});

await scenario('Painel: acesso, rotas, cadastro e exportações', async (page) => {
  await open(page, '/pages/admin.html');
  await page.click('text=Abrir painel local');
  await page.waitForSelector('.view-title');
  for (const r of ['convidados', 'confirmacoes', 'presentes', 'financeiro', 'mensagens', 'configuracoes', '']) {
    await page.goto(`${BASE}/pages/admin.html#/${r}`);
    await page.waitForSelector('.view-title');
  }
  await page.goto(`${BASE}/pages/admin.html#/convidados`);
  await page.click('text=Novo convidado');
  await page.fill('#admin-dialog input[name="name"]', 'família teixeira');
  await page.selectOption('#admin-dialog select[name="type"]', 'family');
  await page.fill('#admin-dialog textarea[name="members"]', 'Rita Teixeira\nLeo Teixeira');
  await page.fill('#admin-dialog input[name="seats"]', '3');
  await page.click('#admin-dialog button[type="submit"]');
  await page.waitForSelector('td:has-text("Família Teixeira")');
  const [xlsx] = await Promise.all([page.waitForEvent('download'), page.click('text=Exportar Excel')]);
  await xlsx.saveAs(join(out, 'convidados.xlsx'));
  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("CSV")')]);
  await csv.saveAs(join(out, 'convidados.csv'));
  const bytes = (await import('node:fs')).readFileSync(join(out, 'convidados.xlsx'));
  assert(bytes[0] === 0x50 && bytes[1] === 0x4b, 'XLSX inválido');
  await page.screenshot({ path: join(out, 'painel-convidados.png'), fullPage: true });
  await page.click('text=Sair');
  await page.waitForSelector('text=Abrir painel local');
});

await scenario('Galeria com fotografias: lazy loading, lightbox e teclado', async (page) => {
  if (process.env.E2E_ROOT) return; // no build a configuração está empacotada
  await page.route('**/src/config/wedding.config.js', async (route) => {
    const res = await route.fetch();
    const photos = [1, 2, 3].map((n) => ({ src: `tests/e2e/fixtures/foto-${n}.jpg`, width: 600, height: 750, alt: `Foto de teste ${n}` }));
    const body = (await res.text()).replace('photos: [],', `photos: ${JSON.stringify(photos)},`);
    await route.fulfill({ response: res, body });
  });
  await open(page, '/#galeria');
  const imgs = page.locator('[data-gallery] img');
  assert(await imgs.count() === 3, 'fotos não renderizadas');
  assert(await imgs.first().getAttribute('loading') === 'lazy', 'sem lazy loading');
  assert(await imgs.first().getAttribute('width') === '600', 'sem dimensões (risco de CLS)');
  await page.click('[data-gallery] button >> nth=1');
  await page.waitForSelector('#lightbox[open]');
  assert((await page.textContent('[data-caption]')).includes('2 de 3'), 'legenda incorreta');
  await page.keyboard.press('ArrowRight');
  assert((await page.textContent('[data-caption]')).includes('3 de 3'), 'seta direita não avançou');
  await page.keyboard.press('ArrowRight');
  assert((await page.textContent('[data-caption]')).includes('1 de 3'), 'não voltou ao início');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert(!(await page.locator('#lightbox').evaluate((d) => d.open)), 'Esc não fechou a lightbox');
  await page.screenshot({ path: join(out, 'galeria-com-fotos.png') });
});

await scenario('Música: inicia no toque do selo, pausa e retoma', async (page) => {
  if (process.env.E2E_ROOT) return;
  await page.route('**/src/config/wedding.config.js', async (route) => {
    const res = await route.fetch();
    const body = (await res.text()).replace("src: null, // ex.:", "src: 'tests/e2e/fixtures/tom.wav', // ex.:");
    await route.fulfill({ response: res, body });
  });
  await open(page);
  await page.waitForSelector('#gate.is-ready');
  await page.click('[data-seal]', { force: true });
  await page.waitForSelector('[data-music].is-playing', { timeout: 5000 });
  await page.waitForSelector('#gate.is-closed', { state: 'attached', timeout: 8000 });
  await page.click('[data-music-toggle]');
  await page.click('[data-music-play]');
  await page.waitForSelector('[data-music]:not(.is-playing)', { timeout: 3000 });
  assert((await page.getAttribute('[data-music-play]', 'aria-label')) === 'Reproduzir', 'rótulo do botão não atualizou');
  await page.click('[data-music-play]');
  await page.waitForSelector('[data-music].is-playing', { timeout: 3000 });
  await page.fill('[data-music-volume]', '20');
});

await scenario('Entrega: interface limpa, sem coleta pública ou acesso administrativo local', async (page) => {
  await open(page, '/#rsvp');
  assert(await page.locator('#galeria').isHidden(), 'galeria vazia exposta');
  assert(await page.locator('[data-rsvp-root] form').count() === 0, 'formulário local público');
  assert(await page.locator('[data-gifts-root] .gift').count() === 0, 'catálogo fictício exposto');
  assert(!/demonstrativ|provisóri|fictíci|fotografia em breve|a definir|a confirmar/i.test(await page.locator('#site').innerText()), 'texto interno exposto');
  await open(page, '/pages/admin.html');
  assert((await page.locator('#admin-root').innerText()).includes('indisponível'), 'painel não bloqueado');
});

// Responsividade: sem rolagem horizontal; envelope cabe na tela
const viewports = [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900], [844, 390]];
for (const [w, hgt] of viewports) {
  await scenario(`Responsivo ${w}×${hgt}`, async (page) => {
    await open(page);
    await page.waitForSelector('#gate.is-ready');
    await page.waitForTimeout(1800);
    const env = await page.locator('[data-envelope]').boundingBox();
    assert(env.x >= 0 && env.x + env.width <= w + 1 && env.y >= 0 && env.y + env.height <= hgt + 1, `envelope fora da tela: ${JSON.stringify(env)}`);
    const seal = await page.locator('[data-seal]').boundingBox();
    assert(seal.width >= 44 && seal.height >= 44, 'área de toque do selo menor que 44px');
    await page.screenshot({ path: join(out, `gate-${w}x${hgt}.png`) });
    await skipGate(page);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(sw <= 0, `rolagem horizontal de ${sw}px`);
    await page.screenshot({ path: join(out, `portal-${w}x${hgt}.png`) });
  }, { viewport: { width: w, height: hgt }, isMobile: w < 700, hasTouch: w < 900 });
}

await scenario('Acessibilidade básica (estrutura, rótulos, nomes, IDs)', async (page) => {
  await open(page);
  await skipGate(page);
  const report = await page.evaluate(() => {
    const problems = [];
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dup.length) problems.push(`IDs duplicados: ${[...new Set(dup)].join(', ')}`);
    if (document.querySelectorAll('h1').length !== 1) problems.push('deve haver exatamente um h1');
    document.querySelectorAll('button, a[href]').forEach((el) => {
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim();
      if (!name && !el.closest('[hidden],[inert]')) problems.push(`controle sem nome: ${el.outerHTML.slice(0, 80)}`);
    });
    document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach((el) => {
      if (el.closest('.hp')) return;
      const labelled = el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
      if (!labelled) problems.push(`campo sem rótulo: ${el.outerHTML.slice(0, 80)}`);
    });
    document.querySelectorAll('img').forEach((img) => { if (!img.hasAttribute('alt')) problems.push(`imagem sem alt: ${img.src}`); });
    document.querySelectorAll('a[target=_blank]').forEach((a) => { if (!/noopener/.test(a.rel)) problems.push(`link externo sem noopener: ${a.href}`); });
    document.querySelectorAll('a[href^="#"]').forEach((a) => { const h = a.getAttribute('href'); if (h.length > 1 && !document.querySelector(h)) problems.push(`âncora quebrada: ${h}`); });
    document.querySelectorAll('[role=img]').forEach((el) => { if (!el.getAttribute('aria-label')) problems.push('role=img sem aria-label'); });
    return problems;
  });
  assert(report.length === 0, report.join(' · '));
  // Navegação por teclado: Tab chega a um link do conteúdo e o foco é visível
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => ({ tag: document.activeElement?.tagName, outline: getComputedStyle(document.activeElement).outlineStyle, shadow: getComputedStyle(document.activeElement).boxShadow }));
  assert(['A', 'BUTTON'].includes(focused.tag), `Tab não focou um controle (${focused.tag})`);
  assert(focused.outline !== 'none' || focused.shadow !== 'none', 'foco sem indicador visível');
});

await browser.close();
server.kill();

const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
console.log('\nResultado dos testes E2E (Chromium)\n');
for (const r of results) console.log(`${r.skipped ? '—' : r.ok ? '✔' : '✘'} ${pad(r.name, 70)} ${String(r.ms).padStart(6)} ms${r.ok ? '' : `\n    → ${r.error}`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.filter(r => r.ok && !r.skipped).length}/${results.filter(r => !r.skipped).length} cenários executados aprovados; ${results.filter(r => r.skipped).length} ignorados. Capturas em tests/e2e/output/`);
writeFileSync(join(out, 'resultado.json'), JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
