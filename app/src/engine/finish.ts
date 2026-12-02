// Treino esquecido em andamento: detectar, sugerir o horário real de término e concluir nesse horário.
// Funções puras (sem gravação), usadas pela tela do treino e pela abertura do app.

/** Sem registrar nada por este tempo, o treino aparece como "parado" e o app pergunta se acabou. */
export const STALE_MS = 40 * 60000;
/** Parado por tanto tempo (e com séries salvas), o treino é concluído sozinho no horário da última série. */
export const AUTO_FINISH_MS = 5 * 3600000;
/** Margem depois da última série para guardar as coisas e sair. */
export const END_MARGIN_MS = 60000;
/** Um trecho de prancha maior que isto é cronômetro esquecido, não prancha de verdade. */
export const PLANK_FORGOTTEN_MS = 10 * 60000;
/** Na tela de concluir, a partir desta folga desde a última série o padrão passa a ser "terminei na última série". */
export const LATE_FINISH_MS = 10 * 60000;

const ts = (x: any) => { const t = Date.parse(x || ''); return Number.isFinite(t) ? t : null; };

/** Horário da última série registrada neste treino (ou null). */
export function lastSetAt(session: any, sets: any[]): number | null {
  let m: number | null = null;
  for (const s of sets) if (s.session_id === session.id) { const t = ts(s.recorded_at); if (t !== null && (m === null || t > m)) m = t; }
  return m;
}

/** Último sinal de uso do treino: última série, prancha iniciada ou o próprio início. */
export function lastActivityAt(session: any, sets: any[]): number | null {
  const all = [lastSetAt(session, sets), ts(session.finisher_plank_started_at), ts(session.started_at || session.clock_started_at)].filter((x): x is number => x !== null);
  return all.length ? Math.max(...all) : null;
}

/**
 * Horário sugerido para o fim: um minuto depois da última série, nunca antes do início
 * e nunca no futuro. Se a prancha foi ligada depois da última série, o fim fica no início
 * da prancha (o trecho esquecido não é salvo).
 */
export function suggestedEnd(session: any, sets: any[], now = Date.now()): number {
  const start = ts(session.started_at || session.clock_started_at) ?? now;
  const last = lastSetAt(session, sets);
  const plankAt = ts(session.finisher_plank_started_at);
  let end = last !== null ? last + END_MARGIN_MS : start;
  if (plankAt !== null && plankAt > (last ?? -Infinity)) end = plankAt;
  return Math.min(now, Math.max(start, end));
}

export type Stale = { idleMs: number; lastAt: number; lastSet: number | null; end: number; stale: boolean; auto: boolean };

/** Situação do treino em andamento: parado há quanto tempo e qual fim sugerir. */
export function staleInfo(session: any, sets: any[], now = Date.now()): Stale | null {
  if (!session || session.status !== 'in_progress') return null;
  const lastAt = lastActivityAt(session, sets);
  if (lastAt === null) return null;
  const idleMs = Math.max(0, now - lastAt), lastSet = lastSetAt(session, sets);
  return { idleMs, lastAt, lastSet, end: suggestedEnd(session, sets, now), stale: idleMs >= STALE_MS, auto: lastSet !== null && idleMs >= AUTO_FINISH_MS };
}

/** Converte "HH:MM" no dia certo entre o início do treino e agora (treino que virou a noite cai no dia seguinte). */
export function endFromClock(hhmm: string, session: any, now = Date.now()): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error('Informe o horário no formato HH:MM.');
  const start = ts(session.started_at || session.clock_started_at);
  if (start === null) throw new Error('Treino sem horário de início.');
  const d = new Date(start); d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  let t = d.getTime();
  if (t < start - 60000) t += 86400000; // passou da meia-noite
  if (t < start - 60000) throw new Error('O fim não pode ser antes do início do treino.');
  if (t > now + 60000) throw new Error('O fim não pode ser depois de agora.');
  return Math.min(now, Math.max(start, t));
}

/** Duração em minutos se o treino terminar em `end` (desconta pausas até lá). */
export function durationAt(session: any, end: number): number | null {
  const start = ts(session.started_at || session.clock_started_at);
  if (start === null) return null;
  const pausedAt = ts(session.clock_paused_at);
  const paused = (session.clock_paused_ms || 0) + (pausedAt !== null && pausedAt < end ? end - pausedAt : 0);
  return Math.max(0, Math.round((end - start - paused) / 60000));
}

/** "2 h 15 min", "40 min". */
export function idleText(ms: number) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60), r = min % 60;
  if (h >= 24) { const d = Math.floor(h / 24); return d === 1 ? '1 dia' : `${d} dias`; }
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${min} min`;
}
