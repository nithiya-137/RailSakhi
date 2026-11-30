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

// Tiny 44-byte silent WAV used to unlock HTMLAudioElement inside a user gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function splitIntoSpeechChunks(text: string, maxLen = 105): string[] {
  const cleaned = text.replace(/[*_`#]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const rawSentences = cleaned.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }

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

function splitForNeuralTts(text: string): string[] {
  const cleaned = text.replace(/[*_`#]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= 210) return [cleaned];

  // Play the first sentence immediately for low latency, then combine remaining sentences
  const sentences = cleaned.split(/(?<=[.!?।])\s+/);
  if (sentences.length <= 1) return [cleaned];

  const batches: string[] = [];
  batches.push(sentences[0]);
  let buf = '';
  for (let i = 1; i < sentences.length; i++) {
    const s = sentences[i];
    if (buf && (buf + ' ' + s).length > 340) {
      batches.push(buf);
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf) batches.push(buf);
  return batches;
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
    if (!v.localService) score += 3;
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
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const activeAudioUrlsRef = useRef<string[]>([]);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const startCheckTimerRef = useRef<number | null>(null);
  const startSpeakTimerRef = useRef<number | null>(null);
  const resumeIntervalRef = useRef<number | null>(null);
  const speechRateRef = useRef<number>(speechRate);
  speechRateRef.current = speechRate;

  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const langConfig =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];

  const getOrCreateAudioElement = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined') return null;
    if (!persistentAudioRef.current) {
      persistentAudioRef.current = new Audio();
      persistentAudioRef.current.preload = 'auto';
    }
    return persistentAudioRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    if (audioUnlockedRef.current) return;
    const audio = getOrCreateAudioElement();
    if (!audio) return;
    try {
      audio.src = SILENT_WAV_DATA_URI;
      audio.volume = 0.01;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 1;
          audioUnlockedRef.current = true;
        }).catch(() => {
          audio.volume = 1;
        });
      }
    } catch {
      audio.volume = 1;
    }
  }, [getOrCreateAudioElement]);

  // Keep playbackRate synced if user changes voice speed mid-playback
  useEffect(() => {
    if (persistentAudioRef.current && isSpeaking) {
      persistentAudioRef.current.playbackRate = speechRate;
    }
  }, [speechRate, isSpeaking]);

  const clearPlaybackTimers = useCallback(() => {
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
    if (startCheckTimerRef.current !== null) {
      window.clearTimeout(startCheckTimerRef.current);
      startCheckTimerRef.current = null;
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

  const cleanupAudioPlayback = useCallback(() => {
    if (persistentAudioRef.current) {
      try {
        persistentAudioRef.current.onended = null;
        persistentAudioRef.current.onerror = null;
        persistentAudioRef.current.onplay = null;
        persistentAudioRef.current.pause();
        persistentAudioRef.current.removeAttribute('src');
        persistentAudioRef.current.load();
      } catch {
        // ignore
      }
    }
    while (activeAudioUrlsRef.current.length > 0) {
      const url = activeAudioUrlsRef.current.pop();
      if (url) URL.revokeObjectURL(url);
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
    cleanupAudioPlayback();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setAssistantState((prev) => (prev === 'responding' ? 'completed' : prev));
  }, [cleanupAudioPlayback, clearPlaybackTimers]);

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

      const chunks = splitIntoSpeechChunks(text, 105);
      if (chunks.length === 0) {
        setIsSpeaking(false);
        setAssistantState('completed');
        return;
      }

      if (synth.paused) {
        synth.resume();
      }
      synth.cancel();

      resumeIntervalRef.current = window.setInterval(() => {
        if (speakSessionRef.current !== sessionId) return;
        if (synth.paused) {
          synth.resume();
        }
      }, 2500);

      const finishAll = () => {
        if (speakSessionRef.current !== sessionId) return;
        clearPlaybackTimers();
        setIsSpeaking(false);
        setAssistantState('completed');
      };

      const speakChunk = (index: number) => {
        if (speakSessionRef.current !== sessionId) return;
        if (index >= chunks.length) {
          finishAll();
          return;
        }

        const chunkText = chunks[index];
        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.lang = matchedVoice?.lang || langConfig.speechLang;
        utterance.rate = speechRateRef.current;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        let started = false;
        let settled = false;

        const finishChunk = () => {
          if (settled || speakSessionRef.current !== sessionId) return;
          settled = true;
          if (watchdogTimerRef.current !== null) {
            window.clearTimeout(watchdogTimerRef.current);
            watchdogTimerRef.current = null;
          }
          if (startCheckTimerRef.current !== null) {
            window.clearTimeout(startCheckTimerRef.current);
            startCheckTimerRef.current = null;
          }
          speakChunk(index + 1);
        };

        // If browser silently blocks or drops speechSynthesis, recover in 1.6s instead of hanging
        startCheckTimerRef.current = window.setTimeout(() => {
          if (settled || speakSessionRef.current !== sessionId) return;
          if (!started && !synth.speaking && !synth.pending) {
            synth.cancel();
            finishAll();
          }
        }, 1600);

        const watchdogMs = Math.max(
          4500,
          Math.min(10500, (chunkText.length * 115) / speechRateRef.current),
        );
        watchdogTimerRef.current = window.setTimeout(finishChunk, watchdogMs);

        utterance.onstart = () => {
          if (speakSessionRef.current !== sessionId) return;
          started = true;
          setIsSpeaking(true);
          setAssistantState('responding');
        };
        utterance.onend = finishChunk;
        utterance.onerror = finishChunk;

        if (synth.paused) {
          synth.resume();
        }
        setIsSpeaking(true);
        setAssistantState('responding');
        synth.speak(utterance);
      };

      startSpeakTimerRef.current = window.setTimeout(() => {
        speakChunk(0);
      }, 35);
    },
    [clearPlaybackTimers, langConfig.code, langConfig.speechLang, ttsSupported],
  );

  const speak = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      lastSpokenTextRef.current = text;
      setTtsNotice(null);

      speakSessionRef.current += 1;
      const sessionId = speakSessionRef.current;
      clearPlaybackTimers();
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
        ttsAbortRef.current = null;
      }
      cleanupAudioPlayback();
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }

      if (!aiAvailable) {
        speakWithBrowserSynthesis(text, sessionId);
        return;
      }

      const batches = splitForNeuralTts(text);
      if (batches.length === 0) {
        setIsSpeaking(false);
        setAssistantState('completed');
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      const fetchTtsBlob = async (batchText: string): Promise<string> => {
        const timeoutId = window.setTimeout(() => controller.abort(), 12000);
        try {
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: batchText, language }),
            signal: controller.signal,
          });
          if (!res.ok) throw new Error('Neural TTS unavailable');
          const blob = await res.blob();
          if (blob.size < 64) throw new Error('Empty audio');
          const url = URL.createObjectURL(blob);
          activeAudioUrlsRef.current.push(url);
          return url;
        } finally {
          window.clearTimeout(timeoutId);
        }
      };

      // Prefetch all batches in parallel so multi-sentence audio plays seamlessly with no gaps
      const batchPromises = batches.map((b) => fetchTtsBlob(b));

      const playBatchIndex = async (idx: number) => {
        if (speakSessionRef.current !== sessionId) return;
        if (idx >= batchPromises.length) {
          clearPlaybackTimers();
          cleanupAudioPlayback();
          setIsSpeaking(false);
          setAssistantState('completed');
          return;
        }

        try {
          const url = await batchPromises[idx];
          if (speakSessionRef.current !== sessionId) return;

          const audio = getOrCreateAudioElement();
          if (!audio) throw new Error('Audio unsupported');

          await new Promise<void>((resolve, reject) => {
            if (speakSessionRef.current !== sessionId) {
              resolve();
              return;
            }
            let settled = false;
            const done = (ok: boolean) => {
              if (settled) return;
              settled = true;
              clearPlaybackTimers();
              audio.onended = null;
              audio.onerror = null;
              audio.onplay = null;
              if (ok) resolve();
              else reject(new Error('Audio playback failed'));
            };

            audio.onplay = () => {
              if (speakSessionRef.current !== sessionId) return;
              setIsSpeaking(true);
              setAssistantState('responding');
            };
            audio.onended = () => done(true);
            audio.onerror = () => done(false);

            const batchLen = batches[idx].length;
            const maxMs = Math.max(8000, Math.min(28000, (batchLen * 140) / speechRateRef.current));
            watchdogTimerRef.current = window.setTimeout(() => done(true), maxMs);

            audio.src = url;
            audio.volume = 1;
            audio.playbackRate = speechRateRef.current;

            const playPromise = audio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
              playPromise.catch(() => done(false));
            }
          });

          if (speakSessionRef.current === sessionId) {
            await playBatchIndex(idx + 1);
          }
        } catch {
          if (speakSessionRef.current !== sessionId) return;
          clearPlaybackTimers();
          cleanupAudioPlayback();
          // Fallback to browser synthesis for any remaining text
          const remaining = batches.slice(idx).join(' ');
          speakWithBrowserSynthesis(remaining, sessionId);
        }
      };

      // Keep state as processing until audio actually starts playing, then switch to responding
      setAssistantState('processing');
      void playBatchIndex(0);
    },
    [
      aiAvailable,
      cleanupAudioPlayback,
      clearPlaybackTimers,
      getOrCreateAudioElement,
      language,
      speakWithBrowserSynthesis,
      ttsSupported,
    ],
  );

  const repeatLast = useCallback(() => {
    unlockAudio();
    if (lastSpokenTextRef.current) {
      speak(lastSpokenTextRef.current);
    }
  }, [speak, unlockAudio]);

  const startListening = useCallback(() => {
    unlockAudio();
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
  }, [langConfig.speechLang, language, stopSpeaking, unlockAudio]);

  useEffect(() => {
    return () => {
      speakSessionRef.current += 1;
      clearPlaybackTimers();
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
      }
      cleanupAudioPlayback();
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
  }, [cleanupAudioPlayback, clearPlaybackTimers]);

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
    unlockAudio,
  };
}
