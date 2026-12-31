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
  | 'client_clarified'
  | 'unresolved'
  | 'user_edited'
  | 'not_applicable';

export type ItemProvenance =
  | 'source_confirmed'
  | 'source_derived'
  | 'user_edited'
  | 'user_added';

export type QuestionPriority = 'high' | 'medium' | 'low';

export type ClarificationStatus =
  | 'open'
  | 'answer_recorded'
  | 'approved'
  | 'needs_followup';

export interface EvidenceRef {
  quote: string;
  start: number;
  end: number;
}

/**
 * Post-intake client clarification stored strictly separately from
 * immutable original `evidenceRefs` so provenance is never conflated.
 */
export interface AppliedClarification {
  questionId: string;
  statement: string;
  clientReply: string;
  approvedAt: string;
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
  nonApplicable: boolean;
  unresolvedNote: string | null;
  evidenceRefs: EvidenceRef[];
  clarifications: AppliedClarification[];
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
  linkedSectionKey: BriefSectionKey;
  conflictId: string | null;
  question: string;
  originalQuestion: string;
  reason: string;
  evidence: EvidenceRef | null;
  secondaryEvidence: EvidenceRef | null;
  provenance: ItemProvenance;
  clarificationStatus: ClarificationStatus;
  resolved: boolean;
  clientAnswer: string;
  approvedStatement: string;
}

export interface WorkspaceDraft {
  briefSections: BriefSection[];
  checklist: ChecklistItem[];
  excludedItems: ExcludedItem[];
  questions: ClarificationQuestion[];
}

export interface AnswerQualityAssessment {
  isEmpty: boolean;
  isAmbiguous: boolean;
  matchedTerms: string[];
  warning: string | null;
}

const AMBIGUOUS_ANSWER_RULES: Array<{ label: string; pattern: RegExp }> = [
  { label: 'maybe / perhaps / possibly', pattern: /\b(?:maybe|perhaps|possibly|probably|might)\b/i },
  { label: 'TBD / not sure / undecided', pattern: /\b(?:tbd|tbc|not\s+sure|undecided|uncertain|don't\s+know|unknown|we'll\s+see|still\s+deciding)\b/i },
  { label: 'approximate / roughly / around', pattern: /\b(?:roughly|approx(?:imately)?|ballpark|around|somewhere\s+around|estimate)\b/i },
  { label: 'ASAP / soon / flexible', pattern: /\b(?:asap|soon|flexible|whenever|no\s+rush)\b/i },
  { label: 'depends / conditional', pattern: /\b(?:depends(?:\s+on)?|either\s+.+\s+or\s+|yes\s+and\s+no|if\s+possible)\b/i },
];

/**
 * Evaluates a recorded client reply before approving it into the project brief.
 * Prevents ambiguous or tentative replies from silently resolving critical gaps.
 */
export function assessClientAnswer(answer: string): AnswerQualityAssessment {
  const trimmed = answer.trim();
  if (trimmed.length === 0) {
    return {
      isEmpty: true,
      isAmbiguous: false,
      matchedTerms: [],
      warning: 'Enter the client reply before approving an update.',
    };
  }

  const matchedTerms = AMBIGUOUS_ANSWER_RULES.filter((rule) =>
    rule.pattern.test(trimmed)
  ).map((rule) => rule.label);

  if (matchedTerms.length > 0) {
    return {
      isEmpty: false,
      isAmbiguous: true,
      matchedTerms,
      warning:
        'This reply still sounds tentative or unresolved. Keep the decision unresolved / ask a follow-up rather than locking it as confirmed.',
    };
  }

  if (trimmed.length < 4) {
    return {
      isEmpty: false,
      isAmbiguous: true,
      matchedTerms: ['very short reply'],
      warning: 'This reply is too brief to verify unambiguously — clarify before locking it in.',
    };
  }

  return {
    isEmpty: false,
    isAmbiguous: false,
    matchedTerms: [],
    warning: null,
  };
}

export function mapCategoryToSectionKey(
  category: RequirementCategory,
  isExclusion = false
): BriefSectionKey {
  switch (category) {
    case 'objective':
      return 'objective';
    case 'deliverables_features':
      return 'deliverables_features';
    case 'constraints_exclusions':
      return isExclusion ? 'exclusions' : 'deliverables_features';
    case 'deadline':
      return 'timeline';
    case 'budget':
      return 'budget';
    case 'client_responsibilities':
      return 'client_responsibilities';
    case 'developer_responsibilities':
      return 'developer_responsibilities';
    case 'acceptance_criteria':
      return 'acceptance_criteria';
  }
}

const EXCLUSION_PATTERN =
  /\b(?:do\s+not\s+(?:include|need|build|store|add|collect)|don't\s+(?:include|need|build)|must\s+not|out\s+of\s+scope|exclud(?:e|es|ed|ing)|no\s+(?:mobile|native|ios|android|sms|text|online\s+payments?|payments?|insurance|blog|cms|medical\s+records?)|without\s+(?:sms|payments?|insurance|medical|mobile)|only\s+[—-]\s*no\s+|won't\s+need)\b/i;

const PRIORITY_RULE_REASON: Record<
  RequirementCategory,
  { priority: QuestionPriority; reason: string }
> = {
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
      nonApplicable: false,
      unresolvedNote,
      evidenceRefs: [],
      clarifications: [],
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
    nonApplicable: false,
    unresolvedNote,
    evidenceRefs,
    clarifications: [],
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

  const category: RequirementCategory =
    conflict.type === 'deadline'
      ? 'deadline'
      : conflict.type === 'budget'
        ? 'budget'
        : conflict.type === 'responsibility'
          ? 'client_responsibilities'
          : 'constraints_exclusions';

  return {
    id: `q-conflict-${conflict.id}`,
    priority: 'high',
    category,
    linkedSectionKey:
      conflict.type === 'deadline'
        ? 'timeline'
        : conflict.type === 'budget'
          ? 'budget'
          : conflict.type === 'responsibility'
            ? 'client_responsibilities'
            : 'deliverables_features',
    conflictId: conflict.id,
    question: questionByType[conflict.type],
    originalQuestion: questionByType[conflict.type],
    reason: `Resolves a ${conflict.severity}-severity ${conflict.type} contradiction found in the source text.`,
    evidence: { quote: conflict.quoteA, start: conflict.startA, end: conflict.endA },
    secondaryEvidence: { quote: conflict.quoteB, start: conflict.startB, end: conflict.endB },
    provenance: 'source_derived',
    clarificationStatus: 'open',
    resolved: false,
    clientAnswer: '',
    approvedStatement: '',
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
    linkedSectionKey: mapCategoryToSectionKey(req.category, isExclusionRequirement(req)),
    conflictId: null,
    question,
    originalQuestion: question,
    reason: rule.reason,
    evidence:
      req.sourceQuote !== null && req.quoteStart !== null && req.quoteEnd !== null
        ? { quote: req.sourceQuote, start: req.quoteStart, end: req.quoteEnd }
        : null,
    secondaryEvidence: null,
    provenance: 'source_derived',
    clarificationStatus: 'open',
    resolved: false,
    clientAnswer: '',
    approvedStatement: '',
  };
}

function recomputeSectionFromClarifications(section: BriefSection): BriefSection {
  if (section.nonApplicable) {
    return section;
  }

  if (section.clarifications.length === 0) {
    return {
      ...section,
      value: section.originalValue,
      status: section.originalStatus,
      provenance: section.originalProvenance,
    };
  }

  const lines: string[] = [];
  if (section.originalStatus === 'confirmed' && section.originalValue !== TBC_LABEL) {
    lines.push(section.originalValue);
  }
  for (const c of section.clarifications) {
    lines.push(c.statement);
  }

  return {
    ...section,
    value: lines.length === 1 ? lines[0] : lines.map((line) => `• ${line}`).join('\n'),
    status: 'confirmed',
    provenance: 'client_clarified',
  };
}

/**
 * Explicitly approves a client clarification reply and updates its linked brief section
 * WITHOUT modifying the immutable original source quotes (`evidenceRefs`).
 */
export function applyClarificationApproval(
  draft: WorkspaceDraft,
  questionId: string,
  approvedText?: string,
  approvedAt: string = new Date().toISOString()
): WorkspaceDraft {
  const question = draft.questions.find((q) => q.id === questionId);
  if (!question) return draft;

  const statement = (approvedText ?? question.approvedStatement ?? question.clientAnswer).trim();
  if (!statement) return draft;

  const updatedQuestions = draft.questions.map((q) =>
    q.id === questionId
      ? {
          ...q,
          approvedStatement: statement,
          clarificationStatus: 'approved' as const,
          resolved: true,
        }
      : q
  );

  const updatedSections = draft.briefSections.map((section) => {
    if (section.key !== question.linkedSectionKey) return section;
    const filtered = section.clarifications.filter((c) => c.questionId !== questionId);
    const nextClarifications: AppliedClarification[] = [
      ...filtered,
      {
        questionId,
        statement,
        clientReply: question.clientAnswer.trim(),
        approvedAt,
      },
    ];
    return recomputeSectionFromClarifications({
      ...section,
      nonApplicable: false,
      clarifications: nextClarifications,
    });
  });

  return {
    ...draft,
    briefSections: updatedSections,
    questions: updatedQuestions,
  };
}

/**
 * Reopens/reverts an approved clarification decision, removing its applied entry
 * from the linked brief section and restoring prior source-verified or unresolved state.
 */
export function reopenClarification(
  draft: WorkspaceDraft,
  questionId: string
): WorkspaceDraft {
  const question = draft.questions.find((q) => q.id === questionId);
  if (!question) return draft;

  const nextStatus: ClarificationStatus = question.clientAnswer.trim()
    ? assessClientAnswer(question.clientAnswer).isAmbiguous
      ? 'needs_followup'
      : 'answer_recorded'
    : 'open';

  const updatedQuestions = draft.questions.map((q) =>
    q.id === questionId
      ? {
          ...q,
          clarificationStatus: nextStatus,
          resolved: false,
        }
      : q
  );

  const updatedSections = draft.briefSections.map((section) => {
    if (section.key !== question.linkedSectionKey) return section;
    const remaining = section.clarifications.filter((c) => c.questionId !== questionId);
    return recomputeSectionFromClarifications({
      ...section,
      clarifications: remaining,
    });
  });

  return {
    ...draft,
    briefSections: updatedSections,
    questions: updatedQuestions,
  };
}

const NON_APPLICABLE_ALLOWED_KEYS: ReadonlySet<BriefSectionKey> = new Set([
  'exclusions',
  'client_responsibilities',
  'developer_responsibilities',
  'acceptance_criteria',
]);

export function canMarkSectionNonApplicable(key: BriefSectionKey): boolean {
  return NON_APPLICABLE_ALLOWED_KEYS.has(key);
}

/**
 * Marks a genuinely non-applicable NON-CRITICAL brief section (e.g., no exclusions needed)
 * so it is excluded cleanly from the readiness denominator.
 * Critical sections (Objective, Deliverables, Budget, Timeline) cannot be hidden as N/A.
 */
export function toggleSectionNonApplicable(
  draft: WorkspaceDraft,
  sectionKey: BriefSectionKey
): WorkspaceDraft {
  if (!canMarkSectionNonApplicable(sectionKey)) {
    return draft;
  }
  return {
    ...draft,
    briefSections: draft.briefSections.map((section) => {
      if (section.key !== sectionKey) return section;
      if (!section.nonApplicable) {
        return {
          ...section,
          nonApplicable: true,
          provenance: 'not_applicable',
        };
      }
      return recomputeSectionFromClarifications({
        ...section,
        nonApplicable: false,
      });
    }),
  };
}

/**
 * Builds a header summary strictly from Evidence-Gate-verified `confirmed` findings.
 * Never includes unverified AI prose, unclear/hedged items, missing gaps, or rejected claims.
 */
export function buildVerifiedSummary(requirements: VerifiedRequirement[]): string {
  const priorityOrder: Record<RequirementCategory, number> = {
    objective: 0,
    deliverables_features: 1,
    constraints_exclusions: 2,
    budget: 3,
    deadline: 4,
    client_responsibilities: 5,
    developer_responsibilities: 6,
    acceptance_criteria: 7,
  };

  const confirmed = requirements
    .filter((req) => req.status === 'confirmed' && req.title.trim().length > 0)
    .sort((a, b) => priorityOrder[a.category] - priorityOrder[b.category]);

  if (confirmed.length === 0) {
    return 'No confirmed requirements verified yet — review the Findings and Questions tabs before committing to scope.';
  }

  const clean = (text: string) => text.trim().replace(/\.$/, '');
  const shown = confirmed.slice(0, 2).map((req) => clean(req.title));
  const extra = confirmed.length - shown.length;

  return extra > 0
    ? `Confirmed scope: ${shown.join('; ')} (+${extra} more verified finding${extra === 1 ? '' : 's'}).`
    : `Confirmed scope: ${shown.join('; ')}.`;
}

export function buildWorkspaceDraft(analysis: AnalyzeResponse): WorkspaceDraft {
  const reqs = analysis.requirements;

  const byCategory = (cat: RequirementCategory) =>
    reqs.filter((r) => r.category === cat);

  const confirmedExclusions = reqs.filter(
    (r) => r.status === 'confirmed' && isExclusionRequirement(r)
  );
  const unclearExclusions = reqs.filter(
    (r) => r.status !== 'confirmed' && isExclusionRequirement(r)
  );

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

  const checklist: ChecklistItem[] = [];
  const seenDeliverableTitles = new Set<string>();

  for (const req of byCategory('deliverables_features')) {
    if (req.status !== 'confirmed') continue;
    const lines = extractLinesFromRequirement(analysis.sourceText, req);
    for (const line of lines) {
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

  const questions: ClarificationQuestion[] = [];
  const conflictSpans: EvidenceRef[] = [];
  const seenQuestionKeys = new Set<string>();

  const pushQuestion = (q: ClarificationQuestion) => {
    const norm = q.question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenQuestionKeys.has(norm)) return;
    seenQuestionKeys.add(norm);
    questions.push(q);
  };

  for (const conflict of analysis.conflicts) {
    conflictSpans.push(
      { quote: conflict.quoteA, start: conflict.startA, end: conflict.endA },
      { quote: conflict.quoteB, start: conflict.startB, end: conflict.endB }
    );
    pushQuestion(buildConflictQuestion(conflict));
  }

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

  const coveredMissingCats = new Set<RequirementCategory>();
  for (const req of reqs) {
    if (req.status !== 'missing') continue;
    if (coveredMissingCats.has(req.category)) continue;
    coveredMissingCats.add(req.category);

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
      linkedSectionKey: mapCategoryToSectionKey(req.category, req.category === 'constraints_exclusions'),
      conflictId: null,
      question: text,
      originalQuestion: text,
      reason: rule.reason,
      evidence: null,
      secondaryEvidence: null,
      provenance: 'source_derived',
      clarificationStatus: 'open',
      resolved: false,
      clientAnswer: '',
      approvedStatement: '',
    });
  }

  // Ensure every unresolved brief domain (including developer_responsibilities) gets a
  // relevant clarification question even if the AI omitted a `missing` candidate for it.
  const sectionToCategory: Record<BriefSectionKey, RequirementCategory> = {
    objective: 'objective',
    deliverables_features: 'deliverables_features',
    exclusions: 'constraints_exclusions',
    budget: 'budget',
    timeline: 'deadline',
    client_responsibilities: 'client_responsibilities',
    developer_responsibilities: 'developer_responsibilities',
    acceptance_criteria: 'acceptance_criteria',
  };

  for (const section of briefSections) {
    if (section.status !== 'unresolved') continue;
    const category = sectionToCategory[section.key];
    if (coveredMissingCats.has(category)) continue;

    const alreadyAsked = questions.some(
      (q) =>
        q.linkedSectionKey === section.key ||
        q.category === category
    );
    if (alreadyAsked) continue;

    coveredMissingCats.add(category);
    const rule = PRIORITY_RULE_REASON[category];
    const text = MISSING_QUESTION_TEXT[category];
    pushQuestion({
      id: `q-missing-${category}`,
      priority: rule.priority,
      category,
      linkedSectionKey: section.key,
      conflictId: null,
      question: text,
      originalQuestion: text,
      reason: rule.reason,
      evidence: null,
      secondaryEvidence: null,
      provenance: 'source_derived',
      clarificationStatus: 'open',
      resolved: false,
      clientAnswer: '',
      approvedStatement: '',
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
