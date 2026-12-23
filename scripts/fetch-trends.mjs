// Run hourly by GitHub Actions. Usage: node scripts/fetch-trends.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseFeed, findRising, WINDOW_HOURS } from './trends.mjs';

const GEO = 'IN';
const FEED = `https://trends.google.com/trending/rss?geo=${GEO}`;
const data = new URL('../data/', import.meta.url);

async function download(tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(FEED, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`Google Trends answered HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (i === tries) throw err;
      console.warn(`Try ${i} failed: ${err.message}`);
      await new Promise((r) => setTimeout(r, i * 5000));
    }
  }
}

async function readHistory() {
  try {
    const saved = JSON.parse(await readFile(new URL('history.json', data), 'utf8'));
    return saved.geo === GEO ? saved.topics : {}; // never compare against another country
  } catch (err) {
    if (err.code === 'ENOENT') return {}; // first run
    throw err;
  }
}

const feed = parseFeed(await download());
// Fail loudly rather than replace good data with an empty list.
if (!feed.length) throw new Error('The feed had no topics; its format may have changed.');

const now = Date.now();
const { rising, history } = findRising(feed, await readHistory(), now);
await mkdir(data, { recursive: true });
await writeFile(new URL('history.json', data), JSON.stringify({ geo: GEO, topics: history }, null, 1) + '\n');
await writeFile(new URL('trends.json', data), JSON.stringify(
  { updatedAt: now, geo: GEO, windowHours: WINDOW_HOURS, checked: feed.length, topics: rising }, null, 1) + '\n');
console.log(`Checked ${feed.length} topics, kept ${rising.length} rising.`);
