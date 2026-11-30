import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Compass,
  Contrast,
  Globe,
  Info,
  Languages,
  Mic,
  Navigation,
  ShieldCheck,
  TrainFront,
  Type as TypeIcon,
} from 'lucide-react';
import { JourneyConfirmationCard } from './components/JourneyConfirmationCard.tsx';
import { JourneyDashboard } from './components/JourneyDashboard.tsx';
import { MissedTrainPanel } from './components/MissedTrainPanel.tsx';
import { RailwayViewport3D } from './components/RailwayViewport3D.tsx';
import { SmartHelpSection } from './components/SmartHelpSection.tsx';
import { TrainSelectionList } from './components/TrainSelectionList.tsx';
import { VoiceAssistantPanel } from './components/VoiceAssistantPanel.tsx';
import { VoiceWaveform } from './components/VoiceWaveform.tsx';
import { findStationByCode, findTrainsForRoute } from './data/sampleRailways.ts';
import { useScrollReveal } from './hooks/useScrollReveal.ts';
import { useVoiceAssistant } from './hooks/useVoiceAssistant.ts';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './i18n/translations.ts';
import { processLocalAssistantInput } from './shared/nluEngine.ts';
import type {
  AssistantContextPayload,
  AssistantResponsePayload,
  ChatMessage,
  DemoTrain,
  JourneyDraft,
  LanguageCode,
  PendingSlot,
  PlatformAlert,
  RecentJourneyRecord,
} from './shared/types.ts';

const RECENT_STORAGE_KEY = 'railsakhi_recent_journeys_v1';

const POPULAR_CORRIDORS: { sourceCode: string; destinationCode: string; duration: string }[] = [
  { sourceCode: 'MAS', destinationCode: 'SBC', duration: '5h 45m' },
  { sourceCode: 'NDLS', destinationCode: 'JP', duration: '4h 35m' },
  { sourceCode: 'CSMT', destinationCode: 'PUNE', duration: '3h 15m' },
  { sourceCode: 'MAS', destinationCode: 'MDU', duration: '7h 30m' },
];

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function splitHeroTagline(tagline: string): { lead: string; accent: string } {
  const match = tagline.match(/^(.*?(?:\.|।)\s*)([^.।]+(?:\.|।)?)$/);
  if (!match || !match[1]) {
    return { lead: '', accent: tagline };
  }
  return { lead: match[1], accent: match[2] };
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [aiAvailable, setAiAvailable] = useState(false);

  const [draft, setDraft] = useState<JourneyDraft>({
    sourceCode: null,
    destinationCode: null,
    travelDate: null,
    confirmed: false,
  });
  const [awaitingSlot, setAwaitingSlot] = useState<PendingSlot>(null);
  const [showSetupCard, setShowSetupCard] = useState(false);

  const [selectedTrain, setSelectedTrain] = useState<DemoTrain | null>(null);
  const [currentPlatform, setCurrentPlatform] = useState<string>('2');
  const [platformAlert, setPlatformAlert] = useState<PlatformAlert | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [missedTrainOpen, setMissedTrainOpen] = useState<boolean>(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [recentJourneys, setRecentJourneys] = useState<RecentJourneyRecord[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as RecentJourneyRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [activeSection, setActiveSection] = useState<string>('workspace-section');

  const t = TRANSLATIONS[language];

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.classList.toggle('a11y-large-text', largeText);
    root.classList.toggle('a11y-high-contrast', highContrast);
  }, [language, largeText, highContrast]);

  useEffect(() => {
    const sectionIds = [
      'workspace-section',
      'features-section',
      'how-it-works',
      'help-section',
    ];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-22% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.aiAvailable === 'boolean') {
          setAiAvailable(data.aiAvailable);
        }
      })
      .catch(() => {
        setAiAvailable(false);
      });
  }, []);

  const lastSakhiReply = useMemo(() => {
    const found = [...messages].reverse().find((m) => m.sender === 'sakhi');
    return found?.text ?? null;
  }, [messages]);

  const handleAssistantReplyRef = useCallback(
    async (
      userText: string,
      speakFn: (txt: string) => void,
      setStateFn: (s: 'processing' | 'completed') => void,
    ) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: userText,
        timestamp: formatTimeNow(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setStateFn('processing');

      const contextPayload: AssistantContextPayload = {
        draft,
        selectedTrainId: selectedTrain?.id ?? null,
        currentPlatform: selectedTrain ? currentPlatform : null,
        platformAlert,
        awaitingSlot,
        lastSakhiReply,
        currentStepIndex: stepIndex,
      };

      let result: AssistantResponsePayload;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: userText, language, context: contextPayload }),
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);
        if (!res.ok) throw new Error('Server unavailable');
        result = (await res.json()) as AssistantResponsePayload;
        setAiAvailable(result.aiAvailable);
      } catch {
        window.clearTimeout(timeoutId);
        result = processLocalAssistantInput(userText, language, contextPayload, false);
      }

      setDraft(result.updatedDraft);
      setAwaitingSlot(result.awaitingSlot);

      if (
        result.updatedDraft.sourceCode ||
        result.updatedDraft.destinationCode ||
        result.intent === 'journey_confirm_ready'
      ) {
        setShowSetupCard(true);
      }

      if (result.openMissedTrainFlow) {
        setMissedTrainOpen(true);
      }
      if (result.openHelpSection) {
        document.getElementById('help-section')?.scrollIntoView({ behavior: 'smooth' });
      }

      const sakhiMsg: ChatMessage = {
        id: `s-${Date.now()}`,
        sender: 'sakhi',
        text: result.reply,
        timestamp: formatTimeNow(),
        intent: result.intent,
      };
      setMessages((prev) => [...prev, sakhiMsg]);
      speakFn(result.reply);
    },
    [
      awaitingSlot,
      currentPlatform,
      draft,
      language,
      lastSakhiReply,
      platformAlert,
      selectedTrain,
      stepIndex,
    ],
  );

  const voice = useVoiceAssistant(
    language,
    speechRate,
    (finalTranscript) => {
      void handleAssistantReplyRef(finalTranscript, voice.speak, voice.setAssistantState);
    },
    aiAvailable,
  );

  const handleSubmitText = (text: string) => {
    voice.unlockAudio();
    void handleAssistantReplyRef(text, voice.speak, voice.setAssistantState);
  };

  const availableTrains = useMemo(() => {
    if (!draft.confirmed || !draft.sourceCode || !draft.destinationCode) return [];
    return findTrainsForRoute(draft.sourceCode, draft.destinationCode);
  }, [draft.confirmed, draft.destinationCode, draft.sourceCode]);

  const handleConfirmJourney = () => {
    voice.unlockAudio();
    setDraft((prev) => ({ ...prev, confirmed: true }));
    setSelectedTrain(null);
    setPlatformAlert(null);
    const src = findStationByCode(draft.sourceCode);
    const dst = findStationByCode(draft.destinationCode);
    const srcName = src?.localizedNames[language] || src?.name || '';
    const dstName = dst?.localizedNames[language] || dst?.name || '';

    const confirmSpeech =
      language === 'hi'
        ? `${srcName} से ${dstName} की यात्रा की पुष्टि हो गई है। कृपया नीचे दी गई डेमो ट्रेनों में से एक चुनें।`
        : language === 'ta'
          ? `${srcName} முதல் ${dstName} பயணம் உறுதிப்படுத்தப்பட்டது. கீழே உள்ள மாதிரி ரயில்களில் ஒன்றைத் தேர்ந்தெடுக்கவும்.`
          : `Journey from ${srcName} to ${dstName} confirmed. Please choose a demonstration train below.`;

    setMessages((prev) => [
      ...prev,
      {
        id: `s-confirm-${Date.now()}`,
        sender: 'sakhi',
        text: confirmSpeech,
        timestamp: formatTimeNow(),
      },
    ]);
    voice.speak(confirmSpeech);
  };

  const handleQuickCorridor = (sourceCode: string, destinationCode: string) => {
    voice.unlockAudio();
    const tomorrowLabel =
      language === 'hi' ? 'कल' : language === 'ta' ? 'நாளை' : 'Tomorrow';
    setDraft({
      sourceCode,
      destinationCode,
      travelDate: tomorrowLabel,
      confirmed: false,
    });
    setSelectedTrain(null);
    setPlatformAlert(null);
    setShowSetupCard(true);
    setAwaitingSlot(null);

    const src = findStationByCode(sourceCode);
    const dst = findStationByCode(destinationCode);
    const srcName = src?.localizedNames[language] || src?.name || sourceCode;
    const dstName = dst?.localizedNames[language] || dst?.name || destinationCode;
    const promptMsg =
      language === 'hi'
        ? `${srcName} से ${dstName} (${tomorrowLabel}) की यात्रा तैयार है। कृपया नीचे पुष्टि करें।`
        : language === 'ta'
          ? `${srcName} முதல் ${dstName} (${tomorrowLabel}) பயணம் தயாராக உள்ளது. கீழே உறுதிப்படுத்தவும்.`
          : `Prepared ${srcName} to ${dstName} for ${tomorrowLabel}. Please confirm the details below.`;

    setMessages((prev) => [
      ...prev,
      {
        id: `s-corridor-${Date.now()}`,
        sender: 'sakhi',
        text: promptMsg,
        timestamp: formatTimeNow(),
      },
    ]);
    voice.speak(promptMsg);
  };

  const handleSelectTrain = (train: DemoTrain) => {
    voice.unlockAudio();
    setSelectedTrain(train);
    setCurrentPlatform(train.defaultPlatform);
    setPlatformAlert(null);
    setStepIndex(0);
    setMissedTrainOpen(false);

    const src = findStationByCode(train.sourceCode);
    const dst = findStationByCode(train.destinationCode);
    const srcName = src?.localizedNames[language] || src?.name || train.sourceCode;
    const dstName = dst?.localizedNames[language] || dst?.name || train.destinationCode;

    const record: RecentJourneyRecord = {
      id: `${train.id}-${Date.now()}`,
      sourceName: srcName,
      destinationName: dstName,
      travelDate: draft.travelDate || 'Today',
      trainNumber: train.trainNumber,
      trainName: train.localizedName[language] || train.name,
      savedAt: formatTimeNow(),
    };
    setRecentJourneys((prev) => {
      const next = [record, ...prev.filter((r) => r.trainNumber !== record.trainNumber)].slice(0, 4);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });

    const msg =
      language === 'hi'
        ? `आपने ${train.localizedName.hi} (${train.trainNumber}) चुनी है। प्रस्थान ${train.departureTime}, डेमो प्लेटफॉर्म ${train.defaultPlatform}। ${train.coachGuidance.hi}`
        : language === 'ta'
          ? `நீங்கள் ${train.localizedName.ta} (${train.trainNumber}) தேர்ந்தெடுத்துள்ளீர்கள். புறப்பாடு ${train.departureTime}, மாதிரி பிளாட்பார்ம் ${train.defaultPlatform}. ${train.coachGuidance.ta}`
          : `You selected ${train.name} (${train.trainNumber}), departing at ${train.departureTime} from Demonstration Platform ${train.defaultPlatform}. ${train.coachGuidance.en}`;

    setMessages((prev) => [
      ...prev,
      {
        id: `s-train-${Date.now()}`,
        sender: 'sakhi',
        text: msg,
        timestamp: formatTimeNow(),
      },
    ]);
    voice.speak(msg);
  };

  const handleSimulatePlatformChange = () => {
    if (!selectedTrain) return;
    voice.unlockAudio();
    const prevPf = currentPlatform;
    const nextPf =
      prevPf === selectedTrain.defaultPlatform
        ? selectedTrain.alternatePlatform
        : selectedTrain.defaultPlatform;

    const alertObj: PlatformAlert = {
      id: `alert-${Date.now()}`,
      trainId: selectedTrain.id,
      trainNumber: selectedTrain.trainNumber,
      trainName: selectedTrain.localizedName[language] || selectedTrain.name,
      previousPlatform: prevPf,
      updatedPlatform: nextPf,
      triggeredAt: formatTimeNow(),
      acknowledged: false,
    };

    setCurrentPlatform(nextPf);
    setPlatformAlert(alertObj);

    const spokenAlert =
      language === 'hi'
        ? `ध्यान दें! आपकी चुनी हुई ट्रेन ${selectedTrain.trainNumber} का डेमो प्लेटफॉर्म ${prevPf} से बदलकर प्लेटफॉर्म ${nextPf} हो गया है। कृपया शांत होकर लिफ्ट या फुट-ओवर-ब्रिज से प्लेटफॉर्म ${nextPf} की ओर जाएं।`
        : language === 'ta'
          ? `கவனம்! நீங்கள் தேர்ந்தெடுத்த ரயில் ${selectedTrain.trainNumber} மாதிரி பிளாட்பார்ம் எண் ${prevPf} இலிருந்து பிளாட்பார்ம் எண் ${nextPf} க்கு மாற்றப்பட்டுள்ளது. தயவுசெய்து அமைதியாக லிஃப்ட் அல்லது மேம்பாலம் வழியாக பிளாட்பார்ம் எண் ${nextPf} க்குச் செல்லவும்.`
          : `Attention! The demonstration platform for your selected train ${selectedTrain.trainNumber} has changed from Platform ${prevPf} to Platform ${nextPf}. Please walk calmly toward Platform ${nextPf} using the central lift or foot-over-bridge.`;

    setMessages((prev) => [
      ...prev,
      {
        id: `s-alert-${Date.now()}`,
        sender: 'sakhi',
        text: spokenAlert,
        timestamp: formatTimeNow(),
        isAlert: true,
      },
    ]);
    voice.speak(spokenAlert);
  };

  const handleClearJourney = () => {
    setDraft({ sourceCode: null, destinationCode: null, travelDate: null, confirmed: false });
    setSelectedTrain(null);
    setPlatformAlert(null);
    setCurrentPlatform('2');
    setStepIndex(0);
    setShowSetupCard(false);
    setMissedTrainOpen(false);
    setAwaitingSlot(null);
  };

  const scrollToWorkspace = () => {
    setShowSetupCard(true);
    document.getElementById('workspace-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeroVoiceQuickStart = () => {
    scrollToWorkspace();
    if (voice.micSupported && voice.assistantState !== 'listening') {
      voice.startListening();
    }
  };

  const isVoiceActive =
    voice.assistantState === 'listening' || voice.assistantState === 'responding';
  const taglineParts = splitHeroTagline(t.tagline);
  const featureIcons = [Languages, Navigation, BellRing, ShieldCheck];
  const timelineIcons = [Mic, CheckCircle2, Navigation, TrainFront];
  const featuresReveal = useScrollReveal<HTMLDivElement>();
  const howItWorksReveal = useScrollReveal<HTMLDivElement>();
  const staggerDelays = ['delay-0', 'delay-100', 'delay-200', 'delay-300'] as const;
  const navItems = [
    { id: 'features-section', label: t.navFeatures },
    { id: 'how-it-works', label: t.navHowItWorks },
    { id: 'workspace-section', label: t.navAssistant },
    { id: 'help-section', label: t.navHelp },
  ];

  return (
    <div className="min-h-screen bg-[#030816] text-slate-100">
      {/* Strict 3-Zone Top Bar Contract with Active Section Highlighting */}
      <header className="sticky top-0 z-40 border-b border-cyan-500/15 bg-[#030816]/94">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-3">
          <a
            href="#top"
            className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            Rail<span className="text-cyan-300">Sakhi</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-200"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setActiveSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1 transition-colors duration-200 whitespace-nowrap shrink-0 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-cyan-300 after:transition-transform after:duration-200 after:origin-left ${
                    isActive
                      ? 'text-cyan-300 after:scale-x-100'
                      : 'text-slate-200 hover:text-cyan-200 after:scale-x-0 hover:after:scale-x-100'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={scrollToWorkspace}
              className="min-h-[40px] rounded-xl bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-300 px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:from-cyan-200 hover:to-indigo-200 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
            >
              {t.ctaStart}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Full-Bleed Architectural 3D Railway Terminal */}
      <section
        id="top"
        className="scroll-container-gpu relative flex min-h-[680px] lg:min-h-[86vh] w-full items-center overflow-x-clip border-b border-slate-800/80 py-10 pb-36 sm:py-14 sm:pb-32"
      >
        <div className="scroll-container-gpu absolute inset-0 z-0">
          <RailwayViewport3D
            platformNumber={selectedTrain ? currentPlatform : '2'}
            trainNumber={selectedTrain ? selectedTrain.trainNumber : 'DEMO-12607'}
            isAlertActive={Boolean(platformAlert)}
            isVoiceActive={isVoiceActive}
            showDock={true}
          />
        </div>

        {/* Balanced Editorial Hero Card anchored on left so the 3D express train commands center & right stage */}
        <div className="pointer-events-none relative z-10 mx-auto w-full max-w-[1280px] px-6">
          <div className="relative max-w-[490px]">
            {/* Subtle soft radial cyan + indigo glow backdrop behind Hero card */}
            <div
              aria-hidden="true"
              className="hero-cyan-halo pointer-events-none absolute -inset-8 -z-10 rounded-[2rem]"
            />

            <div className="hero-glass-surface pointer-events-auto relative overflow-hidden rounded-2xl p-5 sm:p-6">
              {/* Subtle drifting internal glass specular sheen */}
              <div
                aria-hidden="true"
                className="hero-glass-sheen pointer-events-none absolute -inset-12 z-0"
              />

              <div className="relative z-10">
                <div className="rounded-xl bg-[#020715]/58 px-3.5 py-3 border border-slate-700/45">
                  <p className="hero-kicker text-xs sm:text-[13px] text-amber-300">
                    {t.heroLineTag}
                  </p>

                  <h1 className="hero-headline mt-2 font-display font-extrabold text-white">
                    {taglineParts.lead}
                    <span className="hero-headline-accent">{taglineParts.accent}</span>
                  </h1>

                  <p className="hero-supporting mt-2.5 max-w-md text-slate-100">
                    {t.supporting}
                  </p>
                </div>

                {/* Ambient Voice Bar */}
                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-cyan-400/30 bg-[#040b1d]/86 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <VoiceWaveform
                      active={isVoiceActive}
                      tone={voice.assistantState === 'listening' ? 'emerald' : 'cyan'}
                      bars={10}
                    />
                    <p className="line-clamp-2 text-xs sm:text-sm font-normal leading-snug text-slate-100">
                      {voice.liveTranscript
                        ? `"${voice.liveTranscript}"`
                        : `"${t.quickPrompts[0]}"`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleHeroVoiceQuickStart}
                    aria-label={t.micStart}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-400/15 text-cyan-200 hover:bg-cyan-300 hover:text-slate-950 transition-colors"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                </div>

                {/* Language Selector Before Starting */}
                <div className="mt-4">
                  <p className="hero-sublabel mb-1.5 flex items-center gap-1.5 text-xs text-slate-200">
                    <Globe className="h-3.5 w-3.5 text-cyan-300" />
                    <span>{t.chooseLanguageLabel}</span>
                  </p>
                  <div
                    role="group"
                    aria-label={t.chooseLanguageLabel}
                    className="inline-flex flex-wrap gap-1 rounded-xl border border-indigo-400/25 bg-[#050c20]/90 p-1"
                  >
                    {SUPPORTED_LANGUAGES.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setLanguage(opt.code)}
                        className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                          language === opt.code
                            ? 'bg-gradient-to-r from-cyan-300 to-sky-300 text-slate-950 font-bold'
                            : 'text-slate-100 hover:bg-slate-800'
                        }`}
                      >
                        {opt.nativeName}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={scrollToWorkspace}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-300 px-5 py-2.5 text-sm font-bold text-slate-950 hover:from-cyan-200 hover:to-indigo-200 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
                  >
                    <Mic className="h-4 w-4" />
                    <span>{t.ctaStart}</span>
                  </button>
                  <a
                    href="#features-section"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-indigo-300/35 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-white hover:border-cyan-300 transition-colors whitespace-nowrap"
                  >
                    <span>{t.ctaExplore}</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>

                <p className="mt-3.5 text-[11px] leading-relaxed text-slate-300">
                  {t.demoDisclaimerShort}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Subtle Hero Scroll Indicator */}
        <a
          href="#workspace-section"
          onClick={() => setActiveSection('workspace-section')}
          className="scroll-cue-bob pointer-events-auto hidden lg:inline-flex absolute bottom-6 right-6 z-20 items-center gap-2 rounded-full border border-cyan-300/25 bg-[#050d22]/85 px-3.5 py-1.5 text-xs font-medium text-cyan-100 hover:border-cyan-300/60 hover:text-white transition-colors whitespace-nowrap"
        >
          <span>{t.scrollCue}</span>
          <ChevronDown className="h-3.5 w-3.5 text-cyan-300" />
        </a>
      </section>

      {/* Main Content Container */}
      <main className="scroll-container-gpu mx-auto max-w-[1280px] space-y-20 px-6 py-14 sm:py-16">
        {/* Accessibility & Language Workspace Toolbar */}
        <section
          aria-label="Accessibility and language controls"
          className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 px-5 py-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <Globe className="h-4 w-4 text-cyan-400" />
              <span>{t.chooseLanguageLabel}:</span>
            </span>
            <div className="flex items-center gap-1.5">
              {SUPPORTED_LANGUAGES.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`min-h-[38px] rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    language === opt.code
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {opt.nativeName}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              aria-pressed={largeText}
              onClick={() => setLargeText((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                largeText
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
              }`}
            >
              <TypeIcon className="h-3.5 w-3.5" />
              <span>{t.a11yLargeText}</span>
            </button>

            <button
              type="button"
              aria-pressed={highContrast}
              onClick={() => setHighContrast((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                highContrast
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
              }`}
            >
              <Contrast className="h-3.5 w-3.5" />
              <span>{t.a11yHighContrast}</span>
            </button>
          </div>
        </section>

        {/* Interactive Journey & Voice Assistant Workspace */}
        <div id="workspace-section" className="space-y-8">
          <VoiceAssistantPanel
            t={t}
            assistantState={voice.assistantState}
            liveTranscript={voice.liveTranscript}
            messages={messages}
            micSupported={voice.micSupported}
            micError={voice.micError}
            ttsNotice={voice.ttsNotice}
            isSpeaking={voice.isSpeaking}
            speechRate={speechRate}
            aiAvailable={aiAvailable}
            onChangeSpeechRate={setSpeechRate}
            onStartListening={voice.startListening}
            onStopListening={voice.stopListening}
            onSubmitText={handleSubmitText}
            onRepeatLast={voice.repeatLast}
            onStopSpeaking={voice.stopSpeaking}
            onClearChat={() => setMessages([])}
          />

          {/* Quick-Start Demonstration Corridors Strip */}
          {!selectedTrain && (
            <section
              aria-label={t.popularRoutesTitle}
              className="surface-card rounded-2xl border border-slate-800 p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                    {t.popularRoutesTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200">{t.popularRoutesSubtitle}</p>
                </div>
                <span className="text-xs font-mono font-medium text-amber-300">{t.demoScheduleBadge}</span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {POPULAR_CORRIDORS.map((corridor) => {
                  const src = findStationByCode(corridor.sourceCode);
                  const dst = findStationByCode(corridor.destinationCode);
                  const srcLabel = src?.localizedNames[language] || corridor.sourceCode;
                  const dstLabel = dst?.localizedNames[language] || corridor.destinationCode;

                  return (
                    <button
                      key={`${corridor.sourceCode}-${corridor.destinationCode}`}
                      type="button"
                      onClick={() =>
                        handleQuickCorridor(corridor.sourceCode, corridor.destinationCode)
                      }
                      className="group flex flex-col justify-between rounded-xl border border-slate-800/95 bg-[#060c1b] p-4 text-left hover:border-cyan-400/70 hover:bg-[#09132a] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.55)] transition-all duration-200"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-300 tabular-nums">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-200">
                          <TrainFront className="h-3.5 w-3.5 text-cyan-400 group-hover:text-cyan-300 transition-colors" />
                          <span>
                            {corridor.sourceCode} → {corridor.destinationCode}
                          </span>
                        </span>
                        <span className="text-cyan-300">{corridor.duration}</span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white group-hover:text-cyan-100 transition-colors">
                          {srcLabel} → {dstLabel}
                        </p>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:translate-x-0.5 group-hover:text-cyan-300 transition-all duration-200" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Journey Setup Confirmation Card */}
          {(showSetupCard ||
            draft.sourceCode ||
            draft.destinationCode ||
            draft.travelDate) &&
            !selectedTrain && (
              <JourneyConfirmationCard
                t={t}
                language={language}
                draft={draft}
                onUpdateDraft={setDraft}
                onConfirm={handleConfirmJourney}
                onCancel={handleClearJourney}
              />
            )}

          {/* Demonstration Train Selection Cards */}
          {draft.confirmed && !selectedTrain && (
            <TrainSelectionList
              t={t}
              language={language}
              trains={availableTrains}
              selectedTrainId={null}
              onSelectTrain={handleSelectTrain}
            />
          )}

          {/* Personalized Journey Dashboard */}
          {selectedTrain && (
            <JourneyDashboard
              t={t}
              language={language}
              draft={draft}
              train={selectedTrain}
              currentPlatform={currentPlatform}
              platformAlert={platformAlert}
              stepIndex={stepIndex}
              onSetStepIndex={setStepIndex}
              onSimulatePlatformChange={handleSimulatePlatformChange}
              onAcknowledgeAlert={() =>
                setPlatformAlert((prev) => (prev ? { ...prev, acknowledged: true } : null))
              }
              onOpenMissedTrain={() => setMissedTrainOpen(true)}
              onClearJourney={handleClearJourney}
              onAskContextPrompt={handleSubmitText}
            />
          )}

          {/* Dedicated Missed Train & Connection Assistance Flow */}
          {missedTrainOpen && (
            <MissedTrainPanel
              t={t}
              language={language}
              draft={draft}
              selectedTrain={selectedTrain}
              onSelectAlternative={handleSelectTrain}
              onClose={() => setMissedTrainOpen(false)}
            />
          )}
        </div>

        {/* Asymmetric Bento Features Section */}
        <section id="features-section" aria-label={t.featuresTitle} className="space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-bold tracking-wide text-amber-300">
              {t.featuresKicker}
            </p>
            <h2
              className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-white"
              style={{ textWrap: 'balance' }}
            >
              {t.featuresTitle}
            </h2>
          </div>

          <div
            ref={featuresReveal.ref}
            className="will-change-transform grid grid-cols-1 gap-5 md:grid-cols-3"
          >
            {t.features.map((feat, idx) => {
              const Icon = featureIcons[idx % featureIcons.length];
              const isWide = idx === 0 || idx === 3;
              const isIndigo = idx % 2 === 1;
              const accentNum = isIndigo ? 'text-indigo-300' : 'text-amber-300';
              const delayClass = staggerDelays[idx % staggerDelays.length];
              return (
                <article
                  key={feat.title}
                  className={`surface-card group transform-gpu will-change-[opacity,transform] flex flex-col justify-between rounded-2xl border border-slate-800/90 hover:border-cyan-400/45 hover:-translate-y-1 transition-[opacity,transform,border-color] duration-500 ease-out p-6 sm:p-7 ${delayClass} ${
                    featuresReveal.isVisible
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-6'
                  } ${isWide ? 'md:col-span-2' : 'md:col-span-1'}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className={`font-mono text-xs font-semibold ${accentNum} tabular-nums`}>
                        0{idx + 1}.
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${
                          isIndigo
                            ? 'border-indigo-400/30 bg-indigo-500/15 text-indigo-300'
                            : 'border-cyan-400/30 bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-xl sm:text-2xl font-bold text-white">
                      {feat.title}
                    </h3>
                    <p className="surface-muted mt-2.5 text-sm sm:text-base leading-relaxed text-slate-200 max-w-xl">
                      {feat.body}
                    </p>
                  </div>

                  {idx === 0 && (
                    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800/80 pt-4 text-xs font-medium text-cyan-200">
                      <span>English (en-IN)</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span>हिन्दी (hi-IN)</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span>தமிழ் (ta-IN)</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works Connected Visual Journey Timeline */}
        <section id="how-it-works" aria-label={t.howItWorksTitle} className="space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-bold tracking-wide text-cyan-300">
              {t.howItWorksKicker}
            </p>
            <h2
              className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-white"
              style={{ textWrap: 'balance' }}
            >
              {t.howItWorksTitle}
            </h2>
          </div>

          <div ref={howItWorksReveal.ref} className="relative">
            {/* Connected horizontal rail line on desktop */}
            <div
              aria-hidden="true"
              className="hidden lg:block pointer-events-none absolute left-[8%] right-[8%] top-[2.65rem] z-0 h-0.5 bg-gradient-to-r from-cyan-400/45 via-sky-400/45 to-emerald-400/50"
            />

            <div className="will-change-transform relative z-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {t.howItWorksSteps.map((item, idx) => {
                const delayClass = staggerDelays[idx % staggerDelays.length];
                const StepIcon = timelineIcons[idx % timelineIcons.length];
                const isLast = idx === t.howItWorksSteps.length - 1;
                return (
                  <div
                    key={item.step}
                    className={`surface-card group transform-gpu will-change-[opacity,transform] relative flex flex-col justify-between rounded-2xl border border-slate-800/90 hover:border-cyan-400/45 hover:-translate-y-1 transition-[opacity,transform,border-color] duration-500 ease-out p-6 ${delayClass} ${
                      howItWorksReveal.isVisible
                        ? 'opacity-100 translate-y-0'
                        : 'opacity-0 translate-y-6'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span
                          aria-hidden="true"
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors ${
                            isLast
                              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                              : 'border-cyan-400/40 bg-[#081533] text-cyan-200 group-hover:border-cyan-300/65'
                          }`}
                        >
                          <StepIcon className="h-5 w-5" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                          0{idx + 1}.
                        </span>
                      </div>

                      <h3 className="mt-5 font-display text-xl sm:text-2xl font-bold text-white">
                        {item.step}
                      </h3>
                      <p className="surface-muted mt-2 text-sm leading-relaxed text-slate-200">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Smart Help, Emergency Guidance, Recent Journeys & FAQs */}
        <SmartHelpSection
          t={t}
          recentJourneys={recentJourneys}
          onSpeakGuidance={(txt) => {
            voice.unlockAudio();
            voice.speak(txt);
          }}
          onSelectRecentJourney={() => {
            scrollToWorkspace();
          }}
        />
      </main>

      {/* Clear Footer with Product Info & Explicit Demonstration Disclaimer */}
      <footer className="border-t border-slate-800 bg-[#030611] py-10">
        <div className="mx-auto max-w-[1280px] space-y-5 px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-white">
              <TrainFront className="h-5 w-5 text-cyan-400" />
              <span className="font-display text-lg font-bold">RailSakhi</span>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-sm text-slate-200">{t.tagline}</span>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                <span>Voice-First Accessibility Companion</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-cyan-400" />
                <span>English · हिन्दी · தமிழ்</span>
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-[#070d1e] p-4 text-xs leading-relaxed text-slate-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p>{t.demoDisclaimerFull}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
