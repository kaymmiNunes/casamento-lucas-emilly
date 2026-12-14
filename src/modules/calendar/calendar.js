/** "Adicionar à agenda" (.ics). @module modules/calendar */
import { qsa } from '../../utils/dom.js';
import { buildIcs } from '../../utils/ics.js';
import { downloadFile } from '../../utils/download.js';
import { toast } from '../../components/toast.js';
import { coupleNames } from '../content/content.js';

/** @param {any} wedding */
export function initCalendar(wedding) {
  const { ceremony, reception } = wedding;
  const ics = () => buildIcs({
    uid: `casamento-${ceremony.startsAt}@convite`,
    title: coupleNames(wedding.couple) ? `Casamento de ${coupleNames(wedding.couple)}` : 'Nosso casamento',
    start: ceremony.startsAt,
    location: `${ceremony.venue}, ${ceremony.address}, ${ceremony.city}`,
    description: `${ceremony.label} às ${ceremony.timeLabel}. ${reception.label}: ${reception.venue}, ${reception.address} (${reception.timeLabel.toLowerCase()}).`,
    url: location.origin + location.pathname,
  });
  qsa('[data-add-calendar]').forEach((btn) => btn.addEventListener('click', () => {
    downloadFile('casamento-01-05-2027.ics', ics(), 'text/calendar;charset=utf-8');
    toast('Arquivo de agenda gerado. Abra-o para salvar o evento.', { icon: 'i-calendar' });
  }));
}
