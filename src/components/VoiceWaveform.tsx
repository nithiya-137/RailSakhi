interface VoiceWaveformProps {
  active: boolean;
  tone?: 'cyan' | 'emerald' | 'amber';
  bars?: number;
}

const BAR_PATTERN = [0.42, 0.78, 0.56, 0.94, 0.68, 1.0, 0.74, 0.88, 0.5, 0.82, 0.6, 0.45];

export function VoiceWaveform({
  active,
  tone = 'cyan',
  bars = 12,
}: VoiceWaveformProps) {
  const colorClass =
    tone === 'emerald'
      ? 'bg-emerald-300'
      : tone === 'amber'
        ? 'bg-amber-300'
        : 'bg-cyan-300';

  return (
    <div
      aria-hidden="true"
      className="flex h-7 items-center gap-[3px]"
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const baseScale = BAR_PATTERN[idx % BAR_PATTERN.length];
        return (
          <span
            key={idx}
            className={`w-[3px] rounded-full ${colorClass} transition-opacity duration-200 ${
              active ? 'voice-wave-bar opacity-95' : 'opacity-40'
            }`}
            style={{
              height: `${Math.round(baseScale * 24)}px`,
              animationDelay: active ? `${(idx % 6) * 0.11}s` : undefined,
              transform: active ? undefined : 'scaleY(0.32)',
            }}
          />
        );
      })}
    </div>
  );
}
