// Limpeza pedida pelo usuário (30/11/2026): séries antigas de abdominal e prancha tinham tempos
// absurdos (cronômetro esquecido) e estragavam a referência "última / melhor". Fica só o último
// treino com cada um; o resto é apagado uma única vez. Treinos depois da data de corte não são tocados.
import { getState, commitDirect } from './store';

export const FINISHER_CLEANUP_CUTOFF = '2026-11-30';

const FAMILY: Record<string, 'abs' | 'plank'> = {
  exercise_finisher_abs: 'abs', home_ex_abdominal: 'abs',
  exercise_finisher_plank: 'plank', home_ex_prancha: 'plank',
};
const familyOf = (s: any): 'abs' | 'plank' | null =>
  s.finisher_key === 'abs' || s.finisher_key === 'plank' ? s.finisher_key : FAMILY[s.exercise_id] || null;

/** IDs (apenas séries locais) que a limpeza apagaria neste documento. */
export function finisherCleanupIds(doc: any, cutoff = FINISHER_CLEANUP_CUTOFF): string[] {
  const sessions = new Map([...(doc.base?.entities?.sessions || []), ...doc.overlay.sessions].map((s: any) => [s.id, s]));
  const all = [...(doc.base?.entities?.sets || []), ...doc.overlay.sets];
  const old = (s: any) => s && s.status !== 'in_progress' && String(s.date || '') <= cutoff;
  const order = (s: any) => `${s.date || ''}|${s.finished_at || s.started_at || ''}`;
  const keep: Record<string, string | null> = { abs: null, plank: null };
  for (const fam of ['abs', 'plank'] as const) {
    let best: any = null;
    for (const r of all) {
      if (familyOf(r) !== fam) continue;
      const s = sessions.get(r.session_id);
      if (old(s) && (!best || order(s) > order(best))) best = s;
    }
    keep[fam] = best?.id || null;
  }
  return doc.overlay.sets.filter((r: any) => {
    const fam = familyOf(r); if (!fam) return false;
    const s = sessions.get(r.session_id);
    return old(s) && r.session_id !== keep[fam];
  }).map((r: any) => r.id);
}

/** Roda a limpeza se ainda houver algo a apagar. Guarda os IDs para a planilha não trazê-los de volta. */
export async function runFinisherCleanup(): Promise<number> {
  const doc = getState().doc;
  if (!doc) return 0;
  const ids = finisherCleanupIds(doc);
  if (!ids.length) return 0;
  const gone = new Set(ids);
  await commitDirect(d => {
    d.overlay.sets = d.overlay.sets.filter((r: any) => !gone.has(r.id));
    d.settings.deleted_set_ids = [...new Set([...(d.settings.deleted_set_ids || []), ...ids])];
  }, { preservePrevious: true });
  return ids.length;
}
