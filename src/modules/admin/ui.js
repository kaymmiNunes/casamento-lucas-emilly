/**
 * Blocos de interface do painel (tabela, indicadores, campos, formulários em modal).
 * @module modules/admin/ui
 */
import { h, icon, qs, qsa } from '../../utils/dom.js';
import { toast } from '../../components/toast.js';
import { ValidationError } from '../../services/repositories/collection.js';

let seq = 0;

/**
 * @param {{ columns: Array<{ label: string, cell: (r:any)=>any, class?: string }>, rows: any[], empty: string, caption: string }} o
 */
export function table({ columns, rows, empty, caption }) {
  return h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': caption },
    h('table', { class: 'table' },
      h('caption', { class: 'sr-only' }, caption),
      h('thead', null, h('tr', null, columns.map((c) => h('th', { scope: 'col', class: c.class ?? null }, c.label)))),
      h('tbody', null, rows.length
        ? rows.map((r) => h('tr', null, columns.map((c) => h('td', { class: c.class ?? null, 'data-label': c.label }, c.cell(r)))))
        : h('tr', null, h('td', { colspan: columns.length, class: 'table__empty' }, empty)))));
}

/** @param {{ label: string, value: string|number, hint?: string, icon: string, tone?: string, progress?: number }} o */
export function kpi({ label, value, hint, icon: iconId, tone = '', progress }) {
  return h('article', { class: `kpi ${tone ? `kpi--${tone}` : ''}` },
    h('div', { class: 'kpi__icon' }, icon(iconId)),
    h('div', null,
      h('p', { class: 'kpi__label' }, label),
      h('p', { class: 'kpi__value num' }, String(value)),
      hint ? h('p', { class: 'kpi__hint' }, hint) : null,
      progress != null ? h('div', { class: 'meter', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(progress * 100)), 'aria-label': label },
        h('span', { style: { '--v': Math.min(1, progress) } })) : null));
}

/** Cabeçalho de visão. */
export function viewHead(title, description, ...actions) {
  return h('header', { class: 'view-head' },
    h('div', null, h('h1', { class: 'view-title', tabindex: '-1' }, title), description ? h('p', { class: 'muted' }, description) : null),
    actions.length ? h('div', { class: 'admin-actions' }, ...actions) : null);
}

const safeAction = (fn) => async (e) => {
  const button = /** @type {HTMLButtonElement} */ (e.currentTarget);
  if (button.disabled) return;
  button.disabled = true;
  try { await fn(e); } catch (error) { toast(error instanceof ValidationError ? error.message : 'Não foi possível concluir a ação. Confira os dados e tente novamente.', {icon:'i-info'}); } finally { button.disabled = false; }
};
export const iconButton = (label, iconId, onclick, cls = '') =>
  h('button', { class: `icon-btn ${cls}`, type: 'button', 'aria-label': label, title: label, onclick: safeAction(onclick) }, icon(iconId));

export const actionButton = (label, iconId, onclick, cls = 'btn--ghost btn--sm') =>
  h('button', { class: `btn ${cls}`, type: 'button', onclick: safeAction(onclick) }, iconId ? icon(iconId) : null, label);

/**
 * @typedef {{ name: string, label: string, type?: string, value?: any, options?: Array<[string,string]>, hint?: string,
 *   required?: boolean, rows?: number, attrs?: Record<string,any>, span?: boolean }} FieldDef
 */
function field(def) {
  const id = `f-${def.name}-${++seq}`;
  const common = { id, name: def.name, required: def.required || null, 'aria-describedby': `${id}-err${def.hint ? ` ${id}-hint` : ''}`, ...(def.attrs ?? {}) };
  let control;
  if (def.type === 'select') {
    control = h('select', { class: 'select', ...common }, (def.options ?? []).map(([v, l]) => h('option', { value: v, selected: String(def.value ?? '') === v || null }, l)));
  } else if (def.type === 'textarea') {
    control = h('textarea', { class: 'textarea', rows: def.rows ?? 3, ...common }, def.value ?? '');
  } else if (def.type === 'checkbox') {
    return h('div', { class: `field${def.span ? ' span-2' : ''}` },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', ...common, checked: def.value ? true : null }), h('span', null, def.label)),
      h('p', { class: 'field-error', id: `${id}-err`, 'data-error-for': def.name }));
  } else {
    control = h('input', { class: 'input', type: def.type ?? 'text', value: def.value ?? '', ...common });
  }
  return h('div', { class: `field${def.span ? ' span-2' : ''}` },
    h('label', { for: id }, def.label, def.required ? null : h('span', { class: 'muted' }, ' (opcional)')),
    control,
    def.hint ? h('span', { class: 'hint', id: `${id}-hint` }, def.hint) : null,
    h('p', { class: 'field-error', id: `${id}-err`, 'data-error-for': def.name }));
}

/**
 * Abre um formulário em modal; `onSubmit` pode lançar ValidationError com campos.
 * @param {import('../../components/modal.js').Modal} modal
 * @param {{ title: string, eyebrow?: string, fields: FieldDef[], submitLabel: string, onSubmit: (values: Record<string,any>) => Promise<void>, note?: string }} o
 */
export function openForm(modal, { title, eyebrow, fields, submitLabel, onSubmit, note }) {
  const alert = h('div', { class: 'alert alert--error', role: 'alert', hidden: true });
  const form = h('form', { class: 'form-grid form-grid--2', novalidate: true }, fields.map(field), alert,
    note ? h('p', { class: 'notice span-2' }, icon('i-info'), h('span', null, note)) : null,
    h('div', { class: 'admin-actions span-2' },
      h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => modal.close() }, 'Cancelar'),
      h('button', { class: 'btn', type: 'submit' }, submitLabel)));
  alert.classList.add('span-2');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    for (const def of fields) {
      const el = /** @type {any} */ (form.elements.namedItem(def.name));
      values[def.name] = def.type === 'checkbox' ? el.checked : el.value;
    }
    qsa('[data-error-for]', form).forEach((el) => { el.textContent = ''; });
    qsa('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    alert.hidden = true;
    try {
      await onSubmit(values);
      modal.close();
    } catch (err) {
      if (err instanceof ValidationError) {
        for (const [name, msg] of Object.entries(err.fields ?? {})) {
          const slot = qs(`[data-error-for="${name}"]`, form);
          if (slot) slot.textContent = msg;
          /** @type {any} */ (form.elements.namedItem(name))?.setAttribute?.('aria-invalid', 'true');
        }
        alert.hidden = false;
        alert.textContent = err.message;
        /** @type {any} */ (qs('[aria-invalid="true"]', form) ?? alert)?.focus?.();
      } else {
        alert.hidden = false;
        alert.textContent = err?.message ?? 'Não foi possível salvar.';
      }
    }
  });

  modal.dialog.setAttribute('aria-labelledby', 'admin-form-title');
  modal.dialog.replaceChildren(h('div', { class: 'modal__paper modal__paper--wide' },
    h('button', { class: 'icon-btn modal__close', type: 'button', 'aria-label': 'Fechar', onclick: () => modal.close() }, icon('i-close')),
    h('header', { class: 'modal__head' }, eyebrow ? h('span', { class: 'eyebrow' }, eyebrow) : null, h('h2', { id: 'admin-form-title' }, title)),
    form));
  modal.open();
  qs('input, select, textarea', form)?.focus();
}

/** Campo de busca com atraso (debounce). */
export function searchBox(value, onChange, label = 'Pesquisar') {
  let t = 0;
  const input = h('input', { class: 'input', type: 'search', value, placeholder: label, 'aria-label': label });
  input.addEventListener('input', () => { clearTimeout(t); t = window.setTimeout(() => onChange(input.value), 180); });
  return h('div', { class: 'search' }, icon('i-search'), input);
}

/** Grupo de filtros (chips). */
export function filterChips(options, current, onChange, label) {
  return h('div', { class: 'chips', role: 'group', 'aria-label': label },
    options.map(([value, text]) => h('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(value === current), onclick: () => onChange(value),
    }, text)));
}
