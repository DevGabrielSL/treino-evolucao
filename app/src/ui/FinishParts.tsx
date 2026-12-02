// Fim do treino: horário real de término e aviso de treino esquecido aberto.
import { useState } from 'react';
import { motion } from 'motion/react';
import { Clock3 } from 'lucide-react';
import { staleInfo, endFromClock, durationAt, idleText, LATE_FINISH_MS } from '../engine/finish';
import { hhmm } from './format';

const iso = (t: number) => new Date(t).toISOString();
const toClock = (t: number) => hhmm(iso(t));

export type EndChoice = { mode: 'now' | 'last' | 'custom'; custom: string };

/** Escolha padrão: se faz tempo desde a última série, "terminei na última série". */
export function defaultEndChoice(session: any, sets: any[], now = Date.now()): EndChoice {
  const info = staleInfo(session, sets, now);
  const late = !!info && info.lastSet !== null && now - info.lastSet >= LATE_FINISH_MS;
  return { mode: late ? 'last' : 'now', custom: info ? toClock(info.end) : toClock(now) };
}

/** Converte a escolha em horário (ms). Lança erro se o horário digitado for inválido. */
export function resolveEnd(choice: EndChoice, session: any, sets: any[], now = Date.now()): number {
  if (choice.mode === 'now') return now;
  if (choice.mode === 'last') return staleInfo(session, sets, now)?.end ?? now;
  return endFromClock(choice.custom, session, now);
}

export function EndTimePicker({ session, sets, value, onChange }: { session: any; sets: any[]; value: EndChoice; onChange: (v: EndChoice) => void }) {
  const now = Date.now();
  const info = staleInfo(session, sets, now);
  let preview: number | null = null, err = '';
  try { preview = resolveEnd(value, session, sets, now); } catch (e: any) { err = e?.message || 'Horário inválido.'; }
  const dur = preview !== null ? durationAt(session, preview) : null;
  const opt = (mode: EndChoice['mode'], title: string, sub: string) => (
    <button role="radio" aria-checked={value.mode === mode} onClick={() => onChange({ ...value, mode })}
      className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left border ${value.mode === mode ? 'border-gold bg-gold/10' : 'border-white/10 bg-white/5'}`}>
      <span className={`size-4 rounded-full border-2 shrink-0 ${value.mode === mode ? 'border-gold bg-gold' : 'border-white/30'}`} />
      <span className="flex-1"><b className="font-hud text-[16px] block leading-tight">{title}</b><span className="text-[11px] text-haze">{sub}</span></span>
    </button>
  );
  return (
    <div className="mt-4" data-testid="end-time">
      <p className="hud-label text-[11px] text-gold flex items-center gap-1"><Clock3 size={13} /> Horário de término</p>
      <div className="mt-2 space-y-1.5" role="radiogroup" aria-label="Horário de término">
        {opt('now', `Agora · ${toClock(now)}`, 'Acabei de terminar.')}
        {info?.lastSet != null && opt('last', `Na última série · ${toClock(info.end)}`, `Última série às ${toClock(info.lastSet)} (há ${idleText(now - info.lastSet)}).`)}
        {opt('custom', 'Outro horário', 'Digite quando você saiu do treino.')}
      </div>
      {value.mode === 'custom' && (
        <input type="time" aria-label="Horário de término" value={value.custom} onChange={e => onChange({ ...value, custom: e.target.value })}
          className="mt-2 w-full num rounded-xl bg-black/40 border border-white/15 px-3 py-2.5 text-xl text-center" />
      )}
      <p className={`mt-2 num text-[12px] ${err ? 'text-pink' : 'text-haze'}`} data-testid="end-preview">
        {err || (dur !== null ? `Duração registrada: ${dur} min` : '')}
      </p>
    </div>
  );
}

/** Aviso no topo do treino quando ele ficou parado (provável esquecimento de concluir). */
export function StaleBanner({ session, sets, onFinish }: { session: any; sets: any[]; onFinish: () => void }) {
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem('stale-dismissed') === session.id; } catch { return false; } });
  const info = staleInfo(session, sets);
  if (!info?.stale || hidden) return null;
  const dismiss = () => { try { sessionStorage.setItem('stale-dismissed', session.id); } catch { /* sem armazenamento */ } setHidden(true); };
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} role="status" data-testid="stale-banner"
      className="mx-3 mb-3 rounded-xl border border-gold/50 bg-gold/10 p-3">
      <p className="font-hud font-bold text-[16px] leading-tight">Esqueceu de concluir?</p>
      <p className="text-[13px] text-haze mt-0.5">
        Nada registrado há {idleText(info.idleMs)}.{info.lastSet !== null ? ` Última série às ${toClock(info.lastSet)}.` : ''}
      </p>
      <div className="grid grid-cols-2 gap-2 mt-2">
        <button onClick={dismiss} className="h-10 rounded-lg bg-white/10 chip text-xs">Ainda estou treinando</button>
        <button onClick={onFinish} className="h-10 rounded-lg bg-gold text-night chip text-xs">{info.lastSet !== null ? `Concluir às ${toClock(info.end)}` : 'Concluir ou abandonar'}</button>
      </div>
    </motion.div>
  );
}
