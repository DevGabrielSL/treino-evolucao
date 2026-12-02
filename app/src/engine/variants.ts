// Variações do mesmo exercício durante o treino: trocar "barra V" por "corda", "halter" por "polia"...
// O histórico e a última carga continuam separados por variação (cargas diferentes não se comparam).
import { perform } from './store';
import { makeId } from '../legacy/store.js';
import { catalogItems } from '../legacy/principal_presets.js';
import { classifyExercise } from '../legacy/balanced_coach.js';
import { loadUnits } from '../legacy/principal_unit.js';
import { homeCatalog } from './home';
import { ensureCatalog } from './workout';
import { familyKey, familyName, variantLabel, foldName } from './names';

export type VariantOption = {
  key: string; label: string; unit: string; mine: boolean; current: boolean;
  variantId: string; item?: any; last?: { load: number; reps: number; date: string } | null;
};

/** Sugestões rápidas para montar uma variação nova. */
export const VARIANT_HINTS = ['Halteres', 'Halter · unilateral', 'Barra reta', 'Barra W', 'Polia · barra V', 'Polia · corda', 'Polia · barra reta', 'Polia · unilateral', 'Máquina', 'Máquina com anilhas', 'Smith', 'Anilha'];

const slotOf = (session: any, id: string): string[] => [id, ...(session.prior_planned_variants?.[id] || [])];
const occupiedElsewhere = (session: any, current: string) =>
  new Set<string>((session.planned_variant_ids || []).filter((id: string) => id !== current).flatMap((id: string) => slotOf(session, id)));

function lastWork(model: any, variantId: string) {
  const done = new Set(model.entities.sessions.filter((s: any) => s.status === 'completed').map((s: any) => s.id));
  const r = model.sets.filter((s: any) => s.variant_id === variantId && done.has(s.session_id) && s.set_type === 'effective' && Number.isFinite(s.load_value) && Number.isInteger(s.repetitions))
    .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)) || (a.set_number || 0) - (b.set_number || 0)).at(-1);
  return r ? { load: r.load_value, reps: r.repetitions, date: r.date } : null;
}

/** Todas as variações da família do exercício atual: as suas (com histórico) e as do catálogo. */
export function variantOptions(model: any, session: any, current: string): VariantOption[] {
  const v = model.variantMap.get(current), ex = model.exerciseMap.get(v?.exercise_id);
  if (!v || !ex) return [];
  const key = familyKey(ex.name, v.equipment_or_variation);
  const busy = occupiedElsewhere(session, current);
  const byLabel = new Map<string, VariantOption>();
  const score = (o: VariantOption) => (o.current ? 4 : 0) + (o.last ? 2 : 0) + (model.variantMap.get(o.variantId)?.unit_confirmed === true ? 1 : 0);
  for (const x of model.entities.exercise_variants) {
    const e = model.exerciseMap.get(x.exercise_id);
    if (!e || busy.has(x.id) || familyKey(e.name, x.equipment_or_variation) !== key) continue;
    const label = variantLabel(e.name, x.equipment_or_variation);
    const known = x.unit_confirmed === true && loadUnits.includes(x.unit);
    const o: VariantOption = { key: x.id, label, unit: known || x.unit === 'segundos' ? x.unit : 'a confirmar', mine: true, current: x.id === current, variantId: x.id, last: lastWork(model, x.id) };
    // Mesma variação com unidades diferentes aparece separada; cópias sem uso da mesma unidade, não.
    const k = foldName(label) + '|' + o.unit;
    const old = byLabel.get(k);
    if (!old || score(o) > score(old)) byLabel.set(k, o);
  }
  // A cópia "a confirmar" some quando a mesma variação já tem unidade confirmada (a não ser que seja a atual).
  const confirmedLabels = new Set([...byLabel.values()].filter(o => o.unit !== 'a confirmar').map(o => foldName(o.label)));
  const mine = [...byLabel.values()].filter(o => o.current || o.unit !== 'a confirmar' || !confirmedLabels.has(foldName(o.label)));
  const mineLabels = new Set(mine.map(o => foldName(o.label)));
  const known = new Set(model.entities.exercise_variants.map((x: any) => x.id));
  const catalog: VariantOption[] = [];
  for (const i of [...catalogItems(), ...homeCatalog(model.entities)]) {
    if (known.has(i.variant_id) || busy.has(i.variant_id) || familyKey(i.name, i.equipment) !== key) continue;
    const label = variantLabel(i.name, i.equipment);
    if (mineLabels.has(foldName(label))) continue;
    mineLabels.add(foldName(label));
    catalog.push({ key: i.variant_id, label, unit: i.unit, mine: false, current: false, variantId: i.variant_id, item: { ...i, is_catalog: true }, last: null });
  }
  const used = (o: VariantOption) => o.last?.date || '';
  return [...mine.sort((a, b) => Number(b.current) - Number(a.current) || used(b).localeCompare(used(a)) || a.label.localeCompare(b.label, 'pt-BR')),
    ...catalog.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))];
}

/** Troca a variação do exercício atual no roteiro, mantendo as séries já feitas contando para a meta. */
function moveSlot(s: any, current: string, target: string) {
  if (target === current) return;
  const slot = slotOf(s, current);
  if (occupiedElsewhere(s, current).has(target)) throw new Error('Essa variação já está em outro exercício do roteiro.');
  s.planned_variant_ids = s.planned_variant_ids.map((id: string) => (id === current ? target : id));
  const prior = { ...(s.prior_planned_variants || {}) }; delete prior[current];
  const rest = slot.filter(id => id !== target); if (rest.length) prior[target] = rest;
  s.prior_planned_variants = prior;
  const skipped = { ...(s.skipped_series || {}) }; const sk = skipped[current] || 0; delete skipped[current]; skipped[target] = sk; s.skipped_series = skipped;
  if (s.planned_guidance?.[current]) { const g = { ...s.planned_guidance }; g[target] = { ...g[current] }; delete g[current]; s.planned_guidance = g; }
}

export async function switchVariant(session: any, current: string, option: VariantOption): Promise<string> {
  let target = option.variantId;
  await perform(d => {
    const s = d.overlay.sessions.find((x: any) => x.id === session.id && x.status === 'in_progress');
    if (!s?.planned_variant_ids?.includes(current)) throw new Error('Exercício fora do roteiro atual.');
    if (option.item?.is_catalog) ensureCatalog(d, [option.item]);
    const all = [...(d.base?.entities?.exercise_variants || []), ...d.overlay.exercise_variants];
    if (!all.some((x: any) => x.id === target)) throw new Error('Variação indisponível.');
    moveSlot(s, current, target);
  }, `Variação: ${option.label}.`);
  return target;
}

/**
 * Variação nova digitada pelo usuário (ex.: "Halter · unilateral"), já com a unidade de carga.
 * Fica no exercício com o nome da família ("Tríceps francês"); se já existir igual, reaproveita.
 */
export async function addVariant(session: any, current: string, model: any, equipment: string, unit: string): Promise<string> {
  const label = String(equipment || '').trim().replace(/\s+/g, ' ');
  if (!label || label.length > 80) throw new Error('Descreva a variação (até 80 caracteres).');
  if (!loadUnits.includes(unit)) throw new Error('Escolha como a carga é medida.');
  const v = model.variantMap.get(current), ex = model.exerciseMap.get(v?.exercise_id);
  if (!v || !ex) throw new Error('Exercício indisponível.');
  const family = familyName(ex.name, v.equipment_or_variation), key = foldName(family);
  let target = '';
  await perform(d => {
    const s = d.overlay.sessions.find((x: any) => x.id === session.id && x.status === 'in_progress');
    if (!s?.planned_variant_ids?.includes(current)) throw new Error('Exercício fora do roteiro atual.');
    const exercises = [...(d.base?.entities?.exercises || []), ...d.overlay.exercises];
    const variants = [...(d.base?.entities?.exercise_variants || []), ...d.overlay.exercise_variants];
    const busy = occupiedElsewhere(s, current);
    const same = variants.find((x: any) => {
      const e = exercises.find((y: any) => y.id === x.exercise_id);
      return e && familyKey(e.name, x.equipment_or_variation) === key && foldName(variantLabel(e.name, x.equipment_or_variation)) === foldName(label) && x.unit === unit && x.unit_confirmed === true && !busy.has(x.id);
    });
    if (same) { target = same.id; }
    else {
      let home = exercises.find((e: any) => foldName(e.name) === key);
      if (!home) {
        home = { id: makeId('exercise'), name: family, muscle_group: ex.muscle_group || classifyExercise(ex) || null, classification_verified: false, notes: null, provenance: { source: 'android_local' } };
        d.overlay.exercises.push(home);
      }
      target = makeId('variant');
      d.overlay.exercise_variants.push({ id: target, exercise_id: home.id, equipment_or_variation: label, unit, unit_confirmed: true, comparison_group_id: target, comparison_policy: 'match_same_variant_only', provenance: { source: 'android_local' } });
    }
    moveSlot(s, current, target);
  }, `Variação nova: ${label}.`);
  return target;
}
