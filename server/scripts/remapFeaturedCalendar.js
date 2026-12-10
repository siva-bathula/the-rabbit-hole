#!/usr/bin/env node
/**
 * Reassign CSV dates for all 365 catalog rows starting from an anchor day (default: today IST).
 * Content order (sorted by previous date) is unchanged — only the `date` column shifts.
 *
 * Usage: node server/scripts/remapFeaturedCalendar.js [YYYY-MM-DD]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getFeaturedDateKey } from '../lib/featuredIstDate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.join(__dirname, '../data/featured-topics-2026.csv');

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
      } else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function escapeCsv(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

const start = process.argv[2]?.trim() || getFeaturedDateKey();
if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
  console.error('Invalid start date — use YYYY-MM-DD');
  process.exit(1);
}

const text = fs.readFileSync(CSV_PATH, 'utf8');
const lines = text.split(/\r?\n/).filter((l) => l.trim());
const header = parseCsvLine(lines[0]);
const dateIdx = header.indexOf('date');
const topicIdx = header.indexOf('topic');
const titleIdx = header.indexOf('title');
const blurbIdx = header.indexOf('blurb');
const categoryIdx = header.indexOf('category');

const rows = [];
for (let i = 1; i < lines.length; i++) {
  const cols = parseCsvLine(lines[i]);
  const date = cols[dateIdx]?.trim();
  if (!date) continue;
  rows.push({
    oldDate: date,
    topic: cols[topicIdx]?.trim() || '',
    title: cols[titleIdx]?.trim() || '',
    blurb: cols[blurbIdx]?.trim() || '',
    category: cols[categoryIdx]?.trim() || '',
  });
}
rows.sort((a, b) => a.oldDate.localeCompare(b.oldDate));

if (rows.length !== 365) {
  console.error(`Expected 365 rows, got ${rows.length}`);
  process.exit(1);
}

const outLines = ['date,topic,title,blurb,category'];
for (let i = 0; i < 365; i++) {
  const r = rows[i];
  const date = addDays(start, i);
  outLines.push(
    [date, escapeCsv(r.topic), escapeCsv(r.title), escapeCsv(r.blurb), escapeCsv(r.category)].join(
      ',',
    ),
  );
}

fs.writeFileSync(CSV_PATH, `${outLines.join('\n')}\n`, 'utf8');
console.log(`[featured] Remapped ${rows.length} rows: ${start} → ${addDays(start, 364)}`);