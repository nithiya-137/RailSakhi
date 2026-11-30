import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Circle,
  Compass,
  HelpCircle,
  MapPin,
  RotateCcw,
  TrainFront,
} from 'lucide-react';
import { findStationByCode } from '../data/sampleRailways.ts';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { DemoTrain, JourneyDraft, LanguageCode, PlatformAlert } from '../shared/types.ts';

interface JourneyDashboardProps {
  t: TranslationBundle;
  language: LanguageCode;
  draft: JourneyDraft;
  train: DemoTrain;
  currentPlatform: string;
  platformAlert: PlatformAlert | null;
  stepIndex: number;
  onSetStepIndex: (idx: number) => void;
  onSimulatePlatformChange: () => void;
  onAcknowledgeAlert: () => void;
  onOpenMissedTrain: () => void;
  onClearJourney: () => void;
  onAskContextPrompt: (prompt: string) => void;
}

export function JourneyDashboard({
  t,
  language,
  draft,
  train,
  currentPlatform,
  platformAlert,
  stepIndex,
  onSetStepIndex,
  onSimulatePlatformChange,
  onAcknowledgeAlert,
  onOpenMissedTrain,
  onClearJourney,
  onAskContextPrompt,
}: JourneyDashboardProps) {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const srcStation = findStationByCode(train.sourceCode);
  const dstStation = findStationByCode(train.destinationCode);
  const srcName = srcStation?.localizedNames[language] || srcStation?.name || train.sourceCode;
  const dstName = dstStation?.localizedNames[language] || dstStation?.name || train.destinationCode;

  const progressPct = Math.round(((stepIndex + 1) / t.journeySteps.length) * 100);

  return (
    <section
      aria-label={t.dashboardWelcome}
      className="surface-card rounded-2xl border border-cyan-500/35 bg-[#091328] p-6 sm:p-8 shadow-2xl space-y-6"
    >
      {/* Top Welcome & Key Journey Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-semibold text-amber-300">
            {t.demoScheduleBadge} · {train.trainNumber} · {draft.travelDate}
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
            {train.localizedName[language] || train.name}
          </h2>
          <p className="surface-muted mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-200">
            <span className="font-medium text-white">{srcName}</span>
            <ArrowRight className="h-4 w-4 text-cyan-400" />
            <span className="font-medium text-white">{dstName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {train.departureTime} – {train.arrivalTime} ({train.duration})
            </span>
          </p>
        </div>

        {/* Highlighted Current Demo Platform Card */}
        <div
          className={`rounded-xl border px-5 py-3.5 text-center transition-colors ${
            platformAlert
              ? 'border-amber-400 bg-amber-950/50'
              : 'border-cyan-400/50 bg-[#060d1f]'
          }`}
        >
          <p className="text-xs font-medium text-slate-200">{t.platformLabel}</p>
          <p
            className={`mt-0.5 font-mono text-3xl font-bold tabular-nums ${
              platformAlert ? 'text-amber-300' : 'text-cyan-300'
            }`}
          >
            {currentPlatform}
          </p>
        </div>
      </div>

      {/* Prominent Simulated Platform Change Alert Banner */}
      {platformAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-2xl border-2 border-amber-400 bg-amber-950/45 p-5 shadow-lg transition-transform duration-300"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
              <div>
                <p className="text-xs font-semibold text-amber-300">
                  {t.platformAlertBadge} · {platformAlert.trainNumber}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-white">
                  {t.platformAlertPrev}: Platform {platformAlert.previousPlatform} →{' '}
                  {t.platformAlertNext}: Platform {platformAlert.updatedPlatform}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-amber-100">
                  {t.platformAlertAction}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!platformAlert.acknowledged && (
                <button
                  type="button"
                  onClick={onAcknowledgeAlert}
                  className="min-h-[42px] rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
                >
                  {t.acknowledgeAlertBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => onAskContextPrompt(t.quickPrompts[2])}
                className="min-h-[42px] rounded-xl border border-amber-400/60 bg-slate-900 px-4 py-2 text-xs font-medium text-amber-100 hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                {t.quickPrompts[2]}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Coach Guidance & Demo Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#060d1f] p-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <Compass className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
          <p className="text-sm text-slate-200 leading-relaxed">
            {train.coachGuidance[language] || train.coachGuidance.en}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSimulatePlatformChange}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/60 bg-amber-500/15 px-4 py-2 text-xs sm:text-sm font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
          >
            <BellRing className="h-4 w-4 text-amber-300" />
            <span>{t.simulatePlatformBtn}</span>
          </button>

          <button
            type="button"
            onClick={onOpenMissedTrain}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs sm:text-sm font-medium text-slate-100 hover:border-cyan-400 transition-colors whitespace-nowrap"
          >
            <HelpCircle className="h-4 w-4 text-cyan-400" />
            <span>{t.missedTrainBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:border-red-400/70 hover:text-red-200 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t.clearJourneyBtn}</span>
          </button>
        </div>
      </div>

      {/* Two-Column Split: Step-by-Step Station Progress + Animated Route Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Step-by-Step Station Guide */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#060d1f] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">{t.journeyProgressTitle}</h3>
              <span className="font-mono text-xs text-cyan-300 tabular-nums">{progressPct}%</span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full w-full origin-left bg-cyan-400 transition-transform duration-300 will-change-transform"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>

            <ul className="mt-5 space-y-2.5">
              {t.journeySteps.map((stepText, idx) => {
                const done = idx <= stepIndex;
                return (
                  <li key={stepText}>
                    <button
                      type="button"
                      onClick={() => onSetStepIndex(idx)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors ${
                        done
                          ? 'border-cyan-500/40 bg-cyan-950/30 text-white'
                          : 'border-slate-800 bg-slate-900/50 text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-cyan-400" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                      )}
                      <span>{stepText}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Animated Route Visualization Timeline */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#060d1f] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-white">{t.routeTimelineTitle}</h3>
            <span className="inline-flex items-center gap-1.5 text-xs text-cyan-300">
              <TrainFront className="h-4 w-4" />
              <span className="font-mono tabular-nums">{train.trainNumber}</span>
            </span>
          </div>

          {/* Horizontal Animated Track Line */}
          <div className="mt-5 relative px-2">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 to-sky-500 transition-transform duration-500 will-change-transform"
                style={{ transform: `scaleX(${Math.max(0.12, progressPct / 100)})` }}
              />
            </div>
          </div>

          {/* Vertical Station Stops Timeline */}
          <ol className="mt-6 space-y-4">
            {train.stops.map((stop, idx) => {
              const isStart = idx === 0;
              const isEnd = idx === train.stops.length - 1;
              const displayPlatform = isStart ? currentPlatform : stop.platform;

              return (
                <li
                  key={`${stop.stationName}-${idx}`}
                  className="flex items-start justify-between gap-4 border-b border-slate-800/70 pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    <MapPin
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        isStart
                          ? 'text-cyan-400'
                          : isEnd
                            ? 'text-emerald-400'
                            : 'text-slate-300'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {stop.localizedName[language] || stop.stationName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-300 font-mono tabular-nums">
                        {stop.distanceKm} km · PF {displayPlatform}
                      </p>
                    </div>
                  </div>

                  <div className="text-right font-mono text-xs text-slate-100 tabular-nums">
                    {stop.arrivalTime !== 'Start' && <p>Arr {stop.arrivalTime}</p>}
                    {stop.departureTime !== 'End' && (
                      <p className="text-cyan-300">Dep {stop.departureTime}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Confirmation Dialog for Clearing Active Journey */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="surface-card w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b152b] p-6 shadow-2xl">
            <h3 id="clear-dialog-title" className="text-lg font-semibold text-white">
              {t.confirmClearTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-200">{t.confirmClearBody}</p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                {t.confirmNo}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearOpen(false);
                  onClearJourney();
                }}
                className="min-h-[44px] rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
              >
                {t.confirmYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
