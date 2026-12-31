import type { BriefSectionKey, WorkspaceDraft } from './briefBuilder.js';
import { TBC_LABEL, type DetectedConflict } from './schemas.js';

export const CRITICAL_SECTION_KEYS: readonly BriefSectionKey[] = [
  'objective',
  'deliverables_features',
  'budget',
  'timeline',
];

export function isCriticalSectionKey(key: BriefSectionKey): boolean {
  return CRITICAL_SECTION_KEYS.includes(key);
}

export const READINESS_DISCLAIMER =
  'Scope readiness reflects documented brief completeness only — it is not AI accuracy, legal approval, or a guarantee that a project is ready for development.';

export type ReadinessStatus = 'ready' | 'needs_clarification' | 'not_ready';

export interface ScopeReadiness {
  status: ReadinessStatus;
  label: 'Ready for scoping' | 'Needs clarification' | 'Not ready — critical gaps';
  resolvedSections: number;
  applicableSections: number;
  nonApplicableSections: number;
  criticalResolved: number;
  criticalApplicable: number;
  criticalUnresolvedLabels: string[];
  totalConflicts: number;
  unresolvedConflicts: number;
  openQuestions: number;
  openHighQuestions: number;
  totalQuestions: number;
  clarificationsApplied: number;
  explanation: string;
  blockers: string[];
  disclaimer: string;
}

/**
 * Deterministic, transparent Scope Readiness Assessment.
 *
 * No arbitrary weights or inflated percentages:
 * - Directly counts resolved vs applicable structured brief sections.
 * - Excludes sections explicitly marked non-applicable (N/A) from the denominator.
 * - A section counts as resolved only when confirmed via source evidence, approved
 *   client clarification, or deliberate non-empty manual edit replacing "To be confirmed".
 * - Conflicts count as unresolved until their linked conflict question is approved/resolved.
 */
export function assessScopeReadiness(
  draft: WorkspaceDraft,
  conflicts: DetectedConflict[]
): ScopeReadiness {
  const applicable = draft.briefSections.filter((s) => !s.nonApplicable);
  const nonApplicableSections = draft.briefSections.length - applicable.length;

  const isSectionResolved = (s: WorkspaceDraft['briefSections'][number]): boolean => {
    const trimmed = s.value.trim();
    if (!trimmed || trimmed.toLowerCase() === TBC_LABEL.toLowerCase()) {
      return false;
    }
    return s.status === 'confirmed' || s.provenance === 'user_edited' || s.provenance === 'client_clarified';
  };

  const resolvedSections = applicable.filter(isSectionResolved).length;

  const criticalApplicableList = applicable.filter((s) =>
    CRITICAL_SECTION_KEYS.includes(s.key)
  );
  const criticalUnresolvedList = criticalApplicableList.filter(
    (s) => !isSectionResolved(s)
  );
  const criticalResolved =
    criticalApplicableList.length - criticalUnresolvedList.length;

  const resolvedConflictIds = new Set(
    draft.questions
      .filter((q) => q.conflictId !== null && q.resolved)
      .map((q) => q.conflictId!)
  );
  const unresolvedConflicts = conflicts.filter(
    (c) => !resolvedConflictIds.has(c.id)
  ).length;

  const openQuestionsList = draft.questions.filter((q) => !q.resolved);
  const openHighQuestions = openQuestionsList.filter(
    (q) => q.priority === 'high'
  ).length;

  const clarificationsApplied = draft.briefSections.reduce(
    (sum, s) => sum + s.clarifications.length,
    0
  );

  const blockers: string[] = [];
  if (unresolvedConflicts > 0) {
    blockers.push(
      `${unresolvedConflicts} unresolved contradiction${unresolvedConflicts === 1 ? '' : 's'} detected in the source request`
    );
  }
  if (criticalUnresolvedList.length > 0) {
    blockers.push(
      `Unresolved critical sections: ${criticalUnresolvedList.map((s) => s.label).join(', ')}`
    );
  }
  if (openHighQuestions > 0) {
    blockers.push(
      `${openHighQuestions} open high-priority clarification question${openHighQuestions === 1 ? '' : 's'}`
    );
  }

  let status: ReadinessStatus;
  let label: ScopeReadiness['label'];

  if (
    applicable.length > 0 &&
    unresolvedConflicts === 0 &&
    criticalUnresolvedList.length === 0 &&
    openHighQuestions === 0
  ) {
    status = 'ready';
    label = 'Ready for scoping';
  } else if (
    unresolvedConflicts > 0 ||
    (criticalApplicableList.length > 0 &&
      criticalResolved < Math.ceil(criticalApplicableList.length / 2))
  ) {
    status = 'not_ready';
    label = 'Not ready — critical gaps';
  } else {
    status = 'needs_clarification';
    label = 'Needs clarification';
  }

  const ratioPart = `${resolvedSections}/${applicable.length} applicable sections resolved`;
  const naPart = nonApplicableSections > 0 ? ` (${nonApplicableSections} marked N/A)` : '';
  const explanation =
    status === 'ready'
      ? `${ratioPart}${naPart}, 0 unresolved contradictions, and 0 open high-priority questions.`
      : `${ratioPart}${naPart}. Requires all critical sections (Objective, Deliverables, Budget, Timeline) resolved with zero unresolved contradictions or high-priority open questions.`;

  return {
    status,
    label,
    resolvedSections,
    applicableSections: applicable.length,
    nonApplicableSections,
    criticalResolved,
    criticalApplicable: criticalApplicableList.length,
    criticalUnresolvedLabels: criticalUnresolvedList.map((s) => s.label),
    totalConflicts: conflicts.length,
    unresolvedConflicts,
    openQuestions: openQuestionsList.length,
    openHighQuestions,
    totalQuestions: draft.questions.length,
    clarificationsApplied,
    explanation,
    blockers,
    disclaimer: READINESS_DISCLAIMER,
  };
}
