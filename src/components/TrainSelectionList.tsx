import { ArrowRight, Clock, TrainFront } from 'lucide-react';
import { findStationByCode } from '../data/sampleRailways.ts';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { DemoTrain, LanguageCode } from '../shared/types.ts';

interface TrainSelectionListProps {
  t: TranslationBundle;
  language: LanguageCode;
  trains: DemoTrain[];
  selectedTrainId: string | null;
  onSelectTrain: (train: DemoTrain) => void;
}

export function TrainSelectionList({
  t,
  language,
  trains,
  selectedTrainId,
  onSelectTrain,
}: TrainSelectionListProps) {
  if (trains.length === 0) {
    return null;
  }

  return (
    <section aria-label={t.selectTrainTitle} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-amber-300">{t.demoScheduleBadge}</p>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
            {t.selectTrainTitle}
          </h3>
          <p className="surface-muted mt-1 text-sm text-slate-200">{t.selectTrainSubtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {trains.map((train) => {
          const isSelected = train.id === selectedTrainId;
          const src = findStationByCode(train.sourceCode);
          const dst = findStationByCode(train.destinationCode);
          const srcName = src?.localizedNames[language] || src?.name || train.sourceCode;
          const dstName = dst?.localizedNames[language] || dst?.name || train.destinationCode;

          return (
            <article
              key={train.id}
              className={`surface-card group flex flex-col justify-between rounded-2xl border p-5 sm:p-6 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-cyan-400 bg-[#0d1d3c] shadow-[0_0_28px_rgba(34,211,238,0.16)]'
                  : 'border-slate-800/95 bg-[#091226] hover:border-cyan-400/60 hover:shadow-[0_14px_34px_rgba(0,0,0,0.65)]'
              }`}
            >
              <div>
                {/* Header row: train emblem + unboxed metadata */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-300 group-hover:border-cyan-300/45 transition-colors"
                    >
                      <TrainFront className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-300 font-mono tabular-nums">
                        <span className="font-semibold text-cyan-200">{train.trainNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{train.status}</span>
                      </div>
                      <h4 className="mt-0.5 font-display text-lg font-bold text-white group-hover:text-cyan-100 transition-colors">
                        {train.localizedName[language] || train.name}
                      </h4>
                    </div>
                  </div>
                </div>

                {/* Departure -> Connected Track -> Arrival */}
                <div className="mt-4 rounded-xl border border-slate-800/90 bg-[#050b19] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
                        {train.departureTime}
                      </p>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-200">
                        {srcName}
                      </p>
                    </div>

                    <div className="flex flex-1 flex-col items-center px-1">
                      <span className="font-mono text-[11px] font-medium text-cyan-300 tabular-nums whitespace-nowrap">
                        {train.duration}
                      </span>
                      <div className="mt-1.5 flex w-full items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                        <span className="h-px flex-1 bg-gradient-to-r from-cyan-400/70 via-sky-400/40 to-cyan-400/70" />
                        <ArrowRight className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                      </div>
                    </div>

                    <div className="min-w-0 text-right">
                      <p className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
                        {train.arrivalTime}
                      </p>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-200">
                        {dstName}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Platform & Stop Metadata */}
                <div className="mt-3.5 flex items-center justify-between gap-2 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <TrainFront className="h-3.5 w-3.5 text-cyan-400" />
                    <span>
                      {t.platformLabel}:{' '}
                      <strong className="font-mono text-white tabular-nums">
                        {train.defaultPlatform}
                      </strong>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-300 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span>{train.stops.length} stops</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectTrain(train)}
                className={`mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                  isSelected
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 hover:from-cyan-300 hover:to-sky-300'
                }`}
              >
                <span>{t.chooseTrainBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
