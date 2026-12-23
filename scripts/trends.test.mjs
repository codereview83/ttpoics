import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, findRising } from './trends.mjs';

const H = 3600_000, now = 1_800_000_000_000;
const topic = (traffic, ageH = 1, title = 'A') => ({ title, traffic, startedAt: now - ageH * H, news: [] });

test('parses items, entities and news', () => {
  const [t] = parseFeed(`<item><title>a &amp; b</title><ht:approx_traffic>5000+</ht:approx_traffic>
    <pubDate>Wed, 23 Dec 2026 10:10:00 -0800</pubDate>
    <ht:news_item><ht:news_item_title>It&apos;s &#39;x&#39;</ht:news_item_title><ht:news_item_url>https://e.com</ht:news_item_url></ht:news_item>
    <ht:news_item><ht:news_item_title>bad</ht:news_item_title><ht:news_item_url>javascript:1</ht:news_item_url></ht:news_item></item>`);
  assert.equal(t.title, 'a & b');
  assert.equal(t.traffic, 5000);
  assert.equal(new Date(t.startedAt).toISOString(), '2026-12-23T18:10:00.000Z');
  assert.deepEqual(t.news.map((n) => n.title), ["It's 'x'"]);
});
test('a recent topic is new; an old one is hidden', () => {
  assert.equal(findRising([topic(500)], {}, now).rising[0].status, 'new');
  assert.equal(findRising([topic(500, 5)], {}, now).rising.length, 0);
});
test('growth is kept, a fall is hidden, regrowth returns', () => {
  const a = findRising([topic(500)], {}, now);
  const b = findRising([topic(2000)], a.history, now + H);
  assert.deepEqual([b.rising[0].status, b.rising[0].from], ['growing', 500]);
  const c = findRising([topic(1000)], b.history, now + 2 * H);
  assert.equal(c.rising.length, 0);
  assert.equal(findRising([topic(1000)], c.history, now + 3 * H).rising.length, 0);
  assert.equal(findRising([topic(5000)], c.history, now + 3 * H).rising[0].status, 'growing');
});
test('flat topics drop out after the window', () => {
  const a = findRising([topic(500)], {}, now);
  assert.equal(findRising([topic(500)], a.history, now + H).rising.length, 1);
  assert.equal(findRising([topic(500)], a.history, now + 4 * H).rising.length, 0);
});
test('faster topics rank first', () => {
  const r = findRising([topic(1000, 2, 'slow'), topic(1000, 1, 'fast')], {}, now).rising;
  assert.deepEqual(r.map((t) => t.title), ['fast', 'slow']);
});
