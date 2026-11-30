import { AlertTriangle, CheckCircle2, Loader2, Mic, MicOff, Volume2 } from 'lucide-react';
import type { AssistantState } from '../shared/types.ts';

interface AssistantOrbProps {
  state: AssistantState;
  stateLabel: string;
  onClick: () => void;
  disabled?: boolean;
}

export function AssistantOrb({ state, stateLabel, onClick, disabled }: AssistantOrbProps) {
  const paletteByState: Record<
    AssistantState,
    { ring: string; glow: string; core: string; text: string; wave: string }
  > = {
    idle: {
      ring: 'border-cyan-400/50',
      glow: 'shadow-[0_0_55px_rgba(34,211,238,0.28)]',
      core: 'from-cyan-400/35 via-blue-600/35 to-[#061024]',
      text: 'text-cyan-200',
      wave: 'stroke-cyan-400/40',
    },
    listening: {
      ring: 'border-cyan-200',
      glow: 'shadow-[0_0_85px_rgba(34,211,238,0.7)]',
      core: 'from-cyan-300/65 via-sky-500/50 to-blue-950',
      text: 'text-white',
      wave: 'stroke-cyan-200',
    },
    processing: {
      ring: 'border-sky-300',
      glow: 'shadow-[0_0_65px_rgba(56,189,248,0.5)]',
      core: 'from-sky-400/45 via-indigo-600/45 to-[#061024]',
      text: 'text-sky-100',
      wave: 'stroke-sky-300/70',
    },
    responding: {
      ring: 'border-emerald-300/90',
      glow: 'shadow-[0_0_75px_rgba(52,211,153,0.48)]',
      core: 'from-cyan-400/50 via-teal-500/40 to-[#061024]',
      text: 'text-emerald-100',
      wave: 'stroke-emerald-300/80',
    },
    error: {
      ring: 'border-amber-400',
      glow: 'shadow-[0_0_50px_rgba(245,158,11,0.42)]',
      core: 'from-amber-500/40 via-amber-700/30 to-slate-950',
      text: 'text-amber-200',
      wave: 'stroke-amber-400/60',
    },
    completed: {
      ring: 'border-cyan-300/80',
      glow: 'shadow-[0_0_50px_rgba(34,211,238,0.36)]',
      core: 'from-cyan-400/40 via-blue-600/35 to-[#061024]',
      text: 'text-cyan-100',
      wave: 'stroke-cyan-300/60',
    },
  };

  const style = paletteByState[state];

  const renderIcon = () => {
    switch (state) {
      case 'listening':
        return <Mic className="h-9 w-9 text-white" />;
      case 'processing':
        return <Loader2 className="h-9 w-9 text-sky-200 animate-spin" />;
      case 'responding':
        return <Volume2 className="h-9 w-9 text-emerald-100" />;
      case 'error':
        return <AlertTriangle className="h-9 w-9 text-amber-300" />;
      case 'completed':
        return <CheckCircle2 className="h-9 w-9 text-cyan-200" />;
      default:
        return <Mic className="h-9 w-9 text-cyan-200" />;
    }
  };

  return (
    <div className="flex flex-col items-center gap-3.5">
      <div className="relative flex items-center justify-center p-5">
        {/* Expanding acoustic ripple rings while listening */}
        {state === 'listening' && (
          <>
            <span
              aria-hidden="true"
              className="orb-listen-ripple pointer-events-none absolute inset-2 rounded-full border border-cyan-300/60"
            />
            <span
              aria-hidden="true"
              className="orb-listen-ripple pointer-events-none absolute inset-2 rounded-full border border-sky-300/45"
              style={{ animationDelay: '0.65s' }}
            />
          </>
        )}

        {/* Harmonic aura while speaking / responding */}
        {state === 'responding' && (
          <span
            aria-hidden="true"
            className="orb-listen-ripple pointer-events-none absolute inset-2 rounded-full border border-emerald-300/55"
          />
        )}

        {/* Harmonic SVG geometric aura (rotates smoothly while processing) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 200 200"
          className={`pointer-events-none absolute inset-0 h-full w-full will-change-transform transition-transform duration-500 ${
            state === 'listening' ? 'scale-110' : 'scale-100'
          } ${state === 'processing' ? 'orb-orbit-spin' : ''}`}
        >
          <circle
            cx="100"
            cy="100"
            r="84"
            fill="none"
            strokeWidth={state === 'processing' ? '2' : '1.2'}
            strokeDasharray={state === 'processing' ? '14 8' : '6 6'}
            className={style.wave}
          />
          <circle cx="100" cy="100" r="95" fill="none" strokeWidth="0.8" className="stroke-cyan-500/20" />
        </svg>

        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-label={stateLabel}
          className={`group relative flex h-32 w-32 items-center justify-center rounded-full border-2 ${style.ring} ${style.glow} bg-gradient-to-br ${style.core} will-change-transform transition-transform duration-200 hover:scale-[1.04] active:scale-[0.98] focus-visible:outline-cyan-300`}
        >
          {/* Specular dome catchlight */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1.5 rounded-full bg-gradient-to-tr from-transparent via-white/10 to-white/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-full border border-white/15"
          />

          <span className="relative z-10 flex flex-col items-center justify-center">
            {disabled && state === 'error' ? (
              <MicOff className="h-9 w-9 text-amber-300" />
            ) : (
              renderIcon()
            )}
          </span>
        </button>
      </div>

      {/* Clear static state label */}
      <div
        role="status"
        aria-live="polite"
        className={`text-sm font-semibold tracking-wide ${style.text}`}
      >
        {stateLabel}
      </div>
    </div>
  );
}
