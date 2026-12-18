import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Dedicated module-scope v1beta Gemini client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface DialogueLineSpec {
  id: number;
  speaker: 'passenger' | 'driver' | 'staff' | 'helper' | 'other_driver';
  voice: string;
  text: string;
  style: string;
}

const DIALOGUE_LINES: DialogueLineSpec[] = [
  {
    id: 0,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'ওই মামা, টগুমগু প্যারেন্টিং হাবে যাবেন?',
    style:
      'Natural young Bangladeshi male commuter in Dhaka calling out casually and warmly to a rickshaw puller in authentic colloquial Bangladeshi Bengali, realistic everyday street speech',
  },
  {
    id: 1,
    speaker: 'driver',
    voice: 'Fenrir',
    text: 'চলেন।',
    style:
      'Warm, grounded middle-aged Bangladeshi male rickshaw puller in Dhaka replying casually and briefly in authentic colloquial Bangladeshi Bengali, natural Dhaka street voice',
  },
  {
    id: 2,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'কত?',
    style:
      'Natural young Bangladeshi male commuter in Dhaka asking the rickshaw fare briefly and casually in authentic colloquial Bangladeshi Bengali',
  },
  {
    id: 3,
    speaker: 'driver',
    voice: 'Fenrir',
    text: 'চল্লিশ টাকা।',
    style:
      'Warm, grounded middle-aged Bangladeshi male rickshaw puller in Dhaka stating the fare casually and clearly in authentic colloquial Bangladeshi Bengali',
  },
  // Inside ToguMogu Family & Kids Shop — Customer & Shop Staff Bangla Q&A
  {
    id: 4,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'ভাইয়া, ডায়াপার আর বাচ্চাদের বই কোন দিকে?',
    style:
      'Polite, friendly young Bangladeshi parent inside a baby shop in Dhaka asking a store assistant naturally in colloquial Bangladeshi Bengali',
  },
  {
    id: 5,
    speaker: 'staff',
    voice: 'Kore',
    text: 'ডায়াপার বাম পাশের শেলফে, আর বাচ্চাদের বই ও স্ট্রলার ডান পাশের আইলে আছে।',
    style:
      'Warm, welcoming, helpful Bangladeshi retail store staff inside ToguMogu Parenting Hub speaking clearly and politely in natural Dhaka Bengali',
  },
  {
    id: 6,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'ভাইয়া, বেবি ডায়াপার কোন দিকে?',
    style:
      'Polite young Bangladeshi parent inside a kids store asking a staff member casually in natural Dhaka Bengali',
  },
  {
    id: 7,
    speaker: 'staff',
    voice: 'Kore',
    text: 'বাম পাশের শেলফেই সব ব্র্যান্ডের বেবি ডায়াপার সাজানো আছে, চলুন দেখে নিন।',
    style:
      'Warm, helpful Bangladeshi store assistant guiding a customer cheerfully in natural Dhaka Bengali',
  },
  {
    id: 8,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'বাচ্চাদের গল্পের বই কোন দিকে?',
    style:
      'Polite young Bangladeshi parent inside a kids store asking cheerfully in natural Dhaka Bengali',
  },
  {
    id: 9,
    speaker: 'staff',
    voice: 'Kore',
    text: 'ডান পাশের আইলেই বাচ্চাদের গল্পের বই আর স্ট্রলার রাখা আছে।',
    style:
      'Warm, welcoming Bangladeshi store assistant replying clearly and kindly in natural Dhaka Bengali',
  },
  // Authentic Dhaka Leguna Helper ("হেল্পার") calling out for passengers every 3-4 seconds while riding!
  {
    id: 10,
    speaker: 'helper',
    voice: 'Charon',
    text: 'টগুমগু প্যারেন্টিং হাব গেলে একজন!',
    style:
      'Energetic young Bangladeshi Leguna helper in Dhaka hanging off the rear footboard, shouting out rhythmically and cheerfully to street passengers in authentic colloquial Dhaka street Bengali',
  },
  {
    id: 11,
    speaker: 'helper',
    voice: 'Charon',
    text: 'ওই মামা, সিট খালি! একজন গেলে আসেন, প্যারেন্টিং হাব!',
    style:
      'Lively, fast-paced Bangladeshi Leguna conductor in Dhaka calling out warmly and urgently to passersby on the roadside in authentic colloquial Dhaka street Bengali',
  },
  {
    id: 12,
    speaker: 'helper',
    voice: 'Charon',
    text: 'ওই একজন, একজন! টগুমগু আসেন, সিট খালি!',
    style:
      'Enthusiastic Dhaka Leguna helper chanting rhythmically from the back step of a moving Leguna to pick up one last passenger, authentic Bangladeshi street voice',
  },
  // Leguna arrival 10-taka fare payment at ToguMogu Parenting Hub
  {
    id: 13,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'মামা, কত?',
    style:
      'Casual, friendly young Bangladeshi commuter stepping off a Leguna in Dhaka asking the helper the fare in natural colloquial Bengali',
  },
  {
    id: 14,
    speaker: 'helper',
    voice: 'Charon',
    text: 'দশ টাকা দেন।',
    style:
      'Casual, brisk Dhaka Leguna helper replying the fare clearly and naturally in authentic colloquial Bangladeshi Bengali',
  },
  // Manual-drive game mode: startled / angry Dhaka street driver reactions on collision & near-miss
  {
    id: 15,
    speaker: 'other_driver',
    voice: 'Fenrir',
    text: 'ওই মামা, চোখে দেখেন না?!',
    style:
      'Startled, exasperated Bangladeshi street driver in Dhaka yelling out suddenly after another vehicle bumps his car, dramatic authentic Dhaka traffic voice',
  },
  {
    id: 16,
    speaker: 'other_driver',
    voice: 'Fenrir',
    text: 'কামটা করলেন কী?! গাড়ি লাগায় দিলেন!',
    style:
      'Frustrated, expressive Dhaka driver shouting out immediately after a fender bender in busy traffic, authentic colloquial Bangladeshi Bengali',
  },
  {
    id: 17,
    speaker: 'other_driver',
    voice: 'Charon',
    text: 'আরে মামা, আরেকটু হলেই তো লাগায় দিতেন! কামটা করলেন কী?!',
    style:
      'Shocked, loud Dhaka driver reacting to a terrifyingly close near-miss swerve in street traffic, authentic colloquial Bangladeshi Bengali',
  },
  // ToguMogu Shop Reception Checkout & Billing dialogue
  {
    id: 18,
    speaker: 'passenger',
    voice: 'Puck',
    text: 'ভাইয়া, এগুলোর বিল করেন।',
    style:
      'Polite, friendly young Bangladeshi parent standing at the reception checkout counter in a Dhaka kids shop asking the cashier to bill the basket items in natural colloquial Bengali',
  },
  {
    id: 19,
    speaker: 'staff',
    voice: 'Kore',
    text: 'জি ভাইয়া, হয়ে গেছে—আপনার মোট বিল এক হাজার চারশো পঞ্চাশ টাকা। ধন্যবাদ!',
    style:
      'Warm, cheerful Bangladeshi cashier at ToguMogu Parenting Hub reception counter completing a checkout bill politely in natural Dhaka Bengali',
  },
];

// In-memory + local disk WAV cache + serialized synthesis queue so bursts never hit 429 rate limits
const CACHE_DIR = path.join(os.tmpdir(), 'togumogu-tts-cache-v1');
const wavCache = new Map<number, Buffer>();
const inFlight = new Map<number, Promise<Buffer>>();
let synthesisQueue: Promise<unknown> = Promise.resolve();

function enqueueSynthesis<T>(task: () => Promise<T>): Promise<T> {
  const next = synthesisQueue.then(task, task);
  synthesisQueue = next.catch(() => {});
  return next;
}

let liteCooldownUntil = 0;

async function synthesizeDialogueLine(line: DialogueLineSpec): Promise<Buffer> {
  const cached = wavCache.get(line.id);
  if (cached) return cached;

  const existing = inFlight.get(line.id);
  if (existing) return existing;

  const promise = (async () => {
    const cacheFile = path.join(CACHE_DIR, `line-${line.id}.wav`);
    try {
      const diskBytes = await fs.readFile(cacheFile);
      if (diskBytes.length > 44) {
        wavCache.set(line.id, diskBytes);
        return diskBytes;
      }
    } catch {
      // Cache miss on disk; synthesize via Gemini TTS
    }

    const wavBuffer = await enqueueSynthesis(async () => {
      const requestAudio = async (
        model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts',
        includeLanguage: boolean
      ): Promise<Buffer> => {
        const speechEntry: { voice: string; language?: string } = includeLanguage
          ? { language: 'bn-BD', voice: line.voice }
          : { voice: line.voice };

        const interaction = await audioAi.interactions.create({
          model,
          input: [
            {
              type: 'text',
              text: line.text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: line.style,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [speechEntry],
          },
          store: false,
        });

        const base64Audio = interaction.output_audio?.data;
        if (!base64Audio) {
          throw new Error('Gemini TTS returned no audio data');
        }
        return Buffer.from(base64Audio, 'base64');
      };

      const callModel = async (
        model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'
      ): Promise<Buffer> => {
        try {
          return await requestAudio(model, true);
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          if (status === 400) {
            return await requestAudio(model, false);
          }
          throw err;
        }
      };

      const models: ('gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts')[] =
        Date.now() < liteCooldownUntil
          ? ['gemini-3.8-flash-tts']
          : ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];

      let lastErr: unknown;
      for (const model of models) {
        try {
          const buf = await callModel(model);
          await new Promise((r) => setTimeout(r, 150));
          return buf;
        } catch (err: unknown) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          if (status === 429 && model === 'gemini-3.8-flash-lite-tts') {
            liteCooldownUntil = Date.now() + 10 * 60 * 1000;
            continue;
          }
          throw err;
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error('Gemini TTS failed');
    });

    wavCache.set(line.id, wavBuffer);
    fs.mkdir(CACHE_DIR, { recursive: true })
      .then(() => fs.writeFile(cacheFile, wavBuffer))
      .catch(() => {});
    return wavBuffer;
  })();

  inFlight.set(line.id, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(line.id);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/dialogue-tts/:id', async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 0 || id >= DIALOGUE_LINES.length) {
      res.status(400).json({ error: 'Invalid dialogue line id' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    try {
      const wavBuffer = await synthesizeDialogueLine(DIALOGUE_LINES[id]);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wavBuffer);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status || 500;
      const message =
        err instanceof Error ? err.message : 'Failed to generate Bangla TTS audio';
      console.error(`[TTS Error line=${id}]`, message);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
