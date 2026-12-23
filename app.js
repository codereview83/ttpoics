const $ = (id) => document.getElementById(id);
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const STALE_AFTER = 2.5 * 3600_000; // GitHub's hourly runs can be late, so allow some slack
let data = null;

// Feed text always goes in as textContent, never as HTML.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function ago(time) {
  const min = Math.max(0, Math.round((Date.now() - time) / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} hr ${min % 60} min ago` : `${Math.floor(h / 24)} days ago`;
}

function row(topic, fastest) {
  const change = topic.status === 'growing'
    ? `Growing, ${compact.format(topic.from)}+ to ${compact.format(topic.traffic)}+ searches`
    : `New, ${compact.format(topic.traffic)}+ searches`;
  const bar = el('div', 'bar');
  bar.style.width = `${(topic.perHour / fastest) * 100}%`;

  const li = el('li', '',
    el('h2', '', topic.title),
    el('p', 'facts', el('strong', '', `About ${compact.format(topic.perHour)} an hour`),
      ` · ${change} · took off ${ago(topic.startedAt)}`),
    bar);

  if (/^https:\/\//.test(topic.picture)) {
    const img = el('img', 'thumb');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.remove();
    img.src = topic.picture;
    li.append(img);
  }
  if (topic.news.length) {
    li.append(el('ul', 'news', ...topic.news.map((n) => {
      const a = el('a', '', n.title);
      a.href = n.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      return el('li', '', a, el('span', '', n.source ? ` ${n.source}` : ''));
    })));
  }
  return li;
}

function showStatus() {
  if (!data) return;
  const stale = Date.now() - data.updatedAt > STALE_AFTER;
  $('status').classList.toggle('stale', stale);
  $('status').textContent = stale
    ? `Last updated ${ago(data.updatedAt)}. The hourly update may have stopped.`
    : `Updated ${ago(data.updatedAt)}. ${data.topics.length} of ${data.checked} topics checked are rising.`;
}

function showMessage(text) {
  $('message').textContent = text;
  $('message').hidden = !text;
}

async function load() {
  try {
    const res = await fetch(`data/trends.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const fresh = await res.json();
    if (fresh.updatedAt !== data?.updatedAt) {
      data = fresh;
      const fastest = Math.max(1, ...data.topics.map((t) => t.perHour));
      $('topics').replaceChildren(...data.topics.map((t) => row(t, fastest)));
    }
    showMessage(data.topics.length ? '' : 'Nothing is rising right now. The next hourly check may find something.');
  } catch (err) {
    console.error(err);
    if (!data) {
      $('status').textContent = '';
      showMessage('The trends could not be loaded. Reload the page to try again.');
    }
  }
  showStatus();
}

load();
setInterval(load, 5 * 60_000); // picks up each new hourly update without a reload
setInterval(showStatus, 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
