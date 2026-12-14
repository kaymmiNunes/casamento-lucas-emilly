/** Configurações da conta e dos dados de demonstração. @module modules/admin/views/settings */
import { h, icon } from '../../../utils/dom.js';
import { formatDateTime } from '../../../utils/format.js';
import { downloadFile, fileStamp } from '../../../utils/download.js';
import { viewHead, actionButton } from '../ui.js';
import { toast } from '../../../components/toast.js';

const KEYS = ['rsvps', 'guests', 'gifts', 'selections'];
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/** Valida a estrutura de um backup antes de importar (nunca confie no arquivo). */
export function validateBackup(json) {
  if (!json || typeof json !== 'object' || json.app !== 'convite-casamento' || typeof json.data !== 'object') return 'Arquivo não reconhecido como backup deste convite.';
  for (const k of KEYS) {
    const list = json.data[k];
    if (!Array.isArray(list)) return `Seção "${k}" ausente ou inválida.`;
    if (list.length > 5000) return `Seção "${k}" excede o limite de registros.`;
    if (!list.every((r) => r && typeof r === 'object' && typeof r.id === 'string' && r.id.length <= 64)) return `Registros inválidos em "${k}".`;
  }
  return null;
}

/** @param {any} ctx */
export async function settingsView(ctx) {
  const { services, app } = ctx;
  const session = services.auth.getSession();

  const exportBackup = async () => {
    const data = Object.fromEntries(await Promise.all(KEYS.map(async (k) => [k, await services[k].list()])));
    downloadFile(`backup-convite_${fileStamp()}.json`, JSON.stringify({ app: 'convite-casamento', version: app.version, exportedAt: new Date().toISOString(), data }, null, 2), 'application/json');
    toast('Backup exportado. Guarde o arquivo em local seguro: ele contém dados pessoais.', { icon: 'i-download' });
  };

  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', id: 'backup-file' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) { toast('Arquivo grande demais para um backup deste convite.', { icon: 'i-info' }); return; }
    let json;
    try { json = JSON.parse(await file.text()); } catch { toast('Arquivo JSON inválido.', { icon: 'i-info' }); return; }
    const problem = validateBackup(json);
    if (problem) { toast(problem, { icon: 'i-info' }); return; }
    if (!(await ctx.confirm({ title: 'Importar backup?', message: 'Os dados atuais deste navegador serão substituídos pelos do arquivo.', confirmLabel: 'Importar' }))) return;
    for (const k of KEYS) await services[k].replaceAll(json.data[k]);
    toast('Backup importado.');
  });

  const clearAll = async () => {
    if (!(await ctx.confirm({ title: 'Apagar todos os registros locais?', message: 'Confirmações, convidados, presentes e registros deste navegador serão apagados.', confirmLabel: 'Apagar tudo', danger: true }))) return;
    services.store.clear();
    services.store.write('meta', { migratedV4: true }); // não reimporta registros da v4
    toast('Registros locais apagados.', { icon: 'i-trash' });
    ctx.rerender();
  };

  const row = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value));

  return h('section', { class: 'view' },
    viewHead('Configurações', 'Conta, sessão e dados.'),
    h('div', { class: 'admin-grid-2' },
      h('section', { class: 'panel' },
        h('h2', { class: 'panel__title' }, 'Conta'),
        h('dl', { class: 'summary summary--left' },
          row('Usuário', session?.user.name ?? '—'),
          row('Sessão iniciada', formatDateTime(session?.startedAt)),
          row('Autenticação', services.auth.isSecure ? 'Segura (servidor)' : 'Acesso local — sem senha'),
          row('Armazenamento', services.mode === 'remote' ? 'Banco de dados compartilhado' : services.store.persistent ? 'Este navegador (localStorage)' : 'Memória temporária')),
        h('div', { class: 'admin-actions', style: { 'margin-top': '1rem' } }, actionButton('Sair', 'i-logout', ctx.signOut))),
      h('section', { class: 'panel' },
        h('h2', { class: 'panel__title' }, 'Dados'),
        h('p', { class: 'muted small' }, services.mode === 'remote' ? 'Exporte os registros e guarde o arquivo em local seguro.' : 'Os registros locais ficam somente neste navegador. Não insira dados pessoais reais.'),
        h('div', { class: 'admin-actions admin-actions--stack' },
          actionButton('Exportar backup (JSON)', 'i-download', exportBackup),
          services.mode === 'local' ? h('label', { class: 'btn btn--ghost btn--sm', for: 'backup-file' }, icon('i-upload'), 'Importar backup') : null, services.mode === 'local' ? fileInput : null,
          services.mode === 'local' ? actionButton('Apagar registros locais', 'i-trash', clearAll, 'btn--danger btn--sm') : null),
        h('h3', { class: 'panel__subtitle' }, 'Privacidade (LGPD)'),
        h('ul', { class: 'bullets' },
          h('li', null, 'Coletamos apenas nome, resposta, familiares e, opcionalmente, um contato e uma mensagem.'),
          h('li', null, 'O convidado autoriza o uso dos dados exclusivamente para o casamento.'),
          h('li', null, 'Exclua os registros após o evento ou quando solicitado pelo convidado.'),
          h('li', null, 'Arquivos exportados contêm dados pessoais: compartilhe com cuidado.')))));
}
