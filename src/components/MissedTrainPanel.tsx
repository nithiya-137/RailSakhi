import { AlertCircle, ArrowRight, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { findStationByCode, findTrainsForRoute } from '../data/sampleRailways.ts';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { DemoTrain, JourneyDraft, LanguageCode } from '../shared/types.ts';

interface MissedTrainPanelProps {
  t: TranslationBundle;
  language: LanguageCode;
  draft: JourneyDraft;
  selectedTrain: DemoTrain | null;
  onSelectAlternative: (train: DemoTrain) => void;
  onClose: () => void;
}

export function MissedTrainPanel({
  t,
  language,
  draft,
  selectedTrain,
  onSelectAlternative,
  onClose,
}: MissedTrainPanelProps) {
  const srcCode = draft.sourceCode || selectedTrain?.sourceCode || 'MAS';
  const dstCode = draft.destinationCode || selectedTrain?.destinationCode || 'SBC';
  const srcStation = findStationByCode(srcCode);
  const dstStation = findStationByCode(dstCode);

  const alternatives = findTrainsForRoute(srcCode, dstCode).filter(
    (item) => item.id !== selectedTrain?.id,
  );

  return (
    <section
      id="missed-train-panel"
      aria-label={t.missedFlowTitle}
      className="surface-card rounded-2xl border-2 border-amber-400/60 bg-[#10182b] p-6 sm:p-8 shadow-2xl space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-1 h-6 w-6 shrink-0 text-amber-300" />
          <div>
            <h3 className="text-xl sm:text-2xl font-semibold text-white">{t.missedFlowTitle}</h3>
            <p className="mt-1 text-sm text-amber-100">{t.missedFlowSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close missed train assistance"
          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Calm Practical Steps */}
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {t.missedFlowSteps.map((step, i) => (
          <li
            key={step}
            className="flex items-start gap-3 rounded-xl border border-slate-800 bg-[#070d1b] p-4 text-sm text-slate-100"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
            <div>
              <span className="font-mono text-xs text-cyan-300">0{i + 1}. </span>
              <span>{step}</span>
            </div>
          </li>
        ))}
      </ol>

      {/* Demonstration Alternative Trains */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-base font-semibold text-white">
            {t.missedAlternativesTitle} ({srcStation?.localizedNames[language] || srcCode} →{' '}
            {dstStation?.localizedNames[language] || dstCode})
          </h4>
          <span className="text-xs font-medium text-amber-300">{t.demoScheduleBadge}</span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {alternatives.map((alt) => (
            <div
              key={alt.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#070d1b] p-4"
            >
              <div>
                <p className="text-xs font-mono text-slate-300 tabular-nums">
                  {alt.trainNumber} · {t.platformLabel} {alt.defaultPlatform}
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {alt.localizedName[language] || alt.name}
                </p>
                <p className="mt-0.5 font-mono text-xs text-cyan-300 tabular-nums">
                  {alt.departureTime} → {alt.arrivalTime} ({alt.duration})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectAlternative(alt)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0"
              >
                <span>{t.chooseTrainBtn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-700 bg-slate-900/80 p-3.5 text-xs text-slate-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>{t.missedOfficialNotice}</p>
        </div>
      </div>
    </section>
  );
}
