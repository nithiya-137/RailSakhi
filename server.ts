import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { DEMO_TRAINS, findStationByCode } from './src/data/sampleRailways.ts';
import { processLocalAssistantInput } from './src/shared/nluEngine.ts';
import type { AssistantContextPayload, LanguageCode } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function hasValidGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!hasValidGeminiKey()) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

let aiTtsClient: GoogleGenAI | null = null;
function getGeminiTtsClient(): GoogleGenAI | null {
  if (!hasValidGeminiKey()) return null;
  if (!aiTtsClient) {
    aiTtsClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiTtsClient;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error('Request timed out')), ms);
    }),
  ]);
}

function buildContextSummary(context: AssistantContextPayload): string {
  const parts: string[] = [];
  const src = findStationByCode(context.draft.sourceCode);
  const dst = findStationByCode(context.draft.destinationCode);
  if (src || dst) {
    parts.push(
      `Journey draft: from ${src ? src.name : 'unset'} to ${dst ? dst.name : 'unset'}${
        context.draft.travelDate ? ` on ${context.draft.travelDate}` : ''
      } (${context.draft.confirmed ? 'confirmed' : 'not yet confirmed'}).`,
    );
  }
  const train = context.selectedTrainId
    ? DEMO_TRAINS.find((t) => t.id === context.selectedTrainId)
    : undefined;
  if (train) {
    const pf = context.currentPlatform || train.defaultPlatform;
    parts.push(
      `Selected demo train: ${train.name} (${train.trainNumber}), departs ${train.departureTime}, arrives ${train.arrivalTime}, current demo platform ${pf}. Coach note: ${train.coachGuidance.en}`,
    );
  }
  if (context.platformAlert) {
    parts.push(
      `Active simulated platform alert: changed from Platform ${context.platformAlert.previousPlatform} to Platform ${context.platformAlert.updatedPlatform}.`,
    );
  }
  return parts.length > 0 ? parts.join(' ') : 'No journey or train selected yet.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiAvailable: hasValidGeminiKey(),
      mode: hasValidGeminiKey() ? 'gemini-assisted' : 'local-fallback',
    });
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const body = req.body as {
        text?: string;
        language?: LanguageCode;
        context?: AssistantContextPayload;
      };

      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      const language: LanguageCode =
        body?.language === 'hi' || body?.language === 'ta' ? body.language : 'en';

      const defaultContext: AssistantContextPayload = {
        draft: { sourceCode: null, destinationCode: null, travelDate: null, confirmed: false },
        selectedTrainId: null,
        currentPlatform: null,
        platformAlert: null,
        awaitingSlot: null,
        lastSakhiReply: null,
        currentStepIndex: 0,
      };

      const context = body?.context ?? defaultContext;
      if (!text) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const aiAvailable = hasValidGeminiKey();
      const localResult = processLocalAssistantInput(text, language, context, aiAvailable);

      // For repeat or deterministic journey slot-collection/confirmation, local response is instant and exact.
      // For any other question (station help, general questions, contextual guidance), let Gemini answer thoroughly and directly.
      const client = getGeminiClient();
      const shouldUseGemini =
        Boolean(client) &&
        localResult.intent !== 'repeat' &&
        localResult.intent !== 'journey_collect' &&
        localResult.intent !== 'journey_confirm_ready';

      if (client && shouldUseGemini) {
        try {
          const langLabel =
            language === 'hi'
              ? 'Hindi in Devanagari script'
              : language === 'ta'
                ? 'natural spoken Tamil in Tamil script (தமிழ்) with clear spacing around numbers'
                : 'clear, simple Indian English';
          const contextSummary = buildContextSummary(context);

          const isGroundedFactIntent =
            localResult.intent === 'platform_query' ||
            localResult.intent === 'missed_train' ||
            localResult.intent === 'next_step_query';

          const prompt = isGroundedFactIntent
            ? `Active Context: ${contextSummary}\nUser asked (${langLabel}): "${text}"\nGrounded railway facts to preserve accurately: "${localResult.reply}"\nRespond directly and completely in ${langLabel}.`
            : `Active Context: ${contextSummary}\nUser asked (${langLabel}): "${text}"\nAnswer the user's question completely, warmly, and clearly in ${langLabel}. If helpful, also mention how RailSakhi can guide their station or train journey.`;

          const geminiRes = await withTimeout(
            client.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: prompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                maxOutputTokens: 512,
                systemInstruction:
                  `You are RailSakhi, a calm, reassuring, knowledgeable railway journey companion for elderly and first-time passengers. ` +
                  `Always answer the user's question directly and completely in 2 to 4 clear, natural sentences in ${langLabel}. ` +
                  `Never refuse general or travel questions and never leave a sentence unfinished. ` +
                  `Never invent live Indian Railways schedules, unverified train numbers, or unverified phone numbers — treat any active train/platform context as demonstration data.`,
              },
            }),
            8000,
          );

          const refined = geminiRes.text?.trim();
          if (refined) {
            res.json({
              ...localResult,
              reply: refined,
              source: 'gemini-assisted',
              aiAvailable: true,
            });
            return;
          }
        } catch {
          // Graceful fallback to local deterministic NLU response
        }
      }

      res.json(localResult);
    } catch (err) {
      console.error('Assistant route error:', err);
      res.status(500).json({
        error: 'Unable to process request right now. Please try again.',
      });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const client = getGeminiTtsClient();
      if (!client) {
        res.status(503).json({ fallback: true, error: 'Neural TTS unavailable without API key.' });
        return;
      }

      const body = req.body as { text?: string; language?: LanguageCode };
      const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
      const text = rawText
        .replace(/[*_`#]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const language: LanguageCode =
        body?.language === 'hi' || body?.language === 'ta' ? body.language : 'en';

      if (!text) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const stylePrompt =
        language === 'ta'
          ? 'Warm, calm, clear native Tamil speaker (ta-IN) with natural Tamil accent and unhurried pace for passengers'
          : language === 'hi'
            ? 'Warm, calm, clear native Hindi speaker (hi-IN) with natural pronunciation and unhurried pace'
            : 'Warm, calm, reassuring Indian English speaker (en-IN) with clear articulation';

      const callTts = async (withMetadata: boolean) => {
        const part = withMetadata
          ? {
              text: text.slice(0, 900),
              speechMetadata: {
                style: stylePrompt,
              },
            }
          : {
              text:
                language === 'ta'
                  ? `Speak naturally in Tamil: ${text.slice(0, 900)}`
                  : language === 'hi'
                    ? `Speak naturally in Hindi: ${text.slice(0, 900)}`
                    : text.slice(0, 900),
            };

        return withTimeout(
          client.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [{ role: 'user', parts: [part] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
              },
            },
          }),
          12000,
        );
      };

      let ttsResponse;
      try {
        ttsResponse = await callTts(true);
      } catch {
        ttsResponse = await callTts(false);
      }

      const base64Audio =
        ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ fallback: true, error: 'Empty TTS audio payload.' });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('TTS synthesis error:', msg);
      res.status(503).json({ fallback: true, error: `TTS synthesis fallback triggered: ${msg}` });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { maxAge: '1d' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      resFallbackNotice(app);
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `RailSakhi server running on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`,
    );
  });
}

function resFallbackNotice(app: express.Express) {
  app.get('*', (_req, res) => {
    res.status(503).send('RailSakhi production build not found. Run npm run build first.');
  });
}

startServer().catch((err) => {
  console.error('Failed to start RailSakhi server:', err);
  process.exit(1);
});
