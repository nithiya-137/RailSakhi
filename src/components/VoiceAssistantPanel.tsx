import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Keyboard,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  TrainFront,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { AssistantState, ChatMessage } from '../shared/types.ts';
import { AssistantOrb } from './AssistantOrb.tsx';

import { VoiceWaveform } from './VoiceWaveform.tsx';

interface VoiceAssistantPanelProps {
  t: TranslationBundle;
  assistantState: AssistantState;
  liveTranscript: string;
  messages: ChatMessage[];
  micSupported: boolean;
  micError: string | null;
  ttsNotice?: string | null;
  isSpeaking: boolean;
  speechRate: number;
  aiAvailable: boolean;
  onChangeSpeechRate: (rate: number) => void;
  onStartListening: () => void;
  onStopListening: () => void;
  onSubmitText: (text: string) => void;
  onRepeatLast: () => void;
  onStopSpeaking: () => void;
  onClearChat: () => void;
}

export function VoiceAssistantPanel({
  t,
  assistantState,
  liveTranscript,
  messages,
  micSupported,
  micError,
  ttsNotice,
  isSpeaking,
  speechRate,
  aiAvailable,
  onChangeSpeechRate,
  onStartListening,
  onStopListening,
  onSubmitText,
  onRepeatLast,
  onStopSpeaking,
  onClearChat,
}: VoiceAssistantPanelProps) {
  const [inputText, setInputText] = useState('');
  const [interactionMode, setInteractionMode] = useState<'voice' | 'text'>(
    micSupported ? 'voice' : 'text',
  );
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length, assistantState]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    onSubmitText(trimmed);
    setInputText('');
  };

  const handleOrbClick = () => {
    if (assistantState === 'listening') {
      onStopListening();
    } else {
      onStartListening();
    }
  };

  const handleSwitchMode = (mode: 'voice' | 'text') => {
    setInteractionMode(mode);
    if (mode === 'text') {
      window.setTimeout(() => textInputRef.current?.focus(), 60);
    }
  };

  const stateLabel = t.assistantStates[assistantState];
  const waveActive =
    assistantState === 'listening' ||
    assistantState === 'responding' ||
    assistantState === 'processing';
  const waveTone =
    assistantState === 'responding'
      ? 'emerald'
      : assistantState === 'error'
        ? 'amber'
        : 'cyan';

  return (
    <section
      id="assistant-section"
      aria-label={t.assistantTitle}
      className="surface-card rounded-2xl border border-cyan-500/25 bg-[#091226] p-6 sm:p-8 shadow-2xl"
    >
      {/* Header + Live Waveform + Voice/Text mode switch */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center justify-center rounded-xl border border-cyan-400/25 bg-[#060d1f] px-3 py-1.5">
            <VoiceWaveform active={waveActive} tone={waveTone} bars={10} />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {t.assistantTitle}
            </h2>
            <p className="surface-muted mt-1 text-sm text-slate-200">{t.assistantSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Interaction mode"
            className="inline-flex rounded-xl border border-slate-700/90 bg-[#050b1a] p-1"
          >
            <button
              type="button"
              aria-pressed={interactionMode === 'voice'}
              onClick={() => handleSwitchMode('voice')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                interactionMode === 'voice'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              <span>{t.voiceModeLabel}</span>
            </button>
            <button
              type="button"
              aria-pressed={interactionMode === 'text'}
              onClick={() => handleSwitchMode('text')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                interactionMode === 'text'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              <span>{t.textModeLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unsupported / Mic Error Fallback Notice */}
      {(!micSupported || micError) && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-amber-400/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-100"
        >
          {micError || t.speechUnsupportedBanner}
        </div>
      )}

      {ttsNotice && (
        <div
          role="status"
          className="mt-3 rounded-xl border border-cyan-400/35 bg-cyan-950/35 px-4 py-2.5 text-xs sm:text-sm text-cyan-100"
        >
          {ttsNotice}
        </div>
      )}

      {/* Main Two-Column Split: Voice Studio & Controls (Left) + Conversation History (Right) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div
          className={`lg:col-span-5 flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
            interactionMode === 'voice'
              ? 'border-cyan-500/30 bg-[#060d1f]'
              : 'border-slate-800/90 bg-[#060c1b]'
          }`}
        >
          {interactionMode === 'voice' ? (
            <div className="flex flex-col items-center">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <Mic className="h-3.5 w-3.5" />
                <span>{t.voiceModeLabel}</span>
              </div>

              <AssistantOrb
                state={assistantState}
                stateLabel={stateLabel}
                onClick={handleOrbClick}
              />

              {/* Live Transcript Box */}
              {liveTranscript && (
                <div className="mt-4 w-full rounded-xl border border-cyan-500/35 bg-slate-900/90 px-4 py-2.5 text-sm text-cyan-100">
                  “{liveTranscript}”
                </div>
              )}

              {/* Primary Mic Control Button */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 w-full">
                {assistantState === 'listening' ? (
                  <button
                    type="button"
                    onClick={onStopListening}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                  >
                    <MicOff className="h-4 w-4" />
                    <span>{t.micStop}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStartListening}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:from-cyan-300 hover:to-sky-300 transition-colors whitespace-nowrap"
                  >
                    <Mic className="h-4 w-4" />
                    <span>{t.micStart}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/10 text-cyan-300">
                <Keyboard className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-white">
                {t.textModeLabel}
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-300">
                {t.assistantSubtitle}
              </p>
              <button
                type="button"
                onClick={() => textInputRef.current?.focus()}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap"
              >
                <MessageSquareText className="h-4 w-4" />
                <span>{t.sendBtn}</span>
              </button>
            </div>
          )}

          {/* Voice Playback Controls & Speed */}
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
              <button
                type="button"
                onClick={onRepeatLast}
                disabled={messages.filter((m) => m.sender === 'sakhi').length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.repeatBtn}</span>
              </button>

              <button
                type="button"
                onClick={onStopSpeaking}
                disabled={!isSpeaking}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                {isSpeaking ? (
                  <VolumeX className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{t.stopSpeakingBtn}</span>
              </button>

              <button
                type="button"
                onClick={onClearChat}
                disabled={messages.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearChatBtn}</span>
              </button>
            </div>

            {/* Speech Rate Selector */}
            <div className="flex items-center justify-between gap-3 w-full border-t border-slate-800/80 pt-4 text-xs text-slate-200">
              <span className="font-medium">{t.a11ySpeechRate}</span>
              <div className="flex items-center gap-1">
                {[0.8, 1.0, 1.2].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onChangeSpeechRate(rate)}
                    className={`rounded-md px-2.5 py-1 font-mono tabular-nums transition-colors ${
                      Math.abs(speechRate - rate) < 0.05
                        ? 'bg-cyan-400 text-slate-950 font-semibold'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {rate === 0.8 ? '0.8x' : rate === 1.0 ? '1.0x' : '1.2x'}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-center text-xs text-slate-300">
              {aiAvailable ? t.aiEnhancedNotice : t.aiFallbackNotice}
            </p>
          </div>
        </div>

        {/* Conversation History + Text Input + Quick Prompts */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div
            ref={chatScrollRef}
            aria-live="polite"
            className="scroll-container-gpu h-80 overflow-y-auto rounded-2xl border border-slate-800 bg-[#050b19] p-4 sm:p-5 space-y-4"
          >
            {/* Initial Attractive Welcome Message Bubble from RailSakhi */}
            <div className="flex items-start gap-3">
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300"
              >
                <TrainFront className="h-4 w-4" />
              </div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-cyan-500/25 bg-gradient-to-br from-[#0e1d3d] to-[#09142b] px-4 py-3.5 text-sm leading-relaxed text-slate-100 shadow-md">
                <div className="mb-1.5 flex items-center gap-2 text-xs text-cyan-300">
                  <span className="font-semibold">RailSakhi</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.voiceModeLabel}</span>
                </div>
                <p>{t.assistantWelcome}</p>
              </div>
            </div>

            {/* User & Assistant Conversation Thread */}
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div
                    aria-hidden="true"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                      msg.isAlert
                        ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                        : isUser
                          ? 'border-sky-300/40 bg-sky-400/20 text-sky-200'
                          : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {msg.isAlert ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : isUser ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <TrainFront className="h-4 w-4" />
                    )}
                  </div>

                  <div
                    className={`max-w-[84%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.isAlert
                        ? 'rounded-tl-sm border border-amber-400/60 bg-amber-950/60 text-amber-100'
                        : isUser
                          ? 'rounded-tr-sm bg-gradient-to-br from-cyan-400 to-sky-400 text-slate-950 font-medium shadow-md'
                          : 'rounded-tl-sm border border-slate-700/80 bg-[#0c1732] text-slate-100'
                    }`}
                  >
                    <div
                      className={`mb-1 flex items-center gap-2 text-xs ${
                        isUser ? 'text-slate-900/75' : 'text-slate-300'
                      }`}
                    >
                      <span className="font-semibold">{isUser ? 'You' : 'RailSakhi'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    </div>
                    <p>{msg.text}</p>
                  </div>
                </div>
              );
            })}

            {/* Live Processing / Listening Feedback Indicator */}
            {assistantState === 'processing' && (
              <div className="flex items-start gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300"
                >
                  <TrainFront className="h-4 w-4" />
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-sky-400/30 bg-[#0b1834] px-4 py-2.5 text-xs font-medium text-sky-200">
                  {t.assistantStates.processing}
                </div>
              </div>
            )}
          </div>

          {/* Text Input Composer (Clearly styled for typed interaction) */}
          <form
            onSubmit={handleSubmit}
            className={`flex items-center gap-2 rounded-2xl border p-1.5 transition-colors ${
              interactionMode === 'text'
                ? 'border-cyan-400/65 bg-[#071127] shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                : 'border-slate-800 bg-[#060c1b]'
            }`}
          >
            <label htmlFor="sakhi-text-input" className="sr-only">
              {t.textPlaceholder}
            </label>
            <Keyboard className="ml-2.5 h-4 w-4 shrink-0 text-cyan-400/80 hidden sm:block" />
            <input
              ref={textInputRef}
              id="sakhi-text-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t.textPlaceholder}
              className="min-h-[44px] flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:from-cyan-300 hover:to-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>{t.sendBtn}</span>
            </button>
          </form>

          {/* Quick-Ask Suggestions */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-200">{t.quickPromptsLabel}</p>
            <div className="flex flex-wrap gap-2">
              {t.quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSubmitText(prompt)}
                  className="rounded-xl border border-slate-700/80 bg-[#081126] px-3.5 py-2 text-left text-xs text-slate-200 hover:border-cyan-400/70 hover:bg-[#0d1c3d] hover:text-cyan-100 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
