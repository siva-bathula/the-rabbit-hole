import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.join(__dirname, '../data/featured-topics-2026.csv');

let cachedRows = null;

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function loadAllRows() {
  if (cachedRows) return cachedRows;
  const text = fs.readFileSync(CSV_PATH, 'utf8');
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const header = parseCsvLine(lines[0]);
  const dateIdx = header.indexOf('date');
  const topicIdx = header.indexOf('topic');
  const titleIdx = header.indexOf('title');
  const blurbIdx = header.indexOf('blurb');
  const categoryIdx = header.indexOf('category');

  cachedRows = new Map();
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const date = cols[dateIdx]?.trim();
    if (!date) continue;
    cachedRows.set(date, {
      date,
      topic: cols[topicIdx]?.trim() || '',
      title: cols[titleIdx]?.trim() || '',
      blurb: cols[blurbIdx]?.trim() || '',
      category: cols[categoryIdx]?.trim() || '',
    });
  }
  return cachedRows;
}

export function getFeaturedCatalogRow(dateKey) {
  return loadAllRows().get(dateKey) || null;
}

export function getFeaturedCatalogBounds() {
  const rows = loadAllRows();
  let first = null;
  let last = null;
  for (const date of rows.keys()) {
    if (!first || date < first) first = date;
    if (!last || date > last) last = date;
  }
  return { first, last, count: rows.size };
}

/** @param {number} year @param {number} month 1–12 */
/** Sorted catalog rows between firstDateKey and lastDateKey (inclusive). */
export function listFeaturedCatalogRows({ firstDateKey, lastDateKey }) {
  const rows = loadAllRows();
  const first = firstDateKey ? String(firstDateKey) : '';
  const last = lastDateKey ? String(lastDateKey) : '';
  const out = [];
  for (const row of rows.values()) {
    if (first && row.date < first) continue;
    if (last && row.date > last) continue;
    out.push(row);
  }
  out.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

export function getFeaturedCatalogTopicsForMonth(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return {};
  }
  const prefix = `${y}-${String(m).padStart(2, '0')}-`;
  const rows = loadAllRows();
  const out = {};
  for (const [date, row] of rows) {
    if (!date.startsWith(prefix)) continue;
    out[date] = {
      title: row.title || '',
      topic: row.topic || '',
      blurb: row.blurb || '',
    };
  }
  return out;
}