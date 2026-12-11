const TZ = 'Asia/Kolkata';

/** Today's calendar date in IST as YYYY-MM-DD. */
export function getFeaturedDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Validate and normalize an optional ?date= query value. */
export function parseFeaturedDateKey(input) {
  if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return null;
  }
  return input.trim();
}

/** Whether featured packs must be read/written via Firestore (production API path). */
export function isFeaturedFirestoreCanonical() {
  return String(process.env.NODE_ENV ?? '').trim() === 'production';
}

/** Milliseconds until the next IST clock time (hour, minute). */
export function msUntilNextIstTime(hour, minute, now = new Date()) {
  for (let addMin = 1; addMin <= 48 * 60; addMin++) {
    const t = new Date(now.getTime() + addMin * 60_000);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: TZ,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(t);
    const h = Number(parts.find((p) => p.type === 'hour')?.value);
    const m = Number(parts.find((p) => p.type === 'minute')?.value);
    if (h === hour && m === minute) return addMin * 60_000;
  }
  return 24 * 60 * 60_000;
}

export function featuredIstMidnightSchedule() {
  const h = Math.min(23, Math.max(0, Number(process.env.FEATURED_IST_HOUR ?? 0) || 0));
  const m = Math.min(59, Math.max(0, Number(process.env.FEATURED_IST_MINUTE ?? 5) || 5));
  return { hour: h, minute: m };
}