/**
 * Helpers de DOM seguros: todo conteúdo dinâmico é inserido como texto
 * (textContent), nunca como HTML — prevenção de XSS por construção.
 * @module utils/dom
 */

/** @param {string} sel @param {ParentNode} [root] @returns {HTMLElement|null} */
export const qs = (sel, root = document) => root.querySelector(sel);

/** @param {string} sel @param {ParentNode} [root] @returns {HTMLElement[]} */
export const qsa = (sel, root = document) => /** @type {HTMLElement[]} */ ([...root.querySelectorAll(sel)]);

const SVG_NS = 'http://www.w3.org/2000/svg';
const SVG_TAGS = new Set(['svg', 'use', 'path', 'g', 'circle', 'text']);

/**
 * Cria elementos de forma declarativa.
 *   h('button', { class: 'btn', onclick: fn, 'aria-label': 'Fechar' }, 'Texto', childNode)
 * Strings filhas viram nós de texto. Atributos `on*` com função viram listeners.
 * @param {string} tag
 * @param {Record<string, any>|null} [attrs]
 * @param {...(Node|string|number|null|undefined|false|Array<any>)} children
 * @returns {any}
 */
export function h(tag, attrs, ...children) {
  const el = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2), value);
      } else if (key === 'dataset') {
        Object.assign(el.dataset, value);
      } else if (key === 'style' && typeof value === 'object') {
        for (const [prop, v] of Object.entries(value)) el.style.setProperty(prop, String(v));
      } else if (value === true) {
        el.setAttribute(key, '');
      } else {
        el.setAttribute(key, String(value));
      }
    }
  }
  append(el, children);
  return el;
}

/** @param {ParentNode} parent @param {any[]} children */
function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Caminho base dos ícones (definido por página via <meta name="asset-base">). */
export function assetBase() {
  const meta = document.querySelector('meta[name="asset-base"]');
  return meta ? meta.getAttribute('content') || '' : '';
}

/**
 * Ícone do sprite.
 * @param {string} id ex.: 'i-gift'
 * @param {string} [cls]
 */
export function icon(id, cls = 'icon') {
  return h('svg', { class: cls, 'aria-hidden': 'true', focusable: 'false' },
    h('use', { href: `${assetBase()}assets/icons/icons.svg#${id}` }));
}

/** Define texto com segurança (ignora elementos ausentes). */
export function setText(el, text) {
  if (el) el.textContent = text == null ? '' : String(text);
}

/** Espera o próximo quadro de pintura. */
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/**
 * Anuncia uma mensagem para leitores de tela via região aria-live global.
 * @param {string} message
 */
export function announce(message) {
  let region = document.getElementById('sr-announcer');
  if (!region) {
    region = h('div', { id: 'sr-announcer', class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
    document.body.append(region);
  }
  region.textContent = '';
  setTimeout(() => { region.textContent = message; }, 60);
}
