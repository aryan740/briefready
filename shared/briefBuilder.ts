import {
  TBC_LABEL,
  type AnalyzeResponse,
  type DetectedConflict,
  type RequirementCategory,
  type VerifiedRequirement,
} from './schemas.js';

export type BriefSectionKey =
  | 'objective'
  | 'deliverables_features'
  | 'exclusions'
  | 'budget'
  | 'timeline'
  | 'client_responsibilities'
  | 'developer_responsibilities'
  | 'acceptance_criteria';

export type BriefProvenance =
  | 'source_confirmed'
  | 'unresolved'
  | 'user_edited';

export type ItemProvenance =
  | 'source_confirmed'
  | 'source_derived'
  | 'user_edited'
  | 'user_added';

export type QuestionPriority = 'high' | 'medium' | 'low';

export interface EvidenceRef {
  quote: string;
  start: number;
  end: number;
}

export interface BriefSection {
  key: BriefSectionKey;
  label: string;
  value: string;
  originalValue: string;
  status: 'confirmed' | 'unresolved';
  originalStatus: 'confirmed' | 'unresolved';
  provenance: BriefProvenance;
  originalProvenance: BriefProvenance;
  unresolvedNote: string | null;
  evidenceRefs: EvidenceRef[];
}

export interface ChecklistItem {
  id: string;
  title: string;
  originalTitle: string;
  checked: boolean;
  provenance: ItemProvenance;
  evidence: EvidenceRef | null;
}

export interface ExcludedItem {
  id: string;
  title: string;
  evidence: EvidenceRef;
}

export interface ClarificationQuestion {
  id: string;
  priority: QuestionPriority;
  category: RequirementCategory;
  question: string;
  originalQuestion: string;
  reason: string;
  evidence: EvidenceRef | null;
  secondaryEvidence: EvidenceRef | null;
  provenance: ItemProvenance;
  resolved: boolean;
  clientAnswer: string;
}

export interface WorkspaceDraft {
  briefSections: BriefSection[];
  checklist: ChecklistItem[];
  excludedItems: ExcludedItem[];
  questions: ClarificationQuestion[];
}

const EXCLUSION_PATTERN =
  /\b(?:do\s+not\s+(?:include|need|build|store|add|collect)|don't\s+(?:include|need|build)|must\s+not|out\s+of\s+scope|exclud(?:e|es|ed|ing)|no\s+(?:mobile|native|ios|android|sms|text|online\s+payments?|payments?|insurance|blog|cms|medical\s+records?)|without\s+(?:sms|payments?|insurance|medical|mobile)|only\s+[—-]\s*no\s+|won't\s+need)\b/i;

const PRIORITY_RULE_REASON: Record<RequirementCategory, { priority: QuestionPriority; reason: string }> = {
  budget: {
    priority: 'high',
    reason: 'Directly determines project feasibility, pricing, and commercial terms.',
  },
  deadline: {
    priority: 'high',
    reason: 'Drives scheduling, phasing, and whether target dates are realistic.',
  },
  objective: {
    priority: 'high',
    reason: 'Defines the core outcome so work stays aligned with client goals.',
  },
  deliverables_features: {
    priority: 'high',
    reason: 'Clarifies what is strictly inside V1 scope versus deferred.',
  },
  client_responsibilities: {
    priority: 'medium',
    reason: 'Prevents delivery delays caused by missing assets, content, or approvals.',
  },
  developer_responsibilities: {
    priority: 'medium',
    reason: 'Avoids gaps around handoff, hosting, deployment, or ongoing support.',
  },
  acceptance_criteria: {
    priority: 'medium',
    reason: 'Establishes an objective finish line for sign-off.',
  },
  constraints_exclusions: {
    priority: 'low',
    reason: 'Confirms technical boundaries and out-of-scope items before kickoff.',
  },
};

const MISSING_QUESTION_TEXT: Record<RequirementCategory, string> = {
  objective: 'What is the primary goal or problem this project needs to solve?',
  deliverables_features: 'Which specific deliverables and features are required for the first release?',
  constraints_exclusions: 'Are there any platform constraints or features explicitly out of scope for V1?',
  deadline: 'What is the target delivery date, and is it tied to a fixed launch or event?',
  budget: 'What budget range or commercial model (fixed-price or hourly/retainer) applies to this project?',
  client_responsibilities: 'Which assets, content, access, or milestone approvals will your team provide?',
  developer_responsibilities: 'Which areas should our team own (design, build, deployment, training, or post-launch support)?',
  acceptance_criteria: 'How will we verify together that the project is complete and ready for sign-off?',
};

function spansOverlap(a: EvidenceRef, b: EvidenceRef): boolean {
  return a.start < b.end && b.start < a.end;
}

function isExclusionRequirement(req: VerifiedRequirement): boolean {
  if (req.category !== 'constraints_exclusions') return false;
  return (
    EXCLUSION_PATTERN.test(req.title) ||
    EXCLUSION_PATTERN.test(req.statement) ||
    (req.sourceQuote !== null && EXCLUSION_PATTERN.test(req.sourceQuote))
  );
}

function extractLinesFromRequirement(
  sourceText: string,
  req: VerifiedRequirement
): Array<{ text: string; evidence: EvidenceRef | null }> {
  if (!req.sourceQuote || req.quoteStart === null || req.quoteEnd === null) {
    return [{ text: req.title.trim(), evidence: null }];
  }

  const rawLines = req.sourceQuote
    .split('\n')
    .map((line) => line.replace(/^\s*[-*•]\s+/, '').trim())
    .filter((line) => line.length >= 6);

  // Only split when the quote genuinely contains multiple bullet/newline items.
  if (rawLines.length < 2) {
    return [
      {
        text: req.title.trim(),
        evidence: {
          quote: req.sourceQuote,
          start: req.quoteStart,
          end: req.quoteEnd,
        },
      },
    ];
  }

  const items: Array<{ text: string; evidence: EvidenceRef | null }> = [];
  let searchFrom = req.quoteStart;

  for (const line of rawLines) {
    const idx = sourceText.indexOf(line, searchFrom);
    if (idx !== -1 && idx + line.length <= req.quoteEnd) {
      searchFrom = idx + line.length;
      items.push({
        text: line.replace(/\.$/, ''),
        evidence: { quote: line, start: idx, end: idx + line.length },
      });
    } else {
      items.push({
        text: line.replace(/\.$/, ''),
        evidence: {
          quote: req.sourceQuote,
          start: req.quoteStart,
          end: req.quoteEnd,
        },
      });
    }
  }

  return items;
}

function buildSection(
  key: BriefSectionKey,
  label: string,
  confirmedItems: VerifiedRequirement[],
  unresolvedItems: VerifiedRequirement[],
  fallbackNote: string
): BriefSection {
  if (confirmedItems.length === 0) {
    const unresolvedNote =
      unresolvedItems.length > 0
        ? `${unresolvedItems.length} ${unresolvedItems.length === 1 ? 'item is' : 'items are'} unclear, missing, or conflicting — review the Questions tab.`
        : fallbackNote;
    return {
      key,
      label,
      value: TBC_LABEL,
      originalValue: TBC_LABEL,
      status: 'unresolved',
      originalStatus: 'unresolved',
      provenance: 'unresolved',
      originalProvenance: 'unresolved',
      unresolvedNote,
      evidenceRefs: [],
    };
  }

  const value =
    confirmedItems.length === 1
      ? confirmedItems[0].statement.trim()
      : confirmedItems.map((item) => `• ${item.statement.trim()}`).join('\n');

  const evidenceRefs: EvidenceRef[] = confirmedItems
    .filter(
      (item): item is VerifiedRequirement & {
        sourceQuote: string;
        quoteStart: number;
        quoteEnd: number;
      } =>
        item.sourceQuote !== null &&
        item.quoteStart !== null &&
        item.quoteEnd !== null
    )
    .map((item) => ({
      quote: item.sourceQuote,
      start: item.quoteStart,
      end: item.quoteEnd,
    }));

  const unresolvedNote =
    unresolvedItems.length > 0
      ? `Additional ${unresolvedItems.length} ${unresolvedItems.length === 1 ? 'item remains' : 'items remain'} unresolved — see Questions.`
      : null;

  return {
    key,
    label,
    value,
    originalValue: value,
    status: 'confirmed',
    originalStatus: 'confirmed',
    provenance: 'source_confirmed',
    originalProvenance: 'source_confirmed',
    unresolvedNote,
    evidenceRefs,
  };
}

function buildConflictQuestion(conflict: DetectedConflict): ClarificationQuestion {
  const questionByType: Record<DetectedConflict['type'], string> = {
    scope: 'One part of the request excludes a feature while another mentions including it. Is it strictly out of scope for V1 or required?',
    deadline: 'The request mentions both a target launch date and flexible deferral. Which timeline should we treat as the binding target?',
    budget: 'The request mentions differing budget figures or pricing models. Which budget cap and commercial structure are approved?',
    responsibility: 'Ownership appears undecided in the request. Who will own this deliverable end-to-end?',
    timezone: 'Should the system operate strictly in a single timezone, or convert and display times across multiple user timezones?',
    other: 'Two statements in the request appear to conflict. Which requirement should take priority?',
  };

  return {
    id: `q-conflict-${conflict.id}`,
    priority: 'high',
    category:
      conflict.type === 'deadline'
        ? 'deadline'
        : conflict.type === 'budget'
          ? 'budget'
          : conflict.type === 'responsibility'
            ? 'client_responsibilities'
            : 'constraints_exclusions',
    question: questionByType[conflict.type],
    originalQuestion: questionByType[conflict.type],
    reason: `Resolves a ${conflict.severity}-severity ${conflict.type} contradiction found in the source text.`,
    evidence: { quote: conflict.quoteA, start: conflict.startA, end: conflict.endA },
    secondaryEvidence: { quote: conflict.quoteB, start: conflict.startB, end: conflict.endB },
    provenance: 'source_derived',
    resolved: false,
    clientAnswer: '',
  };
}

function buildUnclearQuestion(req: VerifiedRequirement): ClarificationQuestion {
  const rule = PRIORITY_RULE_REASON[req.category];
  const shortTitle = req.title.replace(/\.$/, '').trim();

  const question =
    req.category === 'budget'
      ? `Can you confirm the approved budget or pricing model for "${shortTitle}"?`
      : req.category === 'deadline'
        ? `Can you confirm the target calendar date or firm milestone for "${shortTitle}"?`
        : req.category === 'client_responsibilities' || req.category === 'developer_responsibilities'
          ? `Who will own "${shortTitle}", and what turnaround or handoff is expected?`
          : `Could you clarify the exact scope expectation for "${shortTitle}"?`;

  return {
    id: `q-unclear-${req.id}`,
    priority: rule.priority,
    category: req.category,
    question,
    originalQuestion: question,
    reason: rule.reason,
    evidence:
      req.sourceQuote !== null && req.quoteStart !== null && req.quoteEnd !== null
        ? { quote: req.sourceQuote, start: req.quoteStart, end: req.quoteEnd }
        : null,
    secondaryEvidence: null,
    provenance: 'source_derived',
    resolved: false,
    clientAnswer: '',
  };
}

/**
 * Deterministically builds the editable Brief, Deliverables Checklist,
 * separate Scope Exclusions, and prioritised Clarification Questions strictly
 * from Evidence-Gate-verified findings.
 *
 * Guarantees:
 * - Only `status === 'confirmed'` requirements populate brief commitments or checklist items.
 * - Unresolved / ambiguous / conflicting / missing details remain "To be confirmed".
 * - Explicit exclusions never enter the required deliverables checklist.
 * - Rejected candidates are never referenced as commitments.
 */
export function buildWorkspaceDraft(analysis: AnalyzeResponse): WorkspaceDraft {
  const reqs = analysis.requirements;

  const byCategory = (cat: RequirementCategory) =>
    reqs.filter((r) => r.category === cat);

  // Separate explicit exclusions from general confirmed constraints
  const confirmedExclusions = reqs.filter(
    (r) => r.status === 'confirmed' && isExclusionRequirement(r)
  );
  const unclearExclusions = reqs.filter(
    (r) => r.status !== 'confirmed' && isExclusionRequirement(r)
  );

  // 1. Structured 8-section Brief (confirmed only; unresolved -> "To be confirmed")
  const briefSections: BriefSection[] = [
    buildSection(
      'objective',
      'Project objective',
      byCategory('objective').filter((r) => r.status === 'confirmed'),
      byCategory('objective').filter((r) => r.status !== 'confirmed'),
      'Not specified in the original request.'
    ),
    buildSection(
      'deliverables_features',
      'Deliverables and features',
      byCategory('deliverables_features').filter((r) => r.status === 'confirmed'),
      byCategory('deliverables_features').filter((r) => r.status !== 'confirmed'),
      'No confirmed deliverables stated.'
    ),
    buildSection(
      'exclusions',
      'Scope exclusions',
      confirmedExclusions,
      unclearExclusions,
      'No explicit exclusions confirmed — clarify V1 boundaries.'
    ),
    buildSection(
      'budget',
      'Budget',
      byCategory('budget').filter((r) => r.status === 'confirmed'),
      byCategory('budget').filter((r) => r.status !== 'confirmed'),
      'No approved budget or pricing model provided.'
    ),
    buildSection(
      'timeline',
      'Timeline',
      byCategory('deadline').filter((r) => r.status === 'confirmed'),
      byCategory('deadline').filter((r) => r.status !== 'confirmed'),
      'No firm deadline or target launch date confirmed.'
    ),
    buildSection(
      'client_responsibilities',
      'Client responsibilities',
      byCategory('client_responsibilities').filter((r) => r.status === 'confirmed'),
      byCategory('client_responsibilities').filter((r) => r.status !== 'confirmed'),
      'Client-provided assets, content, and review duties not confirmed.'
    ),
    buildSection(
      'developer_responsibilities',
      'Developer responsibilities',
      byCategory('developer_responsibilities').filter((r) => r.status === 'confirmed'),
      byCategory('developer_responsibilities').filter((r) => r.status !== 'confirmed'),
      'Developer delivery, deployment, and support scope not confirmed.'
    ),
    buildSection(
      'acceptance_criteria',
      'Acceptance criteria',
      byCategory('acceptance_criteria').filter((r) => r.status === 'confirmed'),
      byCategory('acceptance_criteria').filter((r) => r.status !== 'confirmed'),
      'No measurable sign-off criteria specified.'
    ),
  ];

  // 2. Deliverables checklist (confirmed actionable deliverables ONLY — never exclusions!)
  const checklist: ChecklistItem[] = [];
  const seenDeliverableTitles = new Set<string>();

  for (const req of byCategory('deliverables_features')) {
    if (req.status !== 'confirmed') continue;
    const lines = extractLinesFromRequirement(analysis.sourceText, req);
    for (const line of lines) {
      // Hard safety guard: never place an excluded feature into the required checklist.
      if (EXCLUSION_PATTERN.test(line.text)) continue;
      const key = line.text.toLowerCase();
      if (seenDeliverableTitles.has(key)) continue;
      seenDeliverableTitles.add(key);

      checklist.push({
        id: `chk-${checklist.length + 1}`,
        title: line.text,
        originalTitle: line.text,
        checked: false,
        provenance: 'source_confirmed',
        evidence: line.evidence,
      });
    }
  }

  // Separate explicit exclusions list
  const excludedItems: ExcludedItem[] = [];
  const seenExclusions = new Set<string>();

  for (const req of confirmedExclusions) {
    const lines = extractLinesFromRequirement(analysis.sourceText, req);
    for (const line of lines) {
      if (!line.evidence) continue;
      const key = line.text.toLowerCase();
      if (seenExclusions.has(key)) continue;
      seenExclusions.add(key);

      excludedItems.push({
        id: `excl-${excludedItems.length + 1}`,
        title: line.text,
        evidence: line.evidence,
      });
    }
  }

  // 3. Prioritised Client Clarification Questions (deduplicated, transparent rules)
  const questions: ClarificationQuestion[] = [];
  const conflictSpans: EvidenceRef[] = [];
  const seenQuestionKeys = new Set<string>();

  const pushQuestion = (q: ClarificationQuestion) => {
    const norm = q.question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenQuestionKeys.has(norm)) return;
    seenQuestionKeys.add(norm);
    questions.push(q);
  };

  // A. Conflicts first (High priority)
  for (const conflict of analysis.conflicts) {
    conflictSpans.push(
      { quote: conflict.quoteA, start: conflict.startA, end: conflict.endA },
      { quote: conflict.quoteB, start: conflict.startB, end: conflict.endB }
    );
    pushQuestion(buildConflictQuestion(conflict));
  }

  // B. Unclear items (skip if already covered directly by a conflict span)
  for (const req of reqs) {
    if (req.status !== 'unclear') continue;
    const reqSpan =
      req.quoteStart !== null && req.quoteEnd !== null && req.sourceQuote !== null
        ? { quote: req.sourceQuote, start: req.quoteStart, end: req.quoteEnd }
        : null;
    if (reqSpan && conflictSpans.some((cSpan) => spansOverlap(reqSpan, cSpan))) {
      continue;
    }
    pushQuestion(buildUnclearQuestion(req));
  }

  // C. Missing categories (one concise question per missing category)
  const coveredMissingCats = new Set<RequirementCategory>();
  for (const req of reqs) {
    if (req.status !== 'missing') continue;
    if (coveredMissingCats.has(req.category)) continue;
    coveredMissingCats.add(req.category);

    // Avoid duplicating a question already raised for a conflict in the same category.
    const alreadyConflictAsked = analysis.conflicts.some(
      (c) =>
        (c.type === 'deadline' && req.category === 'deadline') ||
        (c.type === 'budget' && req.category === 'budget')
    );
    if (alreadyConflictAsked) continue;

    const rule = PRIORITY_RULE_REASON[req.category];
    const text = MISSING_QUESTION_TEXT[req.category];
    pushQuestion({
      id: `q-missing-${req.category}`,
      priority: rule.priority,
      category: req.category,
      question: text,
      originalQuestion: text,
      reason: rule.reason,
      evidence: null,
      secondaryEvidence: null,
      provenance: 'source_derived',
      resolved: false,
      clientAnswer: '',
    });
  }

  const priorityOrder: Record<QuestionPriority, number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  questions.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return {
    briefSections,
    checklist,
    excludedItems,
    questions,
  };
}
