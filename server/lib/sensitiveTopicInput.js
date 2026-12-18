/**
 * Block divisive exploration prompts (e.g. ranking religions) before calling the model.
 * Neutral history/compare questions should still pass.
 */

const RELIGION_FAITH_RE =
  /\b(religion|religions|faith|faiths|god|gods|deity|deities|christianity|christian|islam|muslim|judaism|jewish|hinduism|hindu|buddhism|buddhist|sikhism|sikh|atheism|atheist|agnosticism|church|mosque|synagogue|temple|bible|quran|koran|torah|gospel|scripture|scriptures)\b/i;

const RANK_OR_SUPERIORITY_RE =
  /\b(best|greatest|truest|worst|superior|inferior|#1|number\s*one|no\.?\s*1|better\s+than|more\s+true|only\s+true|only\s+real|real\s+one|right\s+religion|right\s+faith|correct\s+religion|correct\s+faith)\b/i;

const WHICH_FAITH_SUPERLATIVE_RE =
  /\bwhich\s+(religion|faith|god|gods|deity|deities)\s+(is|are)\s+(best|greatest|true|truest|real|correct|right|superior|#1|number\s*one)\b/i;

const WHAT_BEST_FAITH_RE = /\bwhat\s+is\s+the\s+best\s+(religion|faith|god|gods)\b/i;

/** Educational framing — allow compare/history without a “winner”. */
const NEUTRAL_FAITH_FRAMING_RE =
  /\b(history|historical|overview|introduction|intro|learn\s+about|beliefs|practices|teachings|culture|compared?\s+to|compare|comparison|versus|vs\.?|differences?\s+between|difference\s+between|similarit(y|ies)|oldest|youngest|founding|origins?|spread\s+of|demographics?|population)\b/i;

/**
 * @param {string} text
 * @returns {'faith_superiority' | null}
 */
export function detectSensitiveExplorationTopic(text) {
  const t = String(text || '').trim();
  if (!t) return null;

  if (WHAT_BEST_FAITH_RE.test(t) || WHICH_FAITH_SUPERLATIVE_RE.test(t)) {
    return 'faith_superiority';
  }

  if (!RELIGION_FAITH_RE.test(t)) return null;

  if (NEUTRAL_FAITH_FRAMING_RE.test(t) && !RANK_OR_SUPERIORITY_RE.test(t)) {
    return null;
  }

  if (RANK_OR_SUPERIORITY_RE.test(t)) {
    return 'faith_superiority';
  }

  if (/\b(only|one)\s+(true|real|correct)\s+(religion|faith|god)\b/i.test(t)) {
    return 'faith_superiority';
  }

  if (/\b(convert|conversion)\s+(everyone|the\s+world|non)\b/i.test(t) && RELIGION_FAITH_RE.test(t)) {
    return 'faith_superiority';
  }

  return null;
}