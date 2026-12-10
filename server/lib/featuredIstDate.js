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