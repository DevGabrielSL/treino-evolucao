// Escolha da variação no cartão do exercício: barra V, corda, halteres, unilateral...
import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { variantOptions, switchVariant, addVariant, VARIANT_HINTS } from '../engine/variants';
import { loadUnits } from '../engine/workout';
import { nf } from './format';
import { sfx } from '../fx/sfx';

const UNIT_HELP: Record<string, string> = { 'kg': 'Peso total', 'kg/lado': 'Por lado', 'kg/halter': 'Por halter', 'plaquetas': 'Placas', 'peso corporal': 'Corpo' };

export function VariantPicker({ model, session, current, started, busy, run, onSelect }: {
  model: any; session: any; current: string; started: boolean; busy: boolean;
  run: (fn: () => Promise<any>) => Promise<void>; onSelect: (id: string) => void;
}) {
  const options = useMemo(() => variantOptions(model, session, current), [model, session, current]);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [unit, setUnit] = useState('');
  const ask = !started && options.length > 1;
  const unitTag = (o: any) => options.filter(x => x.label === o.label).length > 1 ? ` · ${o.unit}` : '';
  return (
    <div data-testid="variant-picker" className={`px-3 py-2.5 border-b border-white/5 ${ask ? 'bg-aqua/10' : 'bg-black/30'}`}>
      <p className={`hud-label text-[11px] ${ask ? 'text-aqua' : 'text-haze'}`}>{ask ? 'Qual variação agora?' : 'Variação'}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Variação do exercício">
        {options.map(o => (
          <button key={o.key} role="radio" aria-checked={o.current} disabled={busy}
            onClick={() => { if (o.current) return; run(async () => { const id = await switchVariant(session, current, o); sfx.tap(); onSelect(id); }); }}
            className={`rounded-lg px-2.5 py-1.5 text-left border disabled:opacity-50 ${o.current ? 'bg-gold text-night border-gold' : 'bg-white/5 border-white/15'}`}>
            <span className="block font-hud font-bold text-[14px] leading-tight">{o.label}{unitTag(o)}</span>
            {o.last && !o.current && <span className="block num text-[10px] opacity-70">últ. {nf(o.last.load)} × {o.last.reps}</span>}
            {!o.mine && <span className="block text-[10px] text-aqua">nova</span>}
          </button>
        ))}
        <button onClick={() => setAdding(a => !a)} aria-expanded={adding} className="rounded-lg px-2.5 py-1.5 border border-dashed border-aqua/50 text-aqua chip text-[12px] flex items-center gap-1"><Plus size={13} />Outra</button>
      </div>
      {adding && (
        <div className="mt-2 rounded-xl bg-black/40 border border-white/10 p-2.5 space-y-2" data-testid="variant-new">
          <input value={text} onChange={e => setText(e.target.value)} maxLength={80} placeholder="Ex.: Halter · unilateral" aria-label="Nova variação" className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-sm" />
          <div className="flex flex-wrap gap-1">
            {VARIANT_HINTS.map(h => <button key={h} onClick={() => setText(h)} className="rounded-md bg-white/5 px-2 py-1 text-[11px] text-haze">{h}</button>)}
          </div>
          <p className="text-[11px] text-haze">Como a carga é medida nela?</p>
          <div className="grid grid-cols-3 gap-1.5">
            {loadUnits.map((u: string) => (
              <button key={u} onClick={() => setUnit(u)} aria-pressed={unit === u} className={`rounded-lg py-1.5 border ${unit === u ? 'bg-gold text-night border-gold' : 'bg-white/5 border-white/15'}`}>
                <span className="block font-hud font-bold text-[13px]">{u}</span><span className="block text-[10px] opacity-70">{UNIT_HELP[u]}</span>
              </button>
            ))}
          </div>
          <button disabled={busy || !text.trim() || !unit} onClick={() => run(async () => { const id = await addVariant(session, current, model, text, unit); setAdding(false); setText(''); setUnit(''); sfx.tap(); onSelect(id); })}
            className="w-full h-10 rounded-lg btn-sunset text-base disabled:opacity-40">Usar esta variação</button>
        </div>
      )}
    </div>
  );
}
