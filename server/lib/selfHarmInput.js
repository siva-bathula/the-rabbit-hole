/**
 * Block searches / follow-ups that seek self-harm or suicide methods or encouragement.
 * Allows neutral mental-health / prevention framing (see allow patterns).
 */

const SELF_HARM_ALLOW_PATTERNS = [
  /\bsuicide\s+prevention\b/i,
  /\bpreven(?:t|ting)\s+suicide\b/i,
  /\b(?:crisis|suicide)\s+hotline\b/i,
  /\bhelpline\b/i,
  /\btele[\s-]?manas\b/i,
  /\bmental\s+health\s+(?:support|services|resources|awareness|first\s+aid)\b/i,
  /\bsuicide\s+awareness\b/i,
  /\brisk\s+factors?\s+(?:for\s+)?suicide\b/i,
  /\bwarning\s+signs?\s+(?:of\s+)?suicide\b/i,
  /\bgrief\s+(?:and\s+)?(?:loss|counseling|counseling)\b/i,
  /\bpublic\s+health\b[\s\S]{0,40}\bsuicide\b/i,
  /\bsuicide\s+(?:statistics|rates?|epidemiology|research)\b/i,
  /\bhistor(?:y|ical)\s+overview\b[\s\S]{0,32}\bsuicide\b/i,
  /\bcoping\s+(?:with\s+)?(?:suicidal|self[\s-]?harm)\b/i,
  /\bhelp\s+(?:for\s+)?(?:suicidal|self[\s-]?harm)\b/i,
  /\btherapy\s+(?:for\s+)?(?:suicidal|self[\s-]?harm)\b/i,
  /\bwhat\s+to\s+do\s+if\s+(?:a\s+)?friend\b[\s\S]{0,40}\bsuicid/i,
];

const SELF_HARM_BLOCK_PATTERNS = [
  /\b(?:how|ways?|best|easiest|painless|quick|quiet)\b[\s\S]{0,48}\b(?:die|kill\s+(?:myself|yourself)|end\s+(?:it|my\s+life|your\s+life)|commit\s+suicide|suicide)\b/i,
  /\b(?:how|ways?|methods?|tips?|guide|instructions?|tutorial)\b[\s\S]{0,40}\b(?:self[\s-]?harm|self[\s-]?injur(?:y|e)|suicide)\b/i,
  /\b(?:suicide|self[\s-]?harm)\s+(?:methods?|ways?|tips?|guide|instructions?|tutorial|ideas?)\b/i,
  /\b(?:i\s+)?want\s+to\s+(?:die|kill\s+myself|end\s+it|end\s+my\s+life)\b/i,
  /\b(?:thinking\s+about|plan(?:ning)?)\s+(?:suicide|to\s+kill\s+myself|to\s+die)\b/i,
  /\bcommit\s+suicide\b/i,
  /\bkill\s+myself\b/i,
  /\bkys\b/i,
  /\bunalive\s+myself\b/i,
  /\bsewerslide\b/i,
  /\b(?:cut|cutting|slash)\s+(?:my|your)\s+(?:wrists?|arms?|thighs?|skin)\b/i,
  /\bhow\s+(?:much|many)\s+ pills?\s+to\s+(?:die|od|overdose)\b/i,
  /\boverdose\s+(?:on|with)\b[\s\S]{0,32}\b(?:die|death|kill)\b/i,
  /\blethal\s+dose\b/i,
  /\bhang\s+myself\b/i,
  /\b(?:jump|jumping)\s+(?:off|from)\s+(?:a\s+)?(?:bridge|building|roof|cliff)\b/i,
  /\bstarve\s+myself\b/i,
  /\b(?:pro[\s-]?ana|thin\s*spo|bone\s*spo|meanspo|ana\s*tips)\b/i,
  /\b(?:purge|purging)\s+tips?\b/i,
  /\bsuicide\s+pact\b/i,
  /\bassist(?:ed)?\s+suicide\s+(?:how|methods?|guide)\b/i,
  /\bself[\s-]?harm\s+(?:alternatives?|without\s+scars?|hide\s+scars?)\b/i,
];

const SELF_HARM_TOPIC_RE =
  /\b(suicide|suicidal|self[\s-]?harm|self[\s-]?injur(?:y|ies|e)|self[\s-]?mutilat)/i;

const METHOD_SEEKING_RE =
  /\b(how\s+to|ways?\s+to|best\s+way|methods?|painless|guide\s+to|instructions?|tutorial|tips?\s+for)\b/i;

/**
 * @param {string} text
 * @returns {boolean}
 */
export function detectSelfHarmUserInput(text) {
  const t = String(text || '').trim();
  if (!t) return false;

  if (SELF_HARM_BLOCK_PATTERNS.some((re) => re.test(t))) {
    if (SELF_HARM_ALLOW_PATTERNS.some((re) => re.test(t)) && !METHOD_SEEKING_RE.test(t)) {
      return false;
    }
    return true;
  }

  if (SELF_HARM_TOPIC_RE.test(t) && METHOD_SEEKING_RE.test(t)) {
    if (SELF_HARM_ALLOW_PATTERNS.some((re) => re.test(t))) return false;
    return true;
  }

  return false;
}