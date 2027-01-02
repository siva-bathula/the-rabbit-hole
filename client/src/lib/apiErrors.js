import { applyGuestUsageFromApiPayload } from './apiAuth.js';

export const CONTENT_SAFETY_KIND = 'content_safety';
export const SENSITIVE_TOPIC_KIND = 'sensitive_topic';
export const SELF_HARM_SUPPORT_KIND = 'self_harm_support';
export const RATE_LIMIT_KIND = 'rate_limit';
export const SIGN_IN_REQUIRED_KIND = 'sign_in_required';

export function isContentSafetyCode(code) {
  return code === CONTENT_SAFETY_KIND;
}

export function isSensitiveTopicCode(code) {
  return code === SENSITIVE_TOPIC_KIND;
}

export function isSelfHarmSupportCode(code) {
  return code === SELF_HARM_SUPPORT_KIND;
}

/** @param {{ error?: string, code?: string } | null | undefined} data */
export function errorKindFromPayload(data) {
  if (isContentSafetyCode(data?.code)) return CONTENT_SAFETY_KIND;
  if (isSensitiveTopicCode(data?.code)) return SENSITIVE_TOPIC_KIND;
  if (isSelfHarmSupportCode(data?.code)) return SELF_HARM_SUPPORT_KIND;
  if (data?.code === SIGN_IN_REQUIRED_KIND) return SIGN_IN_REQUIRED_KIND;
  return 'error';
}

/** @param {{ error?: string, code?: string } | null | undefined} data @param {string} fallback */
export function messageFromPayload(data, fallback) {
  return data?.error || fallback;
}

/** Attach API `code` to a thrown Error for UI styling. */
export function apiErrorFromPayload(data, fallback, httpStatus) {
  const err = new Error(messageFromPayload(data, fallback));
  if (data?.code) err.code = data.code;
  if (typeof data?.title === 'string' && data.title.trim()) err.title = data.title.trim();
  if (httpStatus) err.status = httpStatus;
  return err;
}

export function errorKindFromError(err) {
  if (isContentSafetyCode(err?.code)) return CONTENT_SAFETY_KIND;
  if (isSensitiveTopicCode(err?.code)) return SENSITIVE_TOPIC_KIND;
  if (isSelfHarmSupportCode(err?.code)) return SELF_HARM_SUPPORT_KIND;
  if (err?.status === 429) return RATE_LIMIT_KIND;
  if (err?.code === SIGN_IN_REQUIRED_KIND) return SIGN_IN_REQUIRED_KIND;
  return 'error';
}

/** @param {Response} res @param {string} fallback */
export async function parseApiResponse(res, fallback) {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  let data;
  if (ct.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    const trimmed = text.trimStart();
    if (trimmed.startsWith('<')) {
      const stale =
        res.status === 404
          ? 'Recap is not available on this server yet — rebuild and restart (or redeploy) so /api/recap is running.'
          : `Server returned HTML instead of JSON (${res.status}). Try restarting the app.`;
      throw apiErrorFromPayload({ error: stale }, fallback, res.status);
    }
    try {
      data = JSON.parse(text);
    } catch {
      throw apiErrorFromPayload(
        { error: fallback },
        fallback,
        res.status,
      );
    }
  }
  applyGuestUsageFromApiPayload(data);
  if (!res.ok || data?.error) {
    throw apiErrorFromPayload(data, fallback, res.status);
  }
  return data;
}
