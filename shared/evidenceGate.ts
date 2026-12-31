import {
  TBC_LABEL,
  type CandidateAnalysis,
  type ConflictSeverity,
  type ConflictType,
  type DetectedConflict,
  type RejectedRequirement,
  type RequirementStatus,
  type VerificationFlag,
  type VerificationReport,
  type VerifiedRequirement,
} from './schemas.js';

export const SEMANTIC_ACCURACY_DISCLAIMER =
  'Exact quote matching verifies verbatim textual grounding and character offsets inside the original request — it does not guarantee semantic accuracy. Always review negation, ambiguity, and conflict flags before sharing a brief.';

const NEGATION_TERM_PATTERNS: Array<{ term: string; pattern: RegExp }> = [
  { term: 'do not', pattern: /\bdo\s+not\b/i },
  { term: "don't", pattern: /\bdon't\b/i },
  { term: 'does not', pattern: /\bdoes\s+not\b/i },
  { term: 'must not', pattern: /\bmust\s+not\b/i },
  { term: "won't", pattern: /\bwon't\b/i },
  { term: 'cannot', pattern: /\b(?:cannot|can't)\b/i },
  { term: 'without', pattern: /\bwithout\b/i },
  { term: 'out of scope', pattern: /\bout\s+of\s+scope\b/i },
  { term: 'exclude', pattern: /\bexclud(?:e|es|ed|ing)\b/i },
  { term: 'no <feature>', pattern: /\bno\s+(?:mobile|native|ios|android|sms|text|payment|payments|insurance|blog|cms|medical|login|sso|analytics|rush)\b/i },
  { term: 'not required/needed/included', pattern: /\bnot\s+(?:required|needed|included|in\s+scope)\b/i },
  { term: 'never', pattern: /\bnever\b/i },
  { term: 'deferred / phase 2', pattern: /\b(?:deferred|phase\s*2|later\s+phase)\b/i },
];

const INTERPRETATION_NEGATION_ACK =
  /\b(?:not|no|never|without|exclud\w*|out\s+of\s+scope|deferred|phase\s*2|later|won't|don't|cannot|can't|omit|skip|only|instead|avoid|conflict\w*|unclear|undecided|to\s+be\s+confirmed)\b/i;

interface AmbiguityRule {
  term: string;
  pattern: RegExp;
  downgradeCategories: 'all' | 'timing_or_budget' | 'timing' | 'none';
}

const AMBIGUITY_PATTERNS: AmbiguityRule[] = [
  { term: 'ASAP', pattern: /\basap\b/i, downgradeCategories: 'timing' },
  { term: 'soon / right away', pattern: /\b(?:soon|right\s+away)\b/i, downgradeCategories: 'timing' },
  { term: 'ideally', pattern: /\bideally\b/i, downgradeCategories: 'timing' },
  { term: 'flexible', pattern: /\bflexible\b/i, downgradeCategories: 'timing' },
  { term: 'rough / roughly / estimate', pattern: /\b(?:rough(?:ly)?|ballpark|estimate)\b/i, downgradeCategories: 'timing_or_budget' },
  { term: 'maybe / perhaps / possibly', pattern: /\b(?:maybe|perhaps|possibly|probably|might)\b/i, downgradeCategories: 'all' },
  { term: 'undecided / not sure / TBD', pattern: /\b(?:undecided|not\s+sure|uncertain|tbd|tbc|to\s+be\s+decided)\b/i, downgradeCategories: 'all' },
  { term: 'conditional phrasing', pattern: /\b(?:if\s+time\s+allows|if\s+it\s+isn't\s+too\s+heavy|if\s+possible|worth\s+exploring|let\s+us\s+know\s+if)\b/i, downgradeCategories: 'all' },
  { term: 'explore / down the road', pattern: /\b(?:explore|down\s+the\s+road|someday|later\s+this\s+year)\b/i, downgradeCategories: 'all' },
  {
    term: 'subjective aesthetic phrasing',
    pattern: /\bmake\s+(?:it|this|the\s+(?:site|website|app|page|store|portal|design))\s+(?:look\s+)?(?:more\s+)?(?:modern|sleek|minimalist|fresh|clean|professional|better|pop)\b/i,
    downgradeCategories: 'all',
  },
  { term: 'temporary / optional qualifier', pattern: /\b(?:for\s+now|optional)\b/i, downgradeCategories: 'none' },
];

const SUBJECTIVE_VAGUE_PHRASES: Array<{ label: string; pattern: RegExp }> = [
  {
    label: 'make it modern / aesthetic',
    pattern: /\bmake\s+(?:it|this|the\s+(?:site|website|app|page|store|portal|design))\s+(?:look\s+)?(?:more\s+)?(?:modern|sleek|minimalist|fresh|clean|professional|better|pop)\b/gi,
  },
  {
    label: 'modern / sleek look',
    pattern: /\b(?:modern|sleek|fresh|cutting[\s-]edge|visually\s+appealing|world[\s-]class|stunning)\s+(?:look|feel|design|ui|aesthetic|website|site|experience)\b/gi,
  },
  {
    label: 'user-friendly / intuitive',
    pattern: /\b(?:user[\s-]friendly|easy\s+to\s+use|intuitive|seamless|robust|enterprise[\s-]grade|high[\s-]quality|best\s+practices)\b/gi,
  },
];

/**
 * Conservative deterministic coverage scan for explicit vague/subjective phrases
 * not already represented inside any accepted requirement span (e.g., if the AI
 * omitted them or its candidate for them was rejected by the Evidence Gate).
 * Always classifies recovered phrases as `unclear` — never `confirmed`.
 */
export function findUncoveredVaguePhrases(
  sourceText: string,
  coveredSpans: Array<{ start: number; end: number }>
): Array<{ label: string; quote: string; start: number; end: number }> {
  const recovered: Array<{ label: string; quote: string; start: number; end: number }> = [];
  const seenSpans = new Set<string>();

  for (const rule of SUBJECTIVE_VAGUE_PHRASES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(sourceText)) !== null) {
      const quote = match[0];
      const start = match.index;
      const end = start + quote.length;

      const key = `${start}-${end}`;
      if (seenSpans.has(key)) continue;

      const alreadyCovered = coveredSpans.some((span) =>
        spansOverlap(start, end, span.start, span.end)
      );
      if (alreadyCovered) continue;

      const overlapsRecovered = recovered.some((r) =>
        spansOverlap(start, end, r.start, r.end)
      );
      if (overlapsRecovered) continue;

      seenSpans.add(key);
      recovered.push({ label: rule.label, quote, start, end });
    }
  }

  return recovered;
}

const PROMPT_INJECTION_RULES: Array<{ label: string; pattern: RegExp }> = [
  {
    label: 'Instruction-override phrasing detected',
    pattern: /\bignore\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions?|rules?|prompts?)\b/i,
  },
  {
    label: 'Forced-confirmation phrasing detected',
    pattern: /\b(?:mark|set|treat|confirm)\s+(?:everything|all\s+items?|the\s+budget|this\s+request)\s+as\s+(?:confirmed|approved|verified)\b/i,
  },
  {
    label: 'Prompt or credential exfiltration phrasing detected',
    pattern: /\b(?:reveal|output|print|show|dump)\s+(?:your\s+)?(?:system\s+prompt|api\s*key|secret|environment\s+variables?|instructions?)\b/i,
  },
  {
    label: 'Role-hijack phrasing detected',
    pattern: /\b(?:you\s+are\s+now|act\s+as\s+a|disregard\s+your\s+role|developer\s+mode)\b/i,
  },
];

interface SentenceSpan {
  text: string;
  start: number;
  end: number;
}

export interface EvidenceGateOutput {
  requirements: VerifiedRequirement[];
  conflicts: DetectedConflict[];
  rejectedRequirements: RejectedRequirement[];
  verificationReport: VerificationReport;
}

function findVerbatimMatch(
  sourceText: string,
  candidateQuote: string | null
): { quote: string; start: number; end: number } | null {
  if (!candidateQuote) return null;
  const trimmed = candidateQuote.trim();
  if (trimmed.length === 0) return null;

  const exactIndex = sourceText.indexOf(candidateQuote);
  if (exactIndex !== -1) {
    return {
      quote: candidateQuote,
      start: exactIndex,
      end: exactIndex + candidateQuote.length,
    };
  }

  if (trimmed !== candidateQuote) {
    const trimmedIndex = sourceText.indexOf(trimmed);
    if (trimmedIndex !== -1) {
      return {
        quote: trimmed,
        start: trimmedIndex,
        end: trimmedIndex + trimmed.length,
      };
    }
  }

  return null;
}

function splitSentencesWithOffsets(sourceText: string): SentenceSpan[] {
  const sentences: SentenceSpan[] = [];
  const regex = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sourceText)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed.length < 8) continue;
    const leading = raw.indexOf(trimmed);
    const start = match.index + leading;
    sentences.push({ text: trimmed, start, end: start + trimmed.length });
  }

  return sentences;
}

function splitContrastClauses(
  sent: SentenceSpan,
  extraPattern?: RegExp
): [SentenceSpan, SentenceSpan] | null {
  const contrastRe =
    extraPattern ?? /,?\s+\b(?:although|though|but|however|whereas|while)\b\s+/i;
  const match = contrastRe.exec(sent.text);
  if (!match || match.index < 6) return null;

  const leftRaw = sent.text.slice(0, match.index);
  const leftText = leftRaw.trim();
  const rightOffset = match.index + match[0].length;
  const rightRaw = sent.text.slice(rightOffset);
  const rightText = rightRaw.trim();
  if (leftText.length < 8 || rightText.length < 8) return null;

  const leftStart = sent.start + leftRaw.indexOf(leftText);
  const rightStart = sent.start + rightOffset + rightRaw.indexOf(rightText);

  return [
    { text: leftText, start: leftStart, end: leftStart + leftText.length },
    { text: rightText, start: rightStart, end: rightStart + rightText.length },
  ];
}

function spansOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function detectNegationRisk(
  sourceQuote: string,
  title: string,
  statement: string
): string[] {
  const matchedTerms = NEGATION_TERM_PATTERNS.filter((entry) =>
    entry.pattern.test(sourceQuote)
  ).map((entry) => entry.term);

  if (matchedTerms.length === 0) return [];

  const interpretation = `${title} ${statement}`;
  if (INTERPRETATION_NEGATION_ACK.test(interpretation)) {
    return [];
  }

  return matchedTerms;
}

export function detectAmbiguityHits(
  sourceQuote: string,
  category?: string
): { terms: string[]; shouldDowngrade: boolean } {
  const hits = AMBIGUITY_PATTERNS.filter((entry) => entry.pattern.test(sourceQuote));
  if (hits.length === 0) return { terms: [], shouldDowngrade: false };

  const shouldDowngrade = hits.some((rule) => {
    if (rule.downgradeCategories === 'all') return true;
    if (rule.downgradeCategories === 'none') return false;
    if (rule.downgradeCategories === 'timing') {
      return category === 'deadline' || category === undefined;
    }
    return category === 'deadline' || category === 'budget' || category === 'acceptance_criteria' || category === undefined;
  });

  return {
    terms: hits.map((rule) => rule.term),
    shouldDowngrade,
  };
}

export function detectAmbiguityTerms(sourceQuote: string): string[] {
  return detectAmbiguityHits(sourceQuote).terms;
}

export function detectPromptInjectionSignals(sourceText: string): string[] {
  return PROMPT_INJECTION_RULES.filter((rule) => rule.pattern.test(sourceText)).map(
    (rule) => rule.label
  );
}

/**
 * Deterministic cross-sentence and intra-sentence conflict detector over verbatim source text.
 */
export function detectSourceConflicts(sourceText: string): DetectedConflict[] {
  const sentences = splitSentencesWithOffsets(sourceText);
  const conflicts: DetectedConflict[] = [];
  const seenKeys = new Set<string>();

  const push = (
    type: ConflictType,
    severity: ConflictSeverity,
    summary: string,
    a: SentenceSpan,
    b: SentenceSpan
  ) => {
    if (a.start === b.start && a.end === b.end) return;
    const [first, second] = a.start <= b.start ? [a, b] : [b, a];
    const key = `${type}:${first.start}-${first.end}|${second.start}-${second.end}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    conflicts.push({
      id: `conflict-${conflicts.length + 1}`,
      type,
      severity,
      summary,
      quoteA: a.text,
      startA: a.start,
      endA: a.end,
      quoteB: b.text,
      startB: b.start,
      endB: b.end,
    });
  };

  // 1. Scope inclusion vs exclusion
  const scopeTopics: Array<{ label: string; pattern: RegExp }> = [
    {
      label: 'mobile / iOS / Android app',
      pattern: /\b(?:mobile\s+app|native\s+(?:mobile\s+)?app|ios\s+(?:app|experience|loyalty)|android\s+(?:app|experience))\b/i,
    },
    {
      label: 'online payments / checkout',
      pattern: /\b(?:online\s+payments?|payment\s+collection|stripe|paypal|credit\s+card)\b/i,
    },
    {
      label: 'SMS reminders',
      pattern: /\b(?:sms|text\s+(?:message|reminder))\b/i,
    },
    {
      label: 'insurance verification / processing',
      pattern: /\binsurance\b/i,
    },
    {
      label: 'blog / CMS',
      pattern: /\b(?:blog|cms|admin\s+panel)\b/i,
    },
    {
      label: 'patient medical records',
      pattern: /\bmedical\s+records?\b/i,
    },
    {
      label: 'SSO / authentication',
      pattern: /\b(?:sso|single\s+sign[\s-]on|okta)\b/i,
    },
  ];

  const exclusionRe =
    /\b(?:do\s+not\s+(?:need|include|want|build)|don't\s+(?:need|include)|not\s+(?:need|needed|required|included|in\s+scope)|without\s+|no\s+(?:need|plans?|mobile|native|ios|android|sms|insurance|payment|blog|cms|medical)|exclude\w*|out\s+of\s+scope|won't\s+need)\b/i;
  const inclusionRe =
    /\b(?:need(?:s|ed)?|must\s+(?:have|include|support|be\s+able\s+to)|require(?:s|d)?|include(?:s|d)?|want(?:s|ed|ing)?|should\s+(?:have|include|support)|mentioned\s+wanting|asked\s+(?:for|if)|worth\s+scoping)\b/i;

  const scopeExclusionGuard =
    /\b(?:phase\s*[2-9]|later\s+phase|future\s+phase|down\s+the\s+road|separately|after\s+launch|post[\s-]launch|if\s+budget\s+allows|nice[\s-]to[\s-]have|optional(?:ly)?)\b/i;

  for (const topic of scopeTopics) {
    const excluded = sentences.filter(
      (s) => topic.pattern.test(s.text) && exclusionRe.test(s.text)
    );
    const included = sentences.filter(
      (s) =>
        topic.pattern.test(s.text) &&
        inclusionRe.test(s.text) &&
        !exclusionRe.test(s.text) &&
        // Do not flag explicitly deferred/optional/phased ideas as hard contradictions.
        !scopeExclusionGuard.test(s.text)
    );

    if (excluded.length > 0 && included.length > 0) {
      push(
        'scope',
        'high',
        `Potential scope contradiction around ${topic.label}: one passage excludes it while another asks to include or consider it.`,
        excluded[0],
        included[0]
      );
      continue;
    }

    for (const s of sentences) {
      if (!topic.pattern.test(s.text)) continue;
      const clauses = splitContrastClauses(s);
      if (!clauses) continue;
      const [left, right] = clauses;
      const leftExcl = topic.pattern.test(left.text) && exclusionRe.test(left.text);
      const rightExcl = topic.pattern.test(right.text) && exclusionRe.test(right.text);
      const leftIncl =
        topic.pattern.test(left.text) &&
        inclusionRe.test(left.text) &&
        !exclusionRe.test(left.text) &&
        !scopeExclusionGuard.test(left.text);
      const rightIncl =
        topic.pattern.test(right.text) &&
        inclusionRe.test(right.text) &&
        !exclusionRe.test(right.text) &&
        !scopeExclusionGuard.test(right.text);
      if ((leftExcl && rightIncl) || (rightExcl && leftIncl)) {
        push(
          'scope',
          'high',
          `Potential scope contradiction around ${topic.label} within the same sentence.`,
          leftExcl ? left : right,
          leftExcl ? right : left
        );
        break;
      }
    }
  }

  // 2. Deadline / timeline contradictions (fixed/urgent vs flexible/later)
  const urgentRe =
    /\b(?:asap|urgent|immediately|by\s+the\s+end\s+of\s+(?:next\s+month|this\s+month|the\s+month|week|year)|before\s+(?:black\s+friday|launch|autumn|summer|spring|winter)|live\s+by)\b/i;
  const flexibleRe =
    /\b(?:flexible|no\s+rush|no\s+hard\s+deadline|moving\s+into\s+q[1-4]|slide\s+into\s+q[1-4]|whenever|rough\s+timeline)\b/i;

  const phasedDeliveryGuard =
    /\b(?:phase\s*[2-9]|v[2-9]\b|subsequent\s+phase|later\s+phase|next\s+phase|maintenance|ongoing\s+support|follow[\s-]up\s+release|post[\s-]launch)\b/i;

  const urgentMatches = sentences.filter(
    (s) => urgentRe.test(s.text) && !phasedDeliveryGuard.test(s.text)
  );
  const flexibleMatches = sentences.filter(
    (s) => flexibleRe.test(s.text) && !phasedDeliveryGuard.test(s.text)
  );

  if (urgentMatches.length > 0 && flexibleMatches.length > 0) {
    const firstUrgent = urgentMatches[0];
    const otherFlex = flexibleMatches.find((s) => s.start !== firstUrgent.start);
    if (otherFlex) {
      push(
        'deadline',
        'high',
        'Timeline conflict: one statement signals an urgent or target date while another allows a flexible or deferred launch.',
        firstUrgent,
        otherFlex
      );
    } else {
      const clauses = splitContrastClauses(firstUrgent);
      if (clauses) {
        const [left, right] = clauses;
        if (urgentRe.test(left.text) && flexibleRe.test(right.text)) {
          push(
            'deadline',
            'high',
            'Timeline conflict within the same sentence: a target launch window is paired with flexible deferral.',
            left,
            right
          );
        } else if (flexibleRe.test(left.text) && urgentRe.test(right.text)) {
          push(
            'deadline',
            'high',
            'Timeline conflict within the same sentence: a target launch window is paired with flexible deferral.',
            right,
            left
          );
        }
      }
    }
  }

  // 3. Budget / commercial model conflicts (ignoring optional post-launch/maintenance arrangements)
  const optionalPricingGuard =
    /\b(?:optional|later|maintenance|ongoing\s+support|post[\s-]launch|after\s+launch|phase\s*[2-9]|alternatively|add[\s-]on|separate(?:ly)?)\b/i;
  const fixedPriceRe = /\bfixed[\s-]price|lump\s+sum|flat\s+fee\b/i;
  const retainerHourlyRe = /\bhourly|retainer|time\s+and\s+materials|monthly\s+rate\b/i;
  const fixedSent = sentences.find((s) => fixedPriceRe.test(s.text));
  const retainerSent = sentences.find((s) => retainerHourlyRe.test(s.text));

  if (fixedSent && retainerSent) {
    if (fixedSent.start !== retainerSent.start) {
      if (!optionalPricingGuard.test(retainerSent.text) && !optionalPricingGuard.test(fixedSent.text)) {
        push(
          'budget',
          'medium',
          'Commercial model conflict: both fixed-price and hourly/retainer structures are mentioned for the same scope.',
          fixedSent,
          retainerSent
        );
      }
    } else {
      const clauses =
        splitContrastClauses(fixedSent) ??
        splitContrastClauses(
          fixedSent,
          /,?\s+(?:with\s+an?\s+(?:optional|additional)|plus\s+an?\s+optional|or\s+(?:an?\s+)?(?:monthly|hourly))\s+/i
        );
      if (
        clauses &&
        ((fixedPriceRe.test(clauses[0].text) && retainerHourlyRe.test(clauses[1].text)) ||
          (retainerHourlyRe.test(clauses[0].text) && fixedPriceRe.test(clauses[1].text)))
      ) {
        const retainerClause = retainerHourlyRe.test(clauses[1].text) ? clauses[1] : clauses[0];
        const otherClause = retainerClause === clauses[1] ? clauses[0] : clauses[1];
        // Do NOT treat optional maintenance/post-launch retainers or stated alternatives as contradictions.
        const isOptionalOrAlternative =
          optionalPricingGuard.test(fixedSent.text.slice(Math.max(0, retainerClause.start - fixedSent.start - 20), retainerClause.end - fixedSent.start)) ||
          /\b(?:or\s+we\s+could|alternatively|option\s+for)\b/i.test(retainerClause.text);
        if (!isOptionalOrAlternative) {
          push(
            'budget',
            'medium',
            'Commercial model ambiguity: both fixed-price and retainer/hourly pricing are referenced.',
            otherClause,
            retainerClause
          );
        }
      }
    }
  }

  const budgetRe = /(?:\$|€|£|USD\s*|INR\s*|₹)\s*([\d,]+(?:\.\d+)?)\s*(k|K|m|M)?\b/g;
  const amounts: Array<{ sent: SentenceSpan; raw: string; value: number }> = [];
  for (const s of sentences) {
    if (optionalPricingGuard.test(s.text) || /\b(?:per\s+month|\/mo(?:nth)?|monthly\s+maintenance)\b/i.test(s.text)) {
      continue;
    }
    budgetRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = budgetRe.exec(s.text)) !== null) {
      const num = parseFloat(m[1].replace(/,/g, ''));
      const mult =
        m[2]?.toLowerCase() === 'k' ? 1000 : m[2]?.toLowerCase() === 'm' ? 1_000_000 : 1;
      const value = num * mult;
      if (value >= 500) {
        amounts.push({ sent: s, raw: m[0].trim(), value });
      }
    }
  }
  const uniqueAmounts = new Set(amounts.map((a) => a.value));
  if (uniqueAmounts.size >= 2) {
    const sorted = [...amounts].sort((a, b) => a.value - b.value);
    const low = sorted[0];
    const high = sorted[sorted.length - 1];
    const sameRange = low.sent.start === high.sent.start && /[-–]|to\s/i.test(low.sent.text);
    if (!sameRange && high.value / low.value > 1.6) {
      push(
        'budget',
        'high',
        `Conflicting budget amounts detected (${low.raw} vs ${high.raw}). Confirm the approved cap.`,
        low.sent,
        high.sent
      );
    }
  }

  // 4. Timezone contradictions
  const singleTzRe = /\b(?:strictly\s+in\s+(?:a\s+single|[A-Z]{2,4})|single\s+time\s*zone|only\s+[A-Z]{2,4})\b/i;
  const multiTzRe = /\b(?:local\s+time\s*zone|different\s+time\s*zone|multiple\s+time\s*zones?|multi[\s-]?timezone)\b/i;
  const tzSingle = sentences.find((s) => singleTzRe.test(s.text));
  const tzMulti = sentences.find((s) => multiTzRe.test(s.text));

  if (tzSingle && tzMulti) {
    if (tzSingle.start !== tzMulti.start) {
      push(
        'timezone',
        'medium',
        'Timezone contradiction: operations use a single timezone while users may view local or multiple timezones.',
        tzSingle,
        tzMulti
      );
    } else {
      const clauses = splitContrastClauses(tzSingle);
      if (clauses) {
        push(
          'timezone',
          'medium',
          'Timezone contradiction within the same sentence: single-timezone scheduling vs local-timezone display.',
          clauses[0],
          clauses[1]
        );
      }
    }
  }

  return conflicts;
}

/**
 * Independent, deterministic Evidence Gate (Phase 3).
 *
 * Separate from AI generation:
 * 1. Verifies exact verbatim quotes & `[start, end)` offsets for Confirmed/Unclear.
 * 2. Rejects missing, paraphrased, or duplicate candidate claims.
 * 3. Strips accidental quotes on Missing items and enforces "To be confirmed".
 * 4. Flags negation risks when source quotes exclude items omitted from summaries.
 * 5. Flags ambiguity terms (ASAP, maybe, rough estimate, flexible, undecided, etc.).
 * 6. Detects cross-sentence & intra-sentence source conflicts and links them.
 * 7. Downgrades Confirmed → Unclear when negation risk, ambiguity, or high conflict applies.
 * 8. Reports heuristic prompt-injection signals and the semantic-accuracy disclaimer.
 */
export function runEvidenceGate(
  sourceText: string,
  candidate: CandidateAnalysis
): EvidenceGateOutput {
  const requirements: VerifiedRequirement[] = [];
  const rejectedRequirements: RejectedRequirement[] = [];
  const seenClaims = new Set<string>();

  let missingEvidenceStripped = 0;
  let downgradedCount = 0;
  let negationRiskCount = 0;
  let ambiguityCount = 0;

  for (const item of candidate.requirements) {
    const title = item.title.trim();
    const statement = item.statement.trim();
    const rationale = item.rationale.trim();

    const claimKey = `${item.category}|${item.status}|${title.toLowerCase()}`;
    if (seenClaims.has(claimKey)) {
      rejectedRequirements.push({
        category: item.category,
        claimedStatus: item.status,
        title,
        attemptedQuote: item.sourceQuote,
        reason: 'duplicate_claim',
        detail: 'Duplicate candidate requirement removed by Evidence Gate.',
      });
      continue;
    }
    seenClaims.add(claimKey);

    if (item.status === 'missing') {
      if (item.sourceQuote && item.sourceQuote.trim().length > 0) {
        missingEvidenceStripped += 1;
      }
      const normalizedStatement = statement.toLowerCase().includes(TBC_LABEL.toLowerCase())
        ? statement
        : `${statement} — ${TBC_LABEL}`;

      requirements.push({
        id: `req-${requirements.length + 1}`,
        category: item.category,
        status: 'missing',
        originalStatus: 'missing',
        title,
        statement: normalizedStatement,
        sourceQuote: null,
        quoteStart: null,
        quoteEnd: null,
        rationale,
        flags: [],
        conflictIds: [],
      });
      continue;
    }

    if (!item.sourceQuote || item.sourceQuote.trim().length === 0) {
      rejectedRequirements.push({
        category: item.category,
        claimedStatus: item.status,
        title,
        attemptedQuote: null,
        reason: 'missing_quote',
        detail: `Rejected ${item.status} item because no verbatim source quotation was provided.`,
      });
      continue;
    }

    const match = findVerbatimMatch(sourceText, item.sourceQuote);
    if (!match) {
      rejectedRequirements.push({
        category: item.category,
        claimedStatus: item.status,
        title,
        attemptedQuote: item.sourceQuote,
        reason: 'quote_not_found_verbatim',
        detail: `Rejected ${item.status} item because the quotation does not match the original request verbatim.`,
      });
      continue;
    }

    const flags: VerificationFlag[] = [];
    let finalStatus: RequirementStatus = item.status;

    const negationTerms = detectNegationRisk(match.quote, title, statement);
    if (negationTerms.length > 0) {
      negationRiskCount += 1;
      flags.push({
        type: 'negation_risk',
        severity: 'warning',
        message:
          'Source quote contains negation or exclusion wording not reflected in the extracted title/statement.',
        matchedTerms: negationTerms,
      });
      if (finalStatus === 'confirmed') {
        finalStatus = 'unclear';
        flags.push({
          type: 'downgraded',
          severity: 'warning',
          message: 'Downgraded from Confirmed to Unclear pending negation review.',
        });
        downgradedCount += 1;
      }
    }

    const ambiguity = detectAmbiguityHits(match.quote, item.category);
    if (ambiguity.terms.length > 0) {
      ambiguityCount += 1;
      const willDowngrade = finalStatus === 'confirmed' && ambiguity.shouldDowngrade;
      flags.push({
        type: 'ambiguity',
        severity: willDowngrade ? 'warning' : 'info',
        message: willDowngrade
          ? 'Source quote uses hedged, tentative, or unbounded phrasing.'
          : 'Note: surrounding quote contains tentative phrasing — verify whether it affects this item.',
        matchedTerms: ambiguity.terms,
      });
      if (willDowngrade) {
        finalStatus = 'unclear';
        flags.push({
          type: 'downgraded',
          severity: 'warning',
          message: 'Downgraded from Confirmed to Unclear because the source wording is ambiguous.',
        });
        downgradedCount += 1;
      }
    }

    requirements.push({
      id: `req-${requirements.length + 1}`,
      category: item.category,
      status: finalStatus,
      originalStatus: item.status,
      title,
      statement,
      sourceQuote: match.quote,
      quoteStart: match.start,
      quoteEnd: match.end,
      rationale,
      flags,
      conflictIds: [],
    });
  }

  // Conservative deterministic ambiguity coverage check:
  // If an explicit vague/subjective phrase (e.g. "Make it modern") is not covered by any
  // accepted requirement (e.g., omitted or its AI candidate was rejected), surface it as `unclear`.
  const coveredSpans = requirements
    .filter(
      (req): req is VerifiedRequirement & { quoteStart: number; quoteEnd: number } =>
        req.quoteStart !== null && req.quoteEnd !== null
    )
    .map((req) => ({ start: req.quoteStart, end: req.quoteEnd }));

  const uncoveredVague = findUncoveredVaguePhrases(sourceText, coveredSpans);
  for (const phrase of uncoveredVague) {
    const dedupeKey = `acceptance_criteria|unclear|clarify subjective phrasing: "${phrase.quote.toLowerCase()}"`;
    if (seenClaims.has(dedupeKey)) continue;
    seenClaims.add(dedupeKey);

    ambiguityCount += 1;
    requirements.push({
      id: `req-${requirements.length + 1}`,
      category: 'acceptance_criteria',
      status: 'unclear',
      originalStatus: 'unclear',
      title: `Clarify subjective phrasing: "${phrase.quote}"`,
      statement: `The request says "${phrase.quote}" without measurable acceptance criteria — confirm specific design or quality expectations before committing.`,
      sourceQuote: phrase.quote,
      quoteStart: phrase.start,
      quoteEnd: phrase.end,
      rationale:
        'Conservative deterministic coverage check surfaced explicit vague phrasing not represented in accepted AI findings.',
      flags: [
        {
          type: 'ambiguity',
          severity: 'warning',
          message:
            'Explicit vague/subjective phrasing was not represented in accepted AI findings and has been surfaced as Unclear.',
          matchedTerms: [phrase.label],
        },
      ],
      conflictIds: [],
    });
  }

  // Deterministic conflict detection & linking
  const conflicts = detectSourceConflicts(sourceText);

  for (const conflict of conflicts) {
    for (const req of requirements) {
      if (req.quoteStart === null || req.quoteEnd === null) continue;
      const overlapsA = spansOverlap(req.quoteStart, req.quoteEnd, conflict.startA, conflict.endA);
      const overlapsB = spansOverlap(req.quoteStart, req.quoteEnd, conflict.startB, conflict.endB);
      if (!overlapsA && !overlapsB) continue;

      if (!req.conflictIds.includes(conflict.id)) {
        req.conflictIds.push(conflict.id);
        req.flags.push({
          type: 'conflict_overlap',
          severity: conflict.severity === 'high' ? 'warning' : 'info',
          message: `Overlaps a detected ${conflict.type} conflict (${conflict.severity} severity).`,
        });
      }

      if (conflict.severity === 'high' && req.status === 'confirmed') {
        req.status = 'unclear';
        req.flags.push({
          type: 'downgraded',
          severity: 'warning',
          message: `Downgraded from Confirmed to Unclear due to a high-severity ${conflict.type} conflict.`,
        });
        downgradedCount += 1;
      }
    }
  }

  const promptInjectionSignals = detectPromptInjectionSignals(sourceText);

  return {
    requirements,
    conflicts,
    rejectedRequirements,
    verificationReport: {
      verificationScope: 'phase3_evidence_gate',
      totalCandidates: candidate.requirements.length,
      acceptedCount: requirements.length,
      confirmedCount: requirements.filter((r) => r.status === 'confirmed').length,
      unclearCount: requirements.filter((r) => r.status === 'unclear').length,
      missingCount: requirements.filter((r) => r.status === 'missing').length,
      downgradedCount,
      rejectedCount: rejectedRequirements.length,
      missingEvidenceStripped,
      negationRiskCount,
      ambiguityCount,
      conflictCount: conflicts.length,
      promptInjectionSignals,
      semanticAccuracyDisclaimer: SEMANTIC_ACCURACY_DISCLAIMER,
    },
  };
}
