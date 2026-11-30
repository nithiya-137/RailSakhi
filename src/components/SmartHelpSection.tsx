import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  HelpCircle,
  History,
  MapPin,
  ShieldAlert,
  Ticket,
  TrainFront,
  UserCheck,
  Volume2,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { RecentJourneyRecord } from '../shared/types.ts';

interface SmartHelpSectionProps {
  t: TranslationBundle;
  recentJourneys: RecentJourneyRecord[];
  onSpeakGuidance: (text: string) => void;
  onSelectRecentJourney: (record: RecentJourneyRecord) => void;
}

const SCENARIO_ICONS: Record<string, typeof HelpCircle> = {
  'cant-find-platform': Compass,
  'missed-train': Clock,
  'wrong-station': MapPin,
  announcement: Volume2,
  'staff-help': UserCheck,
  'first-time': Ticket,
};

export function SmartHelpSection({
  t,
  recentJourneys,
  onSpeakGuidance,
  onSelectRecentJourney,
}: SmartHelpSectionProps) {
  const [activeScenarioId, setActiveScenarioId] = useState<string>(t.helpScenarios[0].id);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const selectedScenario =
    t.helpScenarios.find((s) => s.id === activeScenarioId) ?? t.helpScenarios[0];
  const SelectedIcon = SCENARIO_ICONS[selectedScenario.id] ?? HelpCircle;

  return (
    <div id="help-section" className="space-y-14">
      {/* Smart Help Scenarios */}
      <section aria-label={t.helpTitle} className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {t.helpTitle}
          </h2>
          <p className="surface-muted mt-2 text-sm sm:text-base text-slate-200">
            {t.helpSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          {/* Scenario Selector List */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-2.5">
            {t.helpScenarios.map((scenario) => {
              const active = scenario.id === selectedScenario.id;
              const ScenarioIcon = SCENARIO_ICONS[scenario.id] ?? HelpCircle;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveScenarioId(scenario.id)}
                  className={`group flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-200 ${
                    active
                      ? 'border-cyan-400/85 bg-gradient-to-r from-[#0e2249] to-[#0a1734] text-white shadow-[0_0_24px_rgba(34,211,238,0.15)]'
                      : 'border-slate-800/95 bg-[#070f21] text-slate-200 hover:border-cyan-500/45 hover:bg-[#0b1630] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        active
                          ? 'border-cyan-300/50 bg-cyan-400/20 text-cyan-200'
                          : 'border-slate-700/80 bg-slate-900/90 text-slate-400 group-hover:text-cyan-300'
                      }`}
                    >
                      <ScenarioIcon className="h-4 w-4" />
                    </span>
                    <span className="leading-snug">{scenario.title}</span>
                  </span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      active
                        ? 'translate-x-0.5 text-cyan-300'
                        : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Selected Scenario Response + Distinct Emergency Notice */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div className="surface-card flex-1 rounded-2xl border border-cyan-400/35 bg-[#091226] p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300"
                  >
                    <SelectedIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                      {selectedScenario.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSpeakGuidance(selectedScenario.guidance)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-400 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{t.repeatBtn}</span>
                </button>
              </div>

              <p className="mt-5 text-base sm:text-[17px] leading-[1.75] text-slate-100">
                {selectedScenario.guidance}
              </p>
            </div>

            {/* Visually Distinct Emergency & Authority Guidance */}
            <div
              role="note"
              aria-label={t.emergencyTitle}
              className="rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-[#2a1507] via-[#1b0e08] to-[#120906] p-5 sm:p-6 shadow-[0_14px_38px_rgba(245,158,11,0.12)]"
            >
              <div className="flex items-start gap-4">
                <div
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/20 text-amber-300"
                >
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-amber-200">
                    {t.emergencyTitle}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-amber-50/95">
                    {t.emergencyBody}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Journeys & FAQs Split */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Recent Journeys */}
        <div className="lg:col-span-5 surface-card rounded-2xl border border-slate-800 bg-[#091226] p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
            <History className="h-5 w-5 text-cyan-400" />
            <h3 className="font-display text-lg font-bold text-white">{t.recentJourneysTitle}</h3>
          </div>

          {recentJourneys.length === 0 ? (
            <p className="mt-5 text-sm text-slate-300">{t.noRecentJourneys}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {recentJourneys.map((rec) => (
                <li key={rec.id}>
                  <button
                    type="button"
                    onClick={() => onSelectRecentJourney(rec)}
                    className="group w-full rounded-xl border border-slate-800 bg-[#060c1b] p-3.5 text-left hover:border-cyan-400/55 hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-cyan-300 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <TrainFront className="h-3.5 w-3.5" />
                        <span>{rec.trainNumber}</span>
                      </span>
                      <span className="text-slate-300">{rec.travelDate}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-white group-hover:text-cyan-100 transition-colors">
                      {rec.sourceName} → {rec.destinationName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">{rec.trainName}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Frequently Asked Questions */}
        <div className="lg:col-span-7 surface-card rounded-2xl border border-slate-800 bg-[#091226] p-6">
          <h3 className="border-b border-slate-800 pb-4 font-display text-lg font-bold text-white">
            {t.faqTitle}
          </h3>
          <div className="mt-4 divide-y divide-slate-800">
            {t.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.q} className="py-3.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-white hover:text-cyan-300 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-300 will-change-transform transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-cyan-300' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-200">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
