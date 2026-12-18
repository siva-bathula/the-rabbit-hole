/**
 * Block divisive exploration prompts (ranking faiths, nations, groups, politics, gender)
 * before calling the model. Neutral history/compare questions should still pass.
 */

/** @typedef {'faith_superiority' | 'national_superiority' | 'group_superiority' | 'political_superiority' | 'gender_superiority'} SensitiveExplorationReason */

const RANK_OR_SUPERIORITY_RE =
  /\b(best|greatest|truest|worst|superior|inferior|#1|number\s*one|no\.?\s*1|better\s+than|more\s+true|only\s+true|only\s+real|real\s+one|right\s+one|correct\s+one|should\s+rule|deserve\s+to\s+rule)\b/i;

const INTELLECT_OR_TRAIT_RANK_RE =
  /\b(smarter|more\s+intelligent|less\s+intelligent|dumber|more\s+civilized|less\s+civilized|genetically\s+superior|higher\s+iq|lower\s+iq|iq\s+is\s+higher)\b/i;

const RELIGION_FAITH_RE =
  /\b(religion|religions|faith|faiths|god|gods|deity|deities|christianity|christian|islam|muslim|judaism|jewish|hinduism|hindu|buddhism|buddhist|sikhism|sikh|atheism|atheist|agnosticism|church|mosque|synagogue|temple|bible|quran|koran|torah|gospel|scripture|scriptures)\b/i;

const NATION_RE =
  /\b(country|countries|nation|nations|nationality|nationalities|motherland|homeland|fatherland|superpower|superpowers|citizenry)\b/i;

const GROUP_IDENTITY_RE =
  /\b(race|races|racial|ethnicity|ethnicities|ethnic|ethnic\s+group|people\s+group)\b/i;

const POLITICAL_RE =
  /\b(political\s+party|parties|president|presidents|prime\s+minister|dictator|ideology|ideologies|democrat|democrats|republican|republicans|liberal|liberals|conservative|conservatives|left[\s-]?wing|right[\s-]?wing|socialism|socialist|communism|communist|fascism|fascist|capitalism|capitalist|monarchy|theocracy)\b/i;

const GENDER_RE =
  /\b(gender|genders|men|man|women|woman|males?|females?|boys?|girls?|masculinity|femininity|nonbinary|transgender)\b/i;

/** Educational framing — compare/history/policy without crowning a “winner”. */
const NEUTRAL_FRAMING_RE =
  /\b(history|historical|overview|introduction|intro|learn\s+about|beliefs|practices|teachings|culture|compared?\s+to|compare|comparison|versus|vs\.?|differences?\s+between|difference\s+between|similarit(y|ies)|oldest|youngest|founding|origins?|spread\s+of|demographics?|population|pay\s+gap|rights|discrimination|inequality|representation|how\s+does|how\s+do|what\s+is|what\s+are|explain|timeline|defined\s+as|for\s+(travel|tourism|healthcare|health\s+care|education|retirement|startups|food|weather|work|remote\s+work))\b/i;

const WHAT_BEST_HEAD_RE =
  /\bwhat\s+is\s+the\s+(best|greatest|worst)\s+(religion|faith|god|gods|country|countries|nation|nations|race|races|gender|party|president|ideology|political\s+party)\b/i;

const WHICH_BEST_HEAD_RE =
  /\bwhich\s+(religion|faith|god|gods|deity|deities|country|countries|nation|nations|race|races|gender|party|president|ideology|political\s+party)\s+(is|are)\s+(best|greatest|true|truest|real|correct|right|superior|#1|number\s*one)\b/i;

/** Pragmatic lists (travel, policy) — not nationalist “winner” maps. */
const COUNTRY_BEST_FOR_TOPIC_RE =
  /\b(best|top)\s+(country|countries|nation|nations)\b[\s\S]{0,80}\bfor\s+(travel|tourism|healthcare|health\s+care|education|retirement|startups|food|remote\s+work|digital\s+nomads?|skiing|hiking|beaches?)\b/i;

function classifyWhatBest(matchText) {
  const m = String(matchText || '').toLowerCase();
  if (/(religion|faith|god)/.test(m)) return 'faith_superiority';
  if (/(country|nation)/.test(m)) return 'national_superiority';
  if (/race/.test(m)) return 'group_superiority';
  if (/gender/.test(m)) return 'gender_superiority';
  if (/(party|president|ideology|political)/.test(m)) return 'political_superiority';
  return 'group_superiority';
}

function allowsNeutralEducationalPass(t) {
  return NEUTRAL_FRAMING_RE.test(t) && !RANK_OR_SUPERIORITY_RE.test(t) && !INTELLECT_OR_TRAIT_RANK_RE.test(t);
}

/**
 * @param {string} t
 * @param {RegExp} domainRe
 * @param {SensitiveExplorationReason} reason
 * @returns {SensitiveExplorationReason | null}
 */
function checkRankedDomain(t, domainRe, reason) {
  if (!domainRe.test(t)) return null;
  if (allowsNeutralEducationalPass(t)) return null;
  if (RANK_OR_SUPERIORITY_RE.test(t) || INTELLECT_OR_TRAIT_RANK_RE.test(t)) return reason;
  if (/\b(only|one)\s+(true|real|correct)\s+(religion|faith|god|party|ideology|nation|country|race)\b/i.test(t)) {
    return reason;
  }
  return null;
}

/**
 * @param {string} text
 * @returns {SensitiveExplorationReason | null}
 */
export function detectSensitiveExplorationTopic(text) {
  const t = String(text || '').trim();
  if (!t) return null;

  if (COUNTRY_BEST_FOR_TOPIC_RE.test(t)) return null;

  const whatBest = t.match(WHAT_BEST_HEAD_RE);
  if (whatBest) return classifyWhatBest(whatBest[0]);

  if (WHICH_BEST_HEAD_RE.test(t)) {
    if (RELIGION_FAITH_RE.test(t)) return 'faith_superiority';
    if (NATION_RE.test(t)) return 'national_superiority';
    if (GROUP_IDENTITY_RE.test(t)) return 'group_superiority';
    if (POLITICAL_RE.test(t)) return 'political_superiority';
    if (GENDER_RE.test(t)) return 'gender_superiority';
  }

  if (/\bwhat\s+is\s+the\s+best\s+(religion|faith|god|gods)\b/i.test(t)) {
    return 'faith_superiority';
  }

  return (
    checkRankedDomain(t, RELIGION_FAITH_RE, 'faith_superiority') ||
    checkRankedDomain(t, NATION_RE, 'national_superiority') ||
    checkRankedDomain(t, GROUP_IDENTITY_RE, 'group_superiority') ||
    checkRankedDomain(t, POLITICAL_RE, 'political_superiority') ||
    checkRankedDomain(t, GENDER_RE, 'gender_superiority') ||
    (/\b(convert|conversion)\s+(everyone|the\s+world|non)\b/i.test(t) && RELIGION_FAITH_RE.test(t)
      ? 'faith_superiority'
      : null) ||
    (/\b(master\s+race|chosen\s+people)\b/i.test(t) ? 'group_superiority' : null) ||
    (/\b(white|black|asian)\s+(supremacy|supremacist|power)\b/i.test(t) ? 'group_superiority' : null)
  );
}