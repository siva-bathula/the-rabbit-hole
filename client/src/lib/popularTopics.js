import data from '../data/popularTopics.json';

export const STATIC_TOPICS = data.all;

const RECENT = data.recent;
const MODERN = data.modern;
const CLASSIC = data.classic;

function pickOne(pool, used) {
  const available = pool.filter((t) => !used.has(t));
  const src = available.length ? available : pool;
  if (!src.length) return null;
  return src[Math.floor(Math.random() * src.length)];
}

/**
 * Pick `n` unique popular topics, weighted toward recent/current (50/35/15).
 */
export function pickWeightedPopularTopics(n = 4) {
  const count = Math.min(n, STATIC_TOPICS.length);
  const used = new Set();
  const out = [];
  const tiers = [
    { pool: RECENT, weight: 0.5 },
    { pool: MODERN, weight: 0.35 },
    { pool: CLASSIC, weight: 0.15 },
  ];

  while (out.length < count) {
    const r = Math.random();
    let tier = tiers[0];
    if (r >= 0.5 && r < 0.85) tier = tiers[1];
    else if (r >= 0.85) tier = tiers[2];

    let topic = pickOne(tier.pool, used);
    if (!topic || used.has(topic)) {
      for (const t of tiers) {
        topic = pickOne(t.pool, used);
        if (topic && !used.has(topic)) break;
      }
    }
    if (!topic || used.has(topic)) {
      topic = pickOne(STATIC_TOPICS, used);
    }
    if (!topic || used.has(topic)) break;
    used.add(topic);
    out.push(topic);
  }

  return out;
}