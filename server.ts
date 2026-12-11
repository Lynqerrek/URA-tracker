import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { generateFullTrackerSummary } from './src/lib/githubAggregator.ts';
import type { TrackerApiResponse } from './src/types/tracker.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_TTL_MS = 14 * 1000;

let cachedPayload: TrackerApiResponse | null = null;
let cachedAtMs = 0;
let inFlightRefresh: Promise<TrackerApiResponse> | null = null;

async function getSummary(forceRefresh: boolean): Promise<TrackerApiResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedPayload && now - cachedAtMs < CACHE_TTL_MS) {
    return { ...cachedPayload, fromCache: true };
  }

  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const payload = await generateFullTrackerSummary();
      cachedPayload = payload;
      cachedAtMs = Date.now();
      return payload;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch GitHub repositories';
      const isRateLimit = message.includes('403') || message.toLowerCase().includes('rate limit');
      if (cachedPayload) {
        return {
          ...cachedPayload,
          fromCache: true,
          rateLimited: isRateLimit,
          errorMessage: message,
        };
      }
      throw err;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/github/ura-summary', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const forceRefresh = req.query.refresh === '1';
      const data = await getSummary(forceRefresh);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown GitHub sync error';
      res.status(502).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`URA tracker server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
