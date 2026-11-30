import { useState } from 'react';
import { ArrowRight, Calendar, Check, Edit3, MapPin, TrainFront, X } from 'lucide-react';
import { DEMO_STATIONS, findStationByCode } from '../data/sampleRailways.ts';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { JourneyDraft, LanguageCode } from '../shared/types.ts';

interface JourneyConfirmationCardProps {
  t: TranslationBundle;
  language: LanguageCode;
  draft: JourneyDraft;
  onUpdateDraft: (next: JourneyDraft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function JourneyConfirmationCard({
  t,
  language,
  draft,
  onUpdateDraft,
  onConfirm,
  onCancel,
}: JourneyConfirmationCardProps) {
  const [editing, setEditing] = useState(
    !draft.sourceCode || !draft.destinationCode || !draft.travelDate,
  );

  const sourceStation = findStationByCode(draft.sourceCode);
  const destStation = findStationByCode(draft.destinationCode);

  const sourceLabel = sourceStation
    ? sourceStation.localizedNames[language] || sourceStation.name
    : '—';
  const destLabel = destStation
    ? destStation.localizedNames[language] || destStation.name
    : '—';

  const canConfirm =
    Boolean(draft.sourceCode) &&
    Boolean(draft.destinationCode) &&
    draft.sourceCode !== draft.destinationCode &&
    Boolean(draft.travelDate);

  return (
    <div className="surface-card rounded-2xl border border-cyan-400/35 bg-[#0b162e] p-6 sm:p-7 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300"
          >
            <TrainFront className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold text-amber-300">{t.demoScheduleBadge}</p>
            <h3 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-white">
              {t.confirmCardTitle}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400 transition-colors whitespace-nowrap"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>{t.editJourneyBtn}</span>
        </button>
      </div>

      {!editing && canConfirm ? (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#060c1b] p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" />
              <span>{t.fromLabel}</span>
            </div>
            <p className="mt-1.5 text-base font-semibold text-white">{sourceLabel}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#060c1b] p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <ArrowRight className="h-3.5 w-3.5 text-cyan-400" />
              <span>{t.toLabel}</span>
            </div>
            <p className="mt-1.5 text-base font-semibold text-white">{destLabel}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#060c1b] p-4">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Calendar className="h-3.5 w-3.5 text-cyan-400" />
              <span>{t.dateLabel}</span>
            </div>
            <p className="mt-1.5 text-base font-semibold text-white">{draft.travelDate}</p>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="journey-source" className="block text-xs font-medium text-slate-200 mb-1.5">
              {t.fromLabel}
            </label>
            <select
              id="journey-source"
              value={draft.sourceCode || ''}
              onChange={(e) =>
                onUpdateDraft({ ...draft, sourceCode: e.target.value || null, confirmed: false })
              }
              className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#060c1b] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="">Select starting station</option>
              {DEMO_STATIONS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.localizedNames[language] || s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="journey-dest" className="block text-xs font-medium text-slate-200 mb-1.5">
              {t.toLabel}
            </label>
            <select
              id="journey-dest"
              value={draft.destinationCode || ''}
              onChange={(e) =>
                onUpdateDraft({
                  ...draft,
                  destinationCode: e.target.value || null,
                  confirmed: false,
                })
              }
              className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#060c1b] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="">Select destination station</option>
              {DEMO_STATIONS.filter((s) => s.code !== draft.sourceCode).map((s) => (
                <option key={s.code} value={s.code}>
                  {s.localizedNames[language] || s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="journey-date" className="block text-xs font-medium text-slate-200 mb-1.5">
              {t.dateLabel}
            </label>
            <input
              id="journey-date"
              type="text"
              value={draft.travelDate || ''}
              placeholder="Today / Tomorrow / DD-MM-YYYY"
              onChange={(e) =>
                onUpdateDraft({ ...draft, travelDate: e.target.value || null, confirmed: false })
              }
              className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#060c1b] px-3.5 py-2 text-sm text-white placeholder:text-slate-300 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>
      )}

      {draft.sourceCode && draft.destinationCode && draft.sourceCode === draft.destinationCode && (
        <p role="alert" className="mt-4 rounded-xl border border-amber-400/50 bg-amber-950/40 px-4 py-2.5 text-sm text-amber-200">
          {language === 'hi'
            ? 'प्रस्थान और गंतव्य स्टेशन एक ही नहीं हो सकते। कृपया अलग गंतव्य चुनें।'
            : language === 'ta'
              ? 'புறப்படும் நிலையமும் சேரும் நிலையமும் ஒன்றாக இருக்க முடியாது. வேறு நிலையத்தைத் தேர்ந்தெடுக்கவும்.'
              : 'Starting and destination stations cannot be the same. Please select a different destination.'}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
        >
          <X className="h-4 w-4" />
          <span>{t.cancelJourneyBtn}</span>
        </button>

        <button
          type="button"
          disabled={!canConfirm}
          onClick={() => {
            setEditing(false);
            onConfirm();
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-6 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors whitespace-nowrap"
        >
          <Check className="h-4 w-4" />
          <span>{t.confirmJourneyBtn}</span>
        </button>
      </div>
    </div>
  );
}
