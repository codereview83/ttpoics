// Pure logic: parse the Google Trends feed and keep only topics that are going up.
const HOUR = 3600_000;
export const WINDOW_HOURS = 3; // a topic must have started or grown within this window
const KEEP_HISTORY_HOURS = 24;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s
  .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
  .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()];
    return String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  })
  .trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1].trim()) : '';
};
const blocks = (xml, name) =>
  [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1]);

export function parseFeed(xml) {
  return blocks(xml, 'item').map((item) => {
    const head = item.split('<ht:news_item>')[0];
    return {
      title: tag(head, 'title'),
      traffic: Number(tag(head, 'ht:approx_traffic').replace(/\D/g, '')) || 0,
      startedAt: Date.parse(tag(head, 'pubDate')),
      picture: tag(head, 'ht:picture'),
      news: blocks(item, 'ht:news_item').map((n) => ({
        title: tag(n, 'ht:news_item_title'),
        url: tag(n, 'ht:news_item_url'),
        source: tag(n, 'ht:news_item_source'),
      })).filter((n) => n.title && /^https?:\/\//.test(n.url)),
    };
  }).filter((t) => t.title && Number.isFinite(t.startedAt));
}

export function findRising(feed, history = {}, now = Date.now()) {
  // Forget topics that have not been seen for a day.
  const next = Object.fromEntries(
    Object.entries(history).filter(([, h]) => now - h.lastSeen < KEEP_HISTORY_HOURS * HOUR));
  const rising = [];

  for (const t of feed) {
    const key = t.title.toLowerCase();
    const old = next[key];
    let grewAt = old ? old.grewAt : t.startedAt;
    let status = old?.status ?? 'new';
    let from = old?.from ?? null;

    if (old && t.traffic > old.traffic) {
      grewAt = now; status = 'growing'; from = old.traffic;
    } else if (old && t.traffic < old.traffic) {
      grewAt = 0; status = 'falling'; from = null; // hidden until it grows again
    }
    next[key] = { traffic: t.traffic, lastSeen: now, grewAt, status, from };

    if (now - grewAt <= WINDOW_HOURS * HOUR) {
      // Minimum age of 30 min stops brand-new topics from getting an inflated speed.
      const ageHours = Math.max((now - t.startedAt) / HOUR, 0.5);
      rising.push({ ...t, status, from, perHour: Math.round(t.traffic / ageHours) });
    }
  }
  rising.sort((a, b) => b.perHour - a.perHour);
  return { rising, history: next };
}
