/**
 * Pétalas em queda com profundidade (3 planos), rotação tridimensional,
 * balanço horizontal orgânico e variação de tamanho, velocidade e opacidade.
 *
 * Desempenho: cada pétala é UM elemento com três animações CSS em propriedades
 * independentes e compostas pela GPU (`translate`, `transform`, `rotate`).
 * O JS só cria os elementos; nenhuma animação roda no thread principal.
 * Campos fora da tela são pausados; a densidade cai em aparelhos lentos.
 *
 * @module modules/animations/petals
 */
import { seededRandom } from '../../utils/id.js';

const PETAL_SVGS = [
  ['#f9c6da', '#c25a84', '#972e59'],
  ['#ffe3ee', '#e9afc3', '#be5b83'],
  ['#f5a8c8', '#ad426e', '#762244'],
  ['#fde9f0', '#f4b9cf', '#d78ba7'],
].map(([a, b, c], i) => {
  const shape = i % 2
    ? 'M12 1.5C19 5 23.5 14 19.5 23.5 17 29 7 29 4.5 23.5.5 14 5 5 12 1.5Z'
    : 'M12 1C21 7 22 17 17.5 25c-2.2 3.8-8.8 3.8-11 0C2 17 3 7 12 1Z';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 31'><defs><linearGradient id='g' x1='.2' y1='0' x2='.8' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='.55' stop-color='${b}'/><stop offset='1' stop-color='${c}'/></linearGradient></defs><path d='${shape}' fill='url(#g)'/><path d='M12 4Q11 15 12 27' stroke='#fff' stroke-opacity='.35' stroke-width='.7' fill='none'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
});

/** Planos de profundidade: distante (pequena, lenta, desfocada), média, próxima. */
const LAYERS = [
  { share: 0.45, size: [9, 13], fall: [17, 24], op: [0.32, 0.5], amp: [10, 22], cls: 'petal--far' },
  { share: 0.38, size: [14, 20], fall: [12, 16], op: [0.55, 0.75], amp: [18, 36], cls: '' },
  { share: 0.17, size: [21, 29], fall: [8.5, 11.5], op: [0.7, 0.9], amp: [26, 48], cls: 'petal--near' },
];

export class PetalField {
  /**
   * @param {HTMLElement} field
   * @param {{ count: number, seed?: number }} opts
   */
  constructor(field, { count, seed = 1 }) {
    this.field = field;
    this.count = count;
    this.seed = seed;
    this.io = new IntersectionObserver(([e]) => field.classList.toggle('is-paused', !e.isIntersecting), { rootMargin: '80px' });
    this.ro = new ResizeObserver(() => this.#measure());
  }

  #measure() {
    this.field.style.setProperty('--travel', `${this.field.clientHeight + 120}px`);
  }

  start() {
    this.render();
    this.io.observe(this.field);
    this.ro.observe(this.field);
    return this;
  }

  /** Reduz a densidade (chamado quando o aparelho não sustenta a animação). */
  reduce(factor = 0.5) {
    this.count = Math.max(4, Math.round(this.count * factor));
    this.render();
  }

  render() {
    const rand = seededRandom(this.seed);
    const r = (min, max) => min + rand() * (max - min);
    const petals = [];
    // Distribuição estratificada: evita aglomerados e "buracos" na tela.
    const slots = Array.from({ length: this.count }, (_, i) => (i + rand() * 0.9) / this.count).sort(() => rand() - 0.5);
    let k = 0;
    for (const layer of LAYERS) {
      const n = Math.round(this.count * layer.share);
      for (let i = 0; i < n && k < this.count; i++, k++) {
        const el = document.createElement('i');
        el.className = `petal ${layer.cls}`.trim();
        const fall = r(...layer.fall);
        const sway = r(2.6, 4.8);
        el.style.cssText = [
          `--x:${(slots[k] * 104 - 2).toFixed(2)}%`,
          `--size:${r(...layer.size).toFixed(1)}px`,
          `--fall:${fall.toFixed(2)}s`,
          // atraso negativo: a cena já começa preenchida, sem "chuva" inicial
          `--delay:${(-r(0, fall)).toFixed(2)}s`,
          `--delay2:${(-r(0, sway)).toFixed(2)}s`,
          `--swayT:${sway.toFixed(2)}s`,
          `--tumble:${r(5, 11).toFixed(2)}s`,
          `--amp:${r(...layer.amp).toFixed(0)}px`,
          `--drift:${r(-60, 60).toFixed(0)}px`,
          `--op:${r(...layer.op).toFixed(2)}`,
          `--ax:${r(0.3, 1).toFixed(2)}`,
          `--ay:${r(-0.6, 0.8).toFixed(2)}`,
          `--img:${PETAL_SVGS[Math.floor(rand() * PETAL_SVGS.length)]}`,
        ].join(';');
        petals.push(el);
      }
    }
    this.#measure();
    this.field.replaceChildren(...petals);
  }

  destroy() {
    this.io.disconnect();
    this.ro.disconnect();
    this.field.replaceChildren();
  }
}
