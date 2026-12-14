/**
 * Formulário de confirmação de presença.
 * Estados: aberto → (erro | duplicidade) → confirmado (com edição) | encerrado.
 * @module modules/rsvp/rsvp-form
 */
import { h, icon, qs, qsa, announce } from '../../utils/dom.js';
import { now, isSimulated } from '../../utils/clock.js';
import { formatDateTime } from '../../utils/format.js';
import { validateRsvp, isRsvpOpen, ATTENDANCE } from './rsvp-rules.js';
import { DuplicateRsvpError } from '../../services/repositories/rsvp-repository.js';
import { StorageError } from '../../services/storage/local-store.js';
import { toast } from '../../components/toast.js';

let fieldSeq = 0;

/**
 * @param {{ root: HTMLElement|null, rules: any, services: import('../../services/data-source.js').Services, demo: boolean }} opts
 */
export function initRsvp({ root, rules, services, demo }) {
  if (!root) return;
  const { rsvps, device } = services;
  const deadlineEl = qs('[data-rsvp-deadline]');
  if (deadlineEl) { deadlineEl.textContent = rules.deadlineLabel; deadlineEl.setAttribute('datetime', rules.deadlineDate); }

  const open = () => isRsvpOpen(now(), rules.closesAt);
  /** Cancela listeners globais do formulário anterior a cada nova renderização. */
  let formAbort = new AbortController();

  async function start() {
    if (!open()) return renderClosed();
    const mine = device.rsvpId ? await rsvps.get(device.rsvpId) : null;
    if (mine) renderDone(mine, { returning: true });
    else renderForm();
  }

  function renderClosed() {
    root.replaceChildren(h('div', { class: 'success-card' },
      h('div', { class: 'success-card__seal' }, icon('i-clock')),
      h('h3', null, 'Confirmações encerradas'),
      h('p', { class: 'muted' }, `O prazo para confirmar presença terminou em ${rules.deadlineLabel}. Em caso de dúvidas, fale diretamente com os noivos.`),
      isSimulated() ? h('p', { class: 'notice notice--center' }, icon('i-info'), 'Data simulada pelo parâmetro ?agora= (modo demonstrativo).') : null));
  }

  /** @param {any} record @param {{ returning?: boolean }} [o] */
  function renderDone(record, { returning = false } = {}) {
    const going = record.attendance === 'yes';
    const rows = [
      ['Nome', record.name],
      ['Resposta', going ? 'Estarei presente' : 'Não poderei comparecer'],
      going ? ['Pessoas', String(record.partySize)] : null,
      record.members?.length ? ['Familiares', record.members.join(', ')] : null,
      ['Registrada em', formatDateTime(record.updatedAt)],
    ].filter(Boolean);
    root.replaceChildren(h('div', { class: 'success-card', tabindex: '-1' },
      h('div', { class: 'success-card__seal' }, icon(going ? 'i-heart' : 'i-envelope')),
      h('h3', null, returning ? 'Sua resposta já está conosco' : going ? 'Presença confirmada!' : 'Resposta registrada'),
      h('p', { class: 'muted' }, going ? 'Que alegria! Mal podemos esperar para celebrar com você.' : 'Sentiremos sua falta. Obrigado por nos avisar com carinho.'),
      h('dl', { class: 'summary' }, rows.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
      open() ? h('button', { class: 'btn btn--ghost', type: 'button', style: { 'margin-top': '1.5rem' }, onclick: () => renderForm(record) }, icon('i-edit'), 'Alterar minha resposta') : null,
      demo ? h('p', { class: 'notice notice--center' }, icon('i-info'), 'Registro salvo apenas neste navegador; não foi enviado aos noivos.') : null));
    const card = qs('.success-card', root);
    if (!returning) { card?.focus(); announce(going ? 'Presença confirmada.' : 'Resposta registrada.'); }
  }

  /** @param {any} [editing] registro existente em edição */
  function renderForm(editing) {
    formAbort.abort();
    formAbort = new AbortController();
    const id = (n) => `rsvp-${n}-${++fieldSeq}`;
    const ids = { name: id('name'), contact: id('contact'), message: id('message'), consent: id('consent'), members: id('members') };
    const errorEl = (field) => h('p', { class: 'field-error', id: `${ids[field] ?? field}-error`, 'data-error-for': field });

    const memberList = h('div', { class: 'member-list', id: ids.members });
    const memberCount = h('span', { class: 'counter', 'aria-live': 'polite' });
    const addMemberBtn = h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => addMember('', true) }, icon('i-plus'), 'Adicionar familiar');

    const updateMembers = () => {
      const n = qsa('input', memberList).length;
      memberCount.textContent = `${n} de ${rules.maxFamilyMembers}`;
      addMemberBtn.disabled = n >= rules.maxFamilyMembers;
    };
    const addMember = (value = '', focus = false) => {
      if (qsa('input', memberList).length >= rules.maxFamilyMembers) return;
      const n = qsa('input', memberList).length + 1;
      const input = h('input', { class: 'input', type: 'text', maxlength: '100', autocomplete: 'off', 'aria-label': `Nome do familiar ${n}`, value, 'data-member': '' });
      const row = h('div', { class: 'member-row' }, input,
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remover familiar ${n}`, onclick: () => { row.remove(); renumber(); updateMembers(); (qsa('input', memberList).at(-1) ?? addMemberBtn).focus(); } }, icon('i-trash')));
      memberList.append(row);
      updateMembers();
      if (focus) input.focus();
    };
    const renumber = () => qsa('.member-row', memberList).forEach((row, i) => {
      qs('input', row).setAttribute('aria-label', `Nome do familiar ${i + 1}`);
      qs('button', row).setAttribute('aria-label', `Remover familiar ${i + 1}`);
    });

    const choice = (name, value, title, sub, checked) => h('label', { class: 'choice' },
      h('input', { type: 'radio', name, value, checked: checked || null }),
      h('span', { class: 'choice__box' }, h('span', { class: 'choice__text' }, h('strong', null, title), sub ? h('span', null, sub) : null)));

    const messageCounter = h('span', { class: 'counter', id: `${ids.message}-count` });
    const formAlert = h('div', { class: 'alert alert--error', role: 'alert', hidden: true });

    const typeFieldset = h('fieldset', { class: 'field', 'data-type-group': '' },
      h('legend', null, 'Como deseja confirmar?'),
      h('div', { class: 'choices choices--inline' },
        choice('type', 'individual', 'Somente eu', 'Confirmação individual', editing ? editing.type === 'individual' : true),
        choice('type', 'family', 'Eu e minha família', 'Confirmação familiar', editing?.type === 'family')));

    const membersField = h('div', { class: 'field', 'data-members-group': '' },
      h('span', { class: 'label', id: `${ids.members}-label` }, 'Familiares que irão com você'),
      h('span', { class: 'hint' }, 'Informe um nome por campo. Inclua apenas familiares convidados.'),
      memberList,
      h('div', { style: { display: 'flex', 'justify-content': 'space-between', 'align-items': 'center', gap: '1rem' } }, addMemberBtn, memberCount),
      errorEl('members'));
    memberList.setAttribute('role', 'group');
    memberList.setAttribute('aria-labelledby', `${ids.members}-label`);

    const form = h('form', { class: 'form-grid', novalidate: true, 'aria-label': 'Confirmação de presença' },
      editing ? h('p', { class: 'alert alert--info' }, 'Você está alterando a sua resposta.') : null,
      h('div', { class: 'field' },
        h('label', { for: ids.name }, 'Seu nome completo'),
        h('input', { class: 'input', id: ids.name, name: 'name', type: 'text', required: true, maxlength: '100', autocomplete: 'name', autocapitalize: 'words', placeholder: 'Nome e sobrenome', value: editing?.name ?? '', 'aria-describedby': `${ids.name}-error` }),
        errorEl('name')),
      h('fieldset', { class: 'field' },
        h('legend', null, 'Você poderá comparecer?'),
        h('div', { class: 'choices choices--inline' },
          choice('attendance', 'yes', 'Sim, estarei presente', null, editing?.attendance === 'yes'),
          choice('attendance', 'no', 'Infelizmente, não poderei', null, editing?.attendance === 'no')),
        errorEl('attendance')),
      typeFieldset,
      membersField,
      h('div', { class: 'field' },
        h('label', { for: ids.contact }, 'Telefone ou e-mail ', h('span', { class: 'muted' }, '(opcional)')),
        h('input', { class: 'input', id: ids.contact, name: 'contact', type: 'text', inputmode: 'email', maxlength: '120', autocomplete: 'tel', placeholder: '(83) 90000-0000 ou nome@email.com', value: editing?.contact ?? '', 'aria-describedby': `${ids.contact}-hint ${ids.contact}-error` }),
        h('span', { class: 'hint', id: `${ids.contact}-hint` }, 'Usado somente pelos noivos para avisos sobre o casamento.'),
        errorEl('contact')),
      h('div', { class: 'field' },
        h('label', { for: ids.message }, 'Uma mensagem para os noivos ', h('span', { class: 'muted' }, '(opcional)')),
        h('textarea', { class: 'textarea', id: ids.message, name: 'message', maxlength: '500', placeholder: 'Escreva seu carinho…', 'aria-describedby': `${ids.message}-count` }, editing?.message ?? ''),
        messageCounter),
      h('div', { class: 'field' },
        h('label', { class: 'check' },
          h('input', { type: 'checkbox', name: 'consent', id: ids.consent, required: true, checked: editing ? true : null, 'aria-describedby': `${ids.consent}-error` }),
          h('span', null, 'Autorizo o uso destes dados exclusivamente para a organização do casamento. Posso pedir a exclusão a qualquer momento.')),
        h('p', { class: 'field-error', id: `${ids.consent}-error`, 'data-error-for': 'consent' })),
      h('div', { class: 'hp', 'aria-hidden': 'true' }, h('label', null, 'Não preencha', h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' }))),
      formAlert,
      h('button', { class: 'btn btn--block', type: 'submit' }, editing ? 'Salvar alteração' : 'Enviar confirmação'),
      demo ? h('p', { class: 'notice' }, icon('i-info'), h('span', null, 'Os registros ficam apenas neste navegador e não são enviados aos noivos. Não utilize dados pessoais reais.')) : null,
    );

    // Pré-preenche familiares na edição
    (editing?.members ?? []).forEach((m) => addMember(m));
    updateMembers();

    const message = /** @type {HTMLTextAreaElement} */ (qs('textarea', form));
    const updateCounter = () => { messageCounter.textContent = `${message.value.length}/500`; };
    message.addEventListener('input', updateCounter);
    updateCounter();

    const readValues = () => {
      const fd = new FormData(form);
      return {
        name: String(fd.get('name') ?? ''),
        attendance: /** @type {any} */ (fd.get('attendance')),
        type: /** @type {any} */ (fd.get('type')),
        members: qsa('[data-member]', form).map((i) => /** @type {HTMLInputElement} */ (i).value),
        contact: String(fd.get('contact') ?? ''),
        message: String(fd.get('message') ?? ''),
        consent: fd.get('consent') === 'on',
        website: String(fd.get('website') ?? ''),
      };
    };

    const syncVisibility = () => {
      const v = readValues();
      const going = v.attendance === 'yes';
      typeFieldset.hidden = !going;
      membersField.hidden = !(going && v.type === 'family');
      if (!membersField.hidden && !qsa('input', memberList).length) addMember();
    };
    form.addEventListener('change', syncVisibility);
    syncVisibility();

    const showErrors = (errors) => {
      qsa('[data-error-for]', form).forEach((el) => { el.textContent = errors[el.dataset.errorFor] ?? ''; });
      qsa('.input, .textarea', form).forEach((el) => el.removeAttribute('aria-invalid'));
      for (const field of Object.keys(errors)) {
        const input = field === 'members' ? qs('[data-member]', form) : form.elements.namedItem(field);
        if (input instanceof HTMLElement && 'setAttribute' in input) input.setAttribute('aria-invalid', 'true');
      }
      formAlert.hidden = !errors.form;
      formAlert.textContent = errors.form ?? '';
    };

    // Validação ao sair do campo. Para evitar que a mensagem de erro desloque o
    // layout entre o toque e o clique seguinte (clique "errando" o alvo), a
    // atualização espera o ponteiro ser solto. Enquanto digita, erros resolvidos somem.
    let pointerActive = false;
    let pendingCheck = null;
    form.addEventListener('pointerdown', () => { pointerActive = true; }, true);
    document.addEventListener('pointerup', () => {
      if (!pointerActive) return;
      pointerActive = false;
      setTimeout(() => { pendingCheck?.(); pendingCheck = null; }, 0);
    }, { capture: true, signal: formAbort.signal });
    const fieldErrors = () => { const res = validateRsvp({ ...readValues(), consent: true }, rules); return 'errors' in res ? res.errors : {}; };
    const paintField = (t, onlyClear) => {
      const slot = qs(`[data-error-for="${t.name}"]`, form);
      if (!slot) return;
      const msg = fieldErrors()[t.name] ?? '';
      if (onlyClear && msg) return;
      slot.textContent = msg;
      t.toggleAttribute('aria-invalid', Boolean(msg));
      if (!msg) t.removeAttribute('aria-invalid');
    };
    form.addEventListener('input', (e) => {
      const t = /** @type {HTMLInputElement} */ (e.target);
      if (t.name && t.getAttribute('aria-invalid')) paintField(t, true);
    });
    form.addEventListener('focusout', (e) => {
      const t = /** @type {HTMLInputElement} */ (e.target);
      if (!t.name || !t.value || t.type === 'radio' || t.type === 'checkbox') return;
      const run = () => paintField(t, false);
      if (pointerActive) pendingCheck = run; else run();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!open()) { renderClosed(); return; }
      const res = /** @type {any} */ (validateRsvp(readValues(), rules));
      if (!res.ok) {
        showErrors(res.errors);
        const firstKey = Object.keys(res.errors)[0];
        const target = firstKey === 'members' ? qs('[data-member]', form) ?? addMemberBtn : form.elements.namedItem(firstKey);
        (target instanceof RadioNodeList ? target[0] : target)?.focus?.();
        announce('Há campos que precisam de atenção.');
        return;
      }
      showErrors({});
      const submit = qs('button[type="submit"]', form);
      submit.classList.add('is-loading'); submit.setAttribute('disabled', '');
      try {
        const record = editing ? await rsvps.replace(editing.id, res.value) : await rsvps.create(res.value);
        try { device.rsvpId = record.id; } catch { /* resposta já registrada no servidor */ }
        renderDone(record);
        toast(record.attendance === 'yes' ? 'Presença confirmada. Obrigado!' : 'Resposta registrada. Obrigado por avisar!', { icon: 'i-heart' });
      } catch (err) {
        submit.classList.remove('is-loading'); submit.removeAttribute('disabled');
        if (err instanceof DuplicateRsvpError) return handleDuplicate(err.existing, res.value, form);
        showErrors({ form: err instanceof StorageError || err?.name === 'ValidationError' ? err.message : 'Não foi possível registrar agora. Tente novamente em instantes.' });
      }
    });

    root.replaceChildren(form);
    if (editing) qs('input', form)?.focus();
  }

  /** Mesmo nome já confirmado: só permite atualizar se a resposta foi criada neste aparelho. */
  function handleDuplicate(existing, value, form) {
    qs('[data-duplicate]', form)?.remove();
    const ownsIt = device.rsvpId === existing.id;
    const box = h('div', { class: 'alert alert--warn', role: 'alert', 'data-duplicate': '' },
      h('p', null, `Já existe uma resposta em nome de ${existing.name} (${ATTENDANCE[existing.attendance]?.toLowerCase() ?? 'registrada'} em ${formatDateTime(existing.updatedAt)}).`),
      ownsIt
        ? h('button', { class: 'btn btn--sm', type: 'button', style: { 'margin-top': '.75rem' }, onclick: async () => {
          const record = await rsvps.replace(existing.id, value);
          renderDone(record);
        } }, 'Atualizar minha resposta')
        : h('p', { style: { 'margin-top': '.5rem' } }, 'Se foi você em outro aparelho, fale com os noivos para alterar. Se for outra pessoa com o mesmo nome, inclua um sobrenome a mais.'));
    qs('button[type="submit"]', form).before(box);
    box.focus?.();
  }

  start().catch(() => { root.replaceChildren(h('p', { class:'alert alert--error', role:'alert' }, 'Não foi possível carregar as confirmações. Recarregue a página para tentar novamente.')); });
  // Reavalia o prazo periodicamente (ex.: convite aberto na virada do último dia).
  setInterval(() => { if (!open() && !qs('.success-card', root)) renderClosed(); }, 60_000);
}
