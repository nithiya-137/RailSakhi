import { useCallback, useEffect, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../i18n/translations.ts';
import type { AssistantState, LanguageCode } from '../shared/types.ts';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function splitIntoSpeechChunks(text: string, maxLen = 120): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Split by sentence-ending punctuation first
  const rawSentences = cleaned.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }

    // Sub-split long sentences on commas/semicolons/colons
    const clauses = sentence.split(/(?<=[,;:])\s+/);
    let current = '';
    for (const clause of clauses) {
      if (current && (current + ' ' + clause).length > maxLen) {
        chunks.push(current.trim());
        current = clause;
      } else {
        current = current ? `${current} ${clause}` : clause;
      }
    }
    if (current.trim()) {
      // If a single clause is still very long, split by word boundary
      if (current.length > maxLen) {
        const words = current.split(' ');
        let buf = '';
        for (const w of words) {
          if (buf && (buf + ' ' + w).length > maxLen) {
            chunks.push(buf.trim());
            buf = w;
          } else {
            buf = buf ? `${buf} ${w}` : w;
          }
        }
        if (buf.trim()) chunks.push(buf.trim());
      } else {
        chunks.push(current.trim());
      }
    }
  }

  return chunks.filter(Boolean);
}

function normalizeLangTag(tag: string): string {
  return tag.replace('_', '-').toLowerCase().trim();
}

function findBestVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  langCode: LanguageCode,
  speechLang: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const targetLocale = normalizeLangTag(speechLang);

  const nameMatchers: Record<LanguageCode, RegExp> = {
    ta: /tamil|தமிழ்|valluvar|pallavi|vani|kanmani|anbu/i,
    hi: /hindi|हिन्दी|lekha|swara|madhur|kalpana|hemant/i,
    en: /en-in|india|rishi|veena|neerja|prabhat|heera|natural/i,
  };

  const candidates = voices.filter((v) => {
    const vLang = normalizeLangTag(v.lang);
    return (
      vLang === targetLocale ||
      vLang === langCode ||
      vLang.startsWith(`${langCode}-`) ||
      nameMatchers[langCode].test(v.name)
    );
  });

  if (candidates.length === 0) {
    return null;
  }

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    let score = 0;
    const vLang = normalizeLangTag(v.lang);
    if (vLang === targetLocale) score += 20;
    else if (vLang.startsWith(`${langCode}-`)) score += 12;
    if (/google|microsoft|apple|natural|online/i.test(v.name)) score += 10;
    if (langCode === 'en' && vLang === 'en-in') score += 8;
    if (!v.localService) score += 3; // cloud voices usually have cleaner accent
    return score;
  };

  candidates.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return candidates[0];
}

export function useVoiceAssistant(
  language: LanguageCode,
  speechRate: number,
  onFinalTranscript: (transcript: string) => void,
  aiAvailable = false,
) {
  const [assistantState, setAssistantState] = useState<AssistantState>('idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [ttsSupported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  );
  const [micError, setMicError] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const lastSpokenTextRef = useRef<string>('');
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speakSessionRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const startSpeakTimerRef = useRef<number | null>(null);
  const resumeIntervalRef = useRef<number | null>(null);

  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const langConfig =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];

  const clearPlaybackTimers = useCallback(() => {
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
    if (startSpeakTimerRef.current !== null) {
      window.clearTimeout(startSpeakTimerRef.current);
      startSpeakTimerRef.current = null;
    }
    if (resumeIntervalRef.current !== null) {
      window.clearInterval(resumeIntervalRef.current);
      resumeIntervalRef.current = null;
    }
  }, []);

  const cleanupAudioElement = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.src = '';
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  // Load and listen for browser speechSynthesis voices
  useEffect(() => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      const list = synth.getVoices();
      if (list.length > 0) {
        voicesRef.current = list;
      }
    };
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    clearPlaybackTimers();
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    cleanupAudioElement();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setAssistantState((prev) => (prev === 'responding' ? 'completed' : prev));
  }, [cleanupAudioElement, clearPlaybackTimers]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
  }, []);

  // Cancel any active speech or mic capture when language changes
  useEffect(() => {
    stopSpeaking();
    stopListening();
    setMicError(null);
    setTtsNotice(null);
  }, [language, stopListening, stopSpeaking]);

  const speakWithBrowserSynthesis = useCallback(
    (text: string, sessionId: number) => {
      if (!ttsSupported) {
        setIsSpeaking(false);
        setAssistantState('completed');
        return;
      }

      const synth = window.speechSynthesis;
      const latestVoices = synth.getVoices();
      if (latestVoices.length > 0) {
        voicesRef.current = latestVoices;
      }
      const voices = voicesRef.current;
      const matchedVoice = findBestVoiceForLanguage(
        voices,
        langConfig.code,
        langConfig.speechLang,
      );

      // Avoid speaking Tamil or Hindi Unicode through a mismatched English voice
      if ((langConfig.code === 'ta' || langConfig.code === 'hi') && voices.length > 0 && !matchedVoice) {
        setTtsNotice(
          langConfig.code === 'ta'
            ? 'இந்த உலாவியில் தமிழ் குரல் தொகுப்பு நிறுவப்படவில்லை; எழுத்து வழிகாட்டல் கீழே காட்டப்பட்டுள்ளது.'
            : 'इस ब्राउज़र में हिंदी वॉइस पैक उपलब्ध नहीं है; उत्तर स्क्रीन पर दिखाया गया है।',
        );
        setIsSpeaking(false);
        setAssistantState('completed');
        return;
      }

      const chunks = splitIntoSpeechChunks(text, 120);
      if (chunks.length === 0) {
        setIsSpeaking(false);
        setAssistantState('completed');
        return;
      }

      synth.cancel();

      // Chrome resume keepalive prevents the ~15s speechSynthesis silent pause bug
      resumeIntervalRef.current = window.setInterval(() => {
        if (speakSessionRef.current !== sessionId) return;
        if (synth.speaking && synth.paused) {
          synth.resume();
        }
      }, 3500);

      const speakChunk = (index: number) => {
        if (speakSessionRef.current !== sessionId) return;
        if (index >= chunks.length) {
          clearPlaybackTimers();
          setIsSpeaking(false);
          setAssistantState('completed');
          return;
        }

        const chunkText = chunks[index];
        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.lang = matchedVoice?.lang || langConfig.speechLang;
        utterance.rate = speechRate;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        let settled = false;
        const finishChunk = () => {
          if (settled || speakSessionRef.current !== sessionId) return;
          settled = true;
          if (watchdogTimerRef.current !== null) {
            window.clearTimeout(watchdogTimerRef.current);
            watchdogTimerRef.current = null;
          }
          speakChunk(index + 1);
        };

        // Safety watchdog ensures a missed onend never leaves the assistant stuck mid-answer
        const watchdogMs = Math.max(6500, Math.min(18000, (chunkText.length * 165) / speechRate));
        watchdogTimerRef.current = window.setTimeout(finishChunk, watchdogMs);

        utterance.onstart = () => {
          if (speakSessionRef.current !== sessionId) return;
          setIsSpeaking(true);
          setAssistantState('responding');
        };
        utterance.onend = finishChunk;
        utterance.onerror = finishChunk;

        setIsSpeaking(true);
        setAssistantState('responding');
        synth.speak(utterance);
      };

      // Small delay after cancel() avoids Chromium dropping the newly queued utterance
      startSpeakTimerRef.current = window.setTimeout(() => {
        speakChunk(0);
      }, 50);
    },
    [clearPlaybackTimers, langConfig.code, langConfig.speechLang, speechRate, ttsSupported],
  );

  const speak = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      lastSpokenTextRef.current = text;
      setTtsNotice(null);

      // Cancel any prior audio or synthesis cleanly
      speakSessionRef.current += 1;
      const sessionId = speakSessionRef.current;
      clearPlaybackTimers();
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
        ttsAbortRef.current = null;
      }
      cleanupAudioElement();
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }

      if (!aiAvailable) {
        speakWithBrowserSynthesis(text, sessionId);
        return;
      }

      // Use server neural TTS (Gemini TTS) for authentic Tamil/Hindi/Indian English accents
      const controller = new AbortController();
      ttsAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 8500);

      setIsSpeaking(true);
      setAssistantState('responding');

      fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
        signal: controller.signal,
      })
        .then(async (res) => {
          window.clearTimeout(timeoutId);
          if (speakSessionRef.current !== sessionId) return;
          if (!res.ok) {
            throw new Error('Neural TTS unavailable');
          }
          const blob = await res.blob();
          if (speakSessionRef.current !== sessionId || blob.size < 64) {
            throw new Error('Empty audio');
          }
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audio.playbackRate = speechRate;
          audioRef.current = audio;

          let completed = false;
          const finishAudio = () => {
            if (completed || speakSessionRef.current !== sessionId) return;
            completed = true;
            clearPlaybackTimers();
            cleanupAudioElement();
            setIsSpeaking(false);
            setAssistantState('completed');
          };

          audio.onended = finishAudio;
          audio.onerror = () => {
            if (completed || speakSessionRef.current !== sessionId) return;
            completed = true;
            clearPlaybackTimers();
            cleanupAudioElement();
            speakWithBrowserSynthesis(text, sessionId);
          };

          // Safety watchdog in case audio element stalls on ended event
          const maxAudioMs = Math.max(12000, Math.min(45000, (text.length * 150) / speechRate));
          watchdogTimerRef.current = window.setTimeout(finishAudio, maxAudioMs);

          await audio.play();
        })
        .catch(() => {
          window.clearTimeout(timeoutId);
          if (speakSessionRef.current !== sessionId) return;
          speakWithBrowserSynthesis(text, sessionId);
        });
    },
    [
      aiAvailable,
      cleanupAudioElement,
      clearPlaybackTimers,
      language,
      speakWithBrowserSynthesis,
      speechRate,
      ttsSupported,
    ],
  );

  const repeatLast = useCallback(() => {
    if (lastSpokenTextRef.current) {
      speak(lastSpokenTextRef.current);
    }
  }, [speak]);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setAssistantState('error');
      setMicError(
        language === 'hi'
          ? 'इस ब्राउज़र में माइक्रोफ़ोन स्पीच पहचान उपलब्ध नहीं है। कृपया नीचे टाइप करें।'
          : language === 'ta'
            ? 'இந்த உலாவியில் குரல் அங்கீகாரம் இல்லை. கீழே தட்டச்சு செய்யவும்.'
            : 'Speech recognition is not supported in this browser. Please use the text box below.',
      );
      return;
    }

    stopSpeaking();
    setMicError(null);
    setTtsNotice(null);
    setLiveTranscript('');

    try {
      const rec = new Ctor();
      rec.lang = langConfig.speechLang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      let latestFinal = '';
      let latestCombined = '';
      let hadError = false;
      let submitted = false;

      rec.onstart = () => {
        setAssistantState('listening');
      };

      rec.onresult = (event) => {
        let finalStr = '';
        let interimStr = '';
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalStr += piece + ' ';
          } else {
            interimStr += piece + ' ';
          }
        }
        latestFinal = finalStr.trim();
        latestCombined = `${finalStr} ${interimStr}`.replace(/\s+/g, ' ').trim();
        setLiveTranscript(latestCombined);
      };

      rec.onerror = (event) => {
        hadError = true;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setAssistantState('error');
          setMicError(
            language === 'hi'
              ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। आप नीचे लिखकर बात कर सकते हैं।'
              : language === 'ta'
                ? 'மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. கீழே தட்டச்சு செய்து பேசலாம்.'
                : 'Microphone permission was denied. You can continue using text input below.',
          );
        } else if (event.error === 'language-not-supported') {
          setAssistantState('error');
          setMicError(
            language === 'hi'
              ? 'इस ब्राउज़र में हिंदी वॉइस पहचान समर्थित नहीं है। कृपया नीचे टाइप करें।'
              : language === 'ta'
                ? 'இந்த உலாவியில் தமிழ் குரல் அடையாளம் ஆதரிக்கப்படவில்லை. கீழே தமிழ் அல்லது ஆங்கிலத்தில் தட்டச்சு செய்யவும்.'
                : 'Speech recognition for this language is not supported in this browser. Please type below.',
          );
        } else if (event.error === 'no-speech' || event.error === 'aborted') {
          // If interim words were already captured before abort/end, let onend submit them
          if (!latestCombined) {
            setAssistantState('error');
            setMicError(
              language === 'hi'
                ? 'आवाज़ स्पष्ट नहीं सुनाई दी। कृपया थोड़ा धीरे बोलें या नीचे लिखें।'
                : language === 'ta'
                  ? 'குரல் தெளிவாகக் கேட்கவில்லை. தயவுசெய்து மீண்டும் பேசவும் அல்லது கீழே தட்டச்சு செய்யவும்.'
                  : 'Could not hear speech clearly. Please speak calmly again or use text input below.',
            );
          }
        } else if (event.error === 'audio-capture') {
          setAssistantState('error');
          setMicError(
            language === 'hi'
              ? 'माइक्रोफ़ोन उपलब्ध नहीं है। कृपया नीचे टाइप करें।'
              : language === 'ta'
                ? 'மைக்ரோஃபோன் கண்டறியப்படவில்லை. கீழே தட்டச்சு செய்யவும்.'
                : 'No microphone was detected. Please type your message below.',
          );
        } else {
          setAssistantState('error');
          setMicError(
            language === 'hi'
              ? 'वॉइस इनपुट अस्थायी रूप से अनुपलब्ध है। कृपया नीचे लिखें।'
              : language === 'ta'
                ? 'குரல் உள்ளீடு தற்காலிகமாக கிடைக்கவில்லை. கீழே தட்டச்சு செய்யவும்.'
                : 'Voice input is temporarily unavailable. Please use text input below.',
          );
        }
      };

      rec.onend = () => {
        recognitionRef.current = null;
        if (submitted) return;
        // Include interim transcript if browser ended before promoting last phrase to isFinal
        const cleaned = (latestFinal || latestCombined).trim();
        if (cleaned) {
          submitted = true;
          setMicError(null);
          setAssistantState('processing');
          onFinalRef.current(cleaned);
        } else if (!hadError) {
          setAssistantState('error');
          setMicError(
            language === 'hi'
              ? 'आपकी बात समझ में नहीं आई। कृपया फिर से बोलें या नीचे टाइप करें।'
              : language === 'ta'
                ? 'பேசியது தெளிவாகப் புரியவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது கீழே தட்டச்சு செய்யவும்.'
                : 'Speech was unclear or too quiet. Please try speaking again or type below.',
          );
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setAssistantState('error');
      setMicError('Unable to start microphone. Please use text input below.');
    }
  }, [langConfig.speechLang, language, stopSpeaking]);

  useEffect(() => {
    return () => {
      speakSessionRef.current += 1;
      clearPlaybackTimers();
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
      }
      cleanupAudioElement();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cleanupAudioElement, clearPlaybackTimers]);

  return {
    assistantState,
    setAssistantState,
    liveTranscript,
    micSupported,
    ttsSupported,
    micError,
    setMicError,
    ttsNotice,
    isSpeaking,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    repeatLast,
  };
}
