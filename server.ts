import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { generateFullTrackerSummary } from './src/lib/githubAggregator.ts';
import type { TrackerApiResponse } from './src/types/tracker.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_TTL_MS = 30 * 1000; // 30 seconds default cache for page loads
const MIN_REFRESH_INTERVAL_MS = 3 * 1000; // 3 seconds cooldown for manual sync clicks

let cachedPayload: TrackerApiResponse | null = null;
let cachedAtMs = 0;
let inFlightRefresh: Promise<TrackerApiResponse> | null = null;

function loadBundledSnapshot(): TrackerApiResponse | null {
  try {
    const snapshotPath = path.resolve(__dirname, 'public/data/ura-summary.json');
    if (fs.existsSync(snapshotPath)) {
      const fileContent = fs.readFileSync(snapshotPath, 'utf-8');
      return JSON.parse(fileContent) as TrackerApiResponse;
    }
  } catch (err) {
    console.warn('Could not read bundled snapshot:', err);
  }
  return null;
}

async function getSummary(forceRefresh: boolean): Promise<TrackerApiResponse> {
  const now = Date.now();

  // If not forcing refresh and cache is fresh, return cache
  if (!forceRefresh && cachedPayload && now - cachedAtMs < CACHE_TTL_MS) {
    return { ...cachedPayload, fromCache: true };
  }

  // If forcing refresh but cooled down less than 60s ago, protect GitHub by returning cached payload
  if (forceRefresh && cachedPayload && now - cachedAtMs < MIN_REFRESH_INTERVAL_MS) {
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
      console.warn('[Sync Server] Git aggregation failed, serving safe snapshot:', message);

      if (cachedPayload) {
        return {
          ...cachedPayload,
          fromCache: true,
          rateLimited: isRateLimit,
          errorMessage: message,
        };
      }

      const diskSnapshot = loadBundledSnapshot();
      if (diskSnapshot) {
        cachedPayload = diskSnapshot;
        cachedAtMs = Date.now();
        return {
          ...diskSnapshot,
          fromCache: true,
          rateLimited: isRateLimit,
          errorMessage: `Using offline snapshot to protect rate limit (${message})`,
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
      console.warn('API error, returning disk snapshot fallback:', message);
      const diskSnapshot = loadBundledSnapshot();
      if (diskSnapshot) {
        res.json({
          ...diskSnapshot,
          fromCache: true,
          rateLimited: true,
          errorMessage: 'Operating in rate-limit safe mode (offline snapshot)',
        });
        return;
      }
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
