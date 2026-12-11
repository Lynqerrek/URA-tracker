import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateFullTrackerSummary } from '../src/lib/githubAggregator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outFile = path.resolve(__dirname, '../public/data/ura-summary.json');

async function main() {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  try {
    console.log('Generating static GitHub snapshot for GitHub Pages...');
    const summary = await generateFullTrackerSummary();
    fs.writeFileSync(outFile, JSON.stringify(summary), 'utf8');
    console.log(
      `Saved ${outFile} (${summary.totals.combinedCommits} commits, ${summary.totals.totalLinesOfCode} LOC, ${Object.keys(summary.dailySnapshots).length} daily snapshots)`,
    );
  } catch (err) {
    if (fs.existsSync(outFile)) {
      console.warn(
        'Warning: could not refresh snapshot during build, keeping existing cached JSON:',
        err instanceof Error ? err.message : err,
      );
      return;
    }
    throw err;
  }
}

main();
