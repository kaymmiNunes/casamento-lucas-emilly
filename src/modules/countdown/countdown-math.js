/** Cálculo puro da contagem regressiva. @module modules/countdown/countdown-math */

/**
 * @param {number} targetMs @param {number} nowMs
 * @returns {{ phase: 'before'|'today'|'after', days:number, hours:number, minutes:number, seconds:number, totalSeconds:number }}
 */
export function countdownParts(targetMs, nowMs) {
  const diff = Math.floor((targetMs - nowMs) / 1000);
  // "today": nas horas finais do próprio dia do evento; "after": evento já iniciado.
  if (diff <= 0) {
    return { phase: diff > -12 * 3600 ? 'today' : 'after', days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
  }
  return {
    phase: 'before',
    days: Math.floor(diff / 86400),
    hours: Math.floor((diff % 86400) / 3600),
    minutes: Math.floor((diff % 3600) / 60),
    seconds: diff % 60,
    totalSeconds: diff,
  };
}

/** Frase acessível ("Faltam 139 dias, 4 horas e 3 minutos"). */
export function countdownSentence(p) {
  if (p.phase === 'today') return 'É hoje! A cerimônia está começando.';
  if (p.phase === 'after') return 'O grande dia já aconteceu. Obrigado por celebrar conosco!';
  const parts = [
    p.days && `${p.days} ${p.days === 1 ? 'dia' : 'dias'}`,
    p.hours && `${p.hours} ${p.hours === 1 ? 'hora' : 'horas'}`,
    `${p.minutes} ${p.minutes === 1 ? 'minuto' : 'minutos'}`,
  ].filter(Boolean);
  const last = parts.pop();
  return `Faltam ${parts.length ? parts.join(', ') + ' e ' : ''}${last} para o casamento.`;
}
