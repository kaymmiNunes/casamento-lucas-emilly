/**
 * Dados do casamento — FONTE ÚNICA DE VERDADE.
 *
 * Todas as informações exibidas no portal vêm deste arquivo. Para atualizar
 * textos, datas, locais ou placeholders, altere somente aqui.
 *
 * Convenção:
 *   - `null` significa "informação ainda não fornecida pelo cliente". A interface
 *     exibe um placeholder elegante e identificado.
 *   - Campos marcados como OFICIAL foram fornecidos pelo cliente e não devem ser
 *     alterados sem autorização.
 *
 * @module config/wedding
 */
import { deepFreeze } from '../utils/object.js';

/** @typedef {{ name: string|null }} Partner */

export const wedding = deepFreeze({
  meta: {
    title: 'Lucas & Emilly · 01.05.2027',
    description: 'Convite digital do casamento de Lucas Diniz e Emilly Fernandes — 01 de maio de 2027, em Esperança, Paraíba.',
    themeColor: '#86264e',
  },

  couple: {
    /** OFICIAL — nomes fornecidos pelo cliente (13/12/2026). `name` = como aparece em destaque. */
    partners: [
      { name: 'Lucas', fullName: 'Lucas Diniz' },
      { name: 'Emilly', fullName: 'Emilly Fernandes' },
    ],
    /**
     * Iniciais na ordem do monograma fornecido pelo cliente: E & L.
     * A arte original é mantida em assets/images/monogram-original.webp.
     */
    monogramInitials: ['E', 'L'],
    signature: 'Lucas & Emilly',
    /** Apresentação curta do casal (opcional). */
    intro: 'Em breve, os noivos contarão um pouco sobre quem são e sobre a alegria de celebrar este momento com vocês.',
  },

  /** OFICIAL — cerimônia religiosa. */
  ceremony: {
    label: 'Cerimônia religiosa',
    startsAt: '2027-05-01T16:30:00-03:00',
    dateLabel: 'Sábado, 01 de maio de 2027',
    timeLabel: '16h30',
    venue: 'Capela Nossa Senhora das Graças',
    address: 'Rua Barão do Rio Branco',
    city: 'Esperança – PB',
    mapsQuery: 'Capela Nossa Senhora das Graças, Rua Barão do Rio Branco, Esperança - PB',
  },

  /** OFICIAL — recepção. A cidade não foi informada no endereço; exibida como "a confirmar". */
  reception: {
    label: 'Recepção',
    timeLabel: 'Após a cerimônia',
    venue: 'Privê',
    address: 'Rua Juscelino Kubitschek, 143',
    city: null,
    cityNote: null,
    mapsQuery: 'Privê, Rua Juscelino Kubitschek, 143',
  },

  /** OFICIAL — confirmação de presença. */
  rsvp: {
    deadlineLabel: '04 de fevereiro de 2027',
    deadlineDate: '2027-02-04',
    /** Encerra ao final de 04/02/2027, horário de Brasília (UTC−3). */
    closesAt: '2027-02-05T00:00:00-03:00',
    expectedGuests: 100,
    distribution: 'link-unico',
    /** Política de acompanhantes ainda não definida — limite apenas demonstrativo. */
    maxFamilyMembers: 10,
  },

  /** OFICIAL — versículo. */
  verse: {
    text: 'Para que todos vejam, e saibam, e considerem, e juntamente entendam que a mão do Senhor fez isso, e o Santo de Israel o criou.',
    reference: 'Isaías 41:20',
  },

  /**
   * OFICIAL — música. Gravação fornecida pelo cliente, otimizada para a web.
   * Confirme a autorização de uso antes de publicar o convite.
   */
  music: {
    title: "Can't Help Falling in Love",
    artist: 'Elvis Presley',
    src: 'assets/audio/cant-help-falling-in-love.mp3',
    type: 'audio/mpeg',
    referenceUrl: 'https://www.youtube.com/watch?v=vGJTaP6anOU',
    startAfterEnvelope: true,
    volume: 0.30,
    fadeInMs: 650,
    fadeOutMs: 900,
  },

  /** PLACEHOLDER — história ainda não fornecida. */
  story: {
    isPlaceholder: true,
    intro: 'Este espaço será dedicado às memórias, aos encontros e aos momentos que os trouxeram até aqui.',
    milestones: [
      { date: 'Data a definir', title: 'O começo', text: 'Em breve, os noivos compartilharão este capítulo de sua trajetória.' },
      { date: 'Data a definir', title: 'Um caminho a dois', text: 'Em breve, os noivos compartilharão este capítulo de sua trajetória.' },
      { date: '01 · 05 · 2027', title: 'O grande dia', text: 'O capítulo que vamos escrever juntos — e com vocês.' },
    ],
    closing: 'Uma vida inteira pela frente.',
  },

  /**
   * PLACEHOLDER — fotografias ainda não fornecidas.
   * Formato de cada foto (ver README > Fotografias):
   * { src: 'assets/images/gallery/01.jpg', avif?: '...avif', webp?: '...webp',
   *   width: 1200, height: 1500, alt: 'Descrição da foto', caption?: '...' }
   */
  gallery: {
    photos: [],
    placeholderCount: 0,
    couplePortrait: null,
  },

  /** PLACEHOLDER — orientações ainda não fornecidas (`text: null`). */
  guidance: [
    { id: 'traje', icon: 'i-dress', title: 'Traje', text: null },
    { id: 'acompanhantes', icon: 'i-users', title: 'Acompanhantes', text: null },
    { id: 'criancas', icon: 'i-child', title: 'Crianças', text: null },
    { id: 'chegada', icon: 'i-car', title: 'Como chegar', text: 'Os links “Como chegar” abrem a rota no Google Maps a partir da sua localização.' },
  ],

  /** PLACEHOLDER — mensagem de agradecimento definitiva ainda não fornecida. */
  thanks: {
    isPlaceholder: true,
    title: 'Até o nosso grande dia!',
    message: 'Obrigado por fazer parte deste momento tão especial.',
  },

  gifts: {
    /** Catálogo demonstrativo carregado na primeira visita. */
    catalogUrl: 'data/gifts.json',
    intro: 'Sua presença é o nosso maior presente. Agradecemos todo o carinho neste momento tão especial.',
    /** Forma de pagamento ainda NÃO definida. */
    paymentMethod: null,
  },
});
