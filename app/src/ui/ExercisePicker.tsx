// Seletor de exercícios: os seus primeiro, depois o catálogo (decks e peso corporal/tempo).
import { useMemo, useState } from 'react';
import { ChevronDown, Plus, Search } from 'lucide-react';
import { catalogItems } from '../legacy/principal_presets.js';
import { homeCatalog } from '../engine/home';
import { exName, variantLabel } from './format';
import { familyKey } from '../engine/names';
import { ExerciseVisual } from './ExerciseVisual';

export type PickOption = { key: string; name: string; equipment: string; unit: string; mine: boolean; item: any };
// Outros nomes usados na academia, para a busca achar.
const ALIASES: Record<string, string> = { 'crucifixo inverso': 'voador inverso peck deck inverso', 'voador (peck deck)': 'crucifixo maquina', 'remada alta (upright row)': 'remada alta em pe',
  'pull over na polia': 'pullover pulldown', 'puxada alta': 'pulldown puxador', 'cadeira flexora': 'flexora', 'mesa flexora': 'flexora deitada', 'elevacao pelvica': 'hip thrust', 'agachamento hack': 'hack' };
const norm = (x: string) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type Group = { key: string; family: string; options: PickOption[]; mine: boolean };

export function ExercisePicker({ model, exclude, busy, onPick, hint }: { model: any; exclude: Set<string>; busy?: boolean; onPick: (o: PickOption) => void; hint?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => {
    const used = new Set<string>();
    const mine: PickOption[] = model.entities.exercise_variants.filter((v: any) => !exclude.has(v.id)).map((v: any) => {
      const e = model.exerciseMap.get(v.exercise_id); if (!e) return null;
      const k = familyKey(e.name, v.equipment_or_variation) + '|' + norm(variantLabel(e.name, v.equipment_or_variation)) + '|' + v.unit;
      if (used.has(k)) return null; // cópia da mesma variação (ex.: antes de confirmar a unidade)
      used.add(k); used.add(familyKey(e.name, v.equipment_or_variation) + '|' + norm(variantLabel(e.name, v.equipment_or_variation)));
      return { key: v.id, name: e.name, equipment: v.equipment_or_variation, unit: v.unit, mine: true, item: { variant_id: v.id, unit: v.unit, is_catalog: false } };
    }).filter(Boolean);
    const known = new Set(model.entities.exercise_variants.map((v: any) => v.id));
    const catalog: PickOption[] = [...catalogItems(), ...homeCatalog(model.entities)].filter((i: any) => !exclude.has(i.variant_id) && !known.has(i.variant_id) && !used.has(familyKey(i.name, i.equipment) + '|' + norm(variantLabel(i.name, i.equipment))))
      .map((i: any) => ({ key: i.variant_id, name: i.name, equipment: i.equipment, unit: i.unit, mine: false, item: { ...i, is_catalog: true } }));
    const words = norm(q).split(/\s+/).filter(Boolean);
    const found = [...mine, ...catalog].filter(o => { const hay = norm(`${o.name} ${exName(o.name, o.equipment)} ${o.equipment} ${ALIASES[norm(o.name)] || ''} ${ALIASES[norm(exName(o.name, o.equipment))] || ''}`); return words.every(w => hay.includes(w)); });
    // Um item por exercício (família); as variações aparecem ao tocar.
    const map = new Map<string, Group>();
    for (const o of found) {
      const key = familyKey(o.name, o.equipment);
      const g = map.get(key) || { key, family: exName(o.name, o.equipment), options: [], mine: false };
      g.options.push(o); g.mine ||= o.mine; map.set(key, g);
    }
    for (const g of map.values()) g.options.sort((a, b) => Number(b.mine) - Number(a.mine) || variantLabel(a.name, a.equipment).localeCompare(variantLabel(b.name, b.equipment), 'pt-BR'));
    return [...map.values()].sort((a, b) => Number(b.mine) - Number(a.mine) || a.family.localeCompare(b.family, 'pt-BR')).slice(0, 80);
  }, [model, exclude, q]);
  const unitText = (u: string) => u === 'a confirmar' ? 'unidade a confirmar' : u;
  return (
    <div>
      <div className="flex items-center gap-2 rounded-xl bg-black/40 border border-white/10 px-3"><Search size={16} className="text-haze" /><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar exercício ou equipamento" aria-label="Buscar exercício" className="flex-1 bg-transparent py-2.5 outline-none" /></div>
      {hint && <p className="text-[11px] text-haze mt-2">{hint}</p>}
      <ul className="mt-2 max-h-[52vh] overflow-y-auto no-scrollbar space-y-1.5">
        {groups.map(g => {
          const single = g.options.length === 1 ? g.options[0] : null, first = g.options[0], expanded = open === g.key;
          return (
            <li key={g.key} className="rounded-xl bg-white/5 overflow-hidden">
              <button disabled={busy} aria-expanded={single ? undefined : expanded} onClick={() => single ? onPick(single) : setOpen(expanded ? null : g.key)} className="w-full flex items-center gap-3 p-2 text-left disabled:opacity-50">
                <div className="duotone-wrap size-11 rounded-lg shrink-0"><ExerciseVisual name={first.name} equipment={first.equipment} size="sm" /></div>
                <span className="flex-1 min-w-0"><b className="font-hud block truncate">{g.family}</b>
                  <span className="text-[11px] text-haze truncate block">{single ? `${variantLabel(single.name, single.equipment)} · ${unitText(single.unit)}` : `${g.options.length} variações: ${g.options.map(o => variantLabel(o.name, o.equipment)).join(', ')}`}</span></span>
                {!g.mine && <span className="chip text-[10px] text-aqua shrink-0">catálogo</span>}
                {single ? <Plus size={18} className="text-aqua shrink-0" /> : <ChevronDown size={18} className={`text-aqua shrink-0 transition ${expanded ? 'rotate-180' : ''}`} />}
              </button>
              {expanded && !single && (
                <div className="px-2 pb-2 flex flex-wrap gap-1.5" data-testid="picker-variants">
                  {g.options.map(o => (
                    <button key={o.key} disabled={busy} onClick={() => onPick(o)} className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-left disabled:opacity-50">
                      <span className="block font-hud font-bold text-[13px] leading-tight">{variantLabel(o.name, o.equipment)}</span>
                      <span className="block text-[10px] text-haze">{unitText(o.unit)}{o.mine ? ' · seu' : ''}</span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
        {!groups.length && <p className="text-sm text-haze text-center py-6">Nada encontrado. Cadastre um exercício novo no app Modelos do Celular.</p>}
      </ul>
    </div>
  );
}
