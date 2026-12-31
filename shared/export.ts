import type {
  ChecklistItem,
  ClarificationQuestion,
  ExcludedItem,
  WorkspaceDraft,
} from './briefBuilder.js';
import { assessScopeReadiness } from './readiness.js';
import type { AnalyzeResponse } from './schemas.js';

function provenanceTag(provenance: string): string {
  if (provenance === 'user_edited') return ' [Manually edited]';
  if (provenance === 'client_clarified') return ' [Updated via client clarification]';
  if (provenance === 'not_applicable') return ' [Marked non-applicable]';
  if (provenance === 'user_added') return ' [Added manually — not from client request]';
  return '';
}

export function formatSingleQuestionText(question: ClarificationQuestion): string {
  const statusTag =
    question.clarificationStatus === 'approved'
      ? ' · APPROVED'
      : question.clarificationStatus === 'needs_followup'
        ? ' · NEEDS FOLLOW-UP'
        : question.resolved
          ? ' · RESOLVED'
          : '';
  const lines = [
    `[${question.priority.toUpperCase()}${statusTag}] ${question.question}${provenanceTag(question.provenance)}`,
  ];
  if (question.evidence) {
    lines.push(
      `Original source [${question.evidence.start}–${question.evidence.end}]: "${question.evidence.quote}"`
    );
  }
  if (question.secondaryEvidence) {
    lines.push(
      `Conflicting source [${question.secondaryEvidence.start}–${question.secondaryEvidence.end}]: "${question.secondaryEvidence.quote}"`
    );
  }
  if (question.clientAnswer.trim()) {
    lines.push(`Client reply (post-intake): ${question.clientAnswer.trim()}`);
  }
  if (question.clarificationStatus === 'approved' && question.approvedStatement.trim()) {
    lines.push(`Approved clarification: ${question.approvedStatement.trim()}`);
  }
  return lines.join('\n');
}

export function formatChecklistText(
  checklist: ChecklistItem[],
  excludedItems: ExcludedItem[]
): string {
  const lines: string[] = [];

  if (checklist.length === 0) {
    lines.push('(No confirmed deliverables yet — see Clarification Questions)');
  } else {
    for (const item of checklist) {
      const box = item.checked ? '[x]' : '[ ]';
      lines.push(`${box} ${item.title}${provenanceTag(item.provenance)}`);
      if (item.evidence) {
        lines.push(`    Source [${item.evidence.start}–${item.evidence.end}]: "${item.evidence.quote}"`);
      }
    }
  }

  if (excludedItems.length > 0) {
    lines.push('');
    lines.push('EXPLICITLY EXCLUDED (OUT OF SCOPE)');
    for (const excl of excludedItems) {
      lines.push(`- ${excl.title}`);
      lines.push(`  Source [${excl.evidence.start}–${excl.evidence.end}]: "${excl.evidence.quote}"`);
    }
  }

  return lines.join('\n');
}

export function formatQuestionsText(questions: ClarificationQuestion[]): string {
  if (questions.length === 0) {
    return '(No open clarification questions.)';
  }
  return questions
    .map((q, idx) => {
      const status =
        q.clarificationStatus === 'approved'
          ? ' · APPROVED'
          : q.clarificationStatus === 'needs_followup'
            ? ' · NEEDS FOLLOW-UP'
            : q.resolved
              ? ' · RESOLVED'
              : '';
      const lines = [
        `${idx + 1}. [${q.priority.toUpperCase()}${status}] ${q.question}${provenanceTag(q.provenance)}`,
        `   Why it matters: ${q.reason}`,
      ];
      if (q.evidence) {
        lines.push(`   Original source [${q.evidence.start}–${q.evidence.end}]: "${q.evidence.quote}"`);
      }
      if (q.secondaryEvidence) {
        lines.push(`   Conflicting source [${q.secondaryEvidence.start}–${q.secondaryEvidence.end}]: "${q.secondaryEvidence.quote}"`);
      }
      if (q.clientAnswer.trim()) {
        lines.push(`   Client reply (post-intake): ${q.clientAnswer.trim()}`);
      }
      if (q.clarificationStatus === 'approved' && q.approvedStatement.trim()) {
        lines.push(`   Approved clarification: ${q.approvedStatement.trim()}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

export function formatBriefMarkdown(
  analysis: AnalyzeResponse,
  draft: WorkspaceDraft
): string {
  const r = analysis.verificationReport;
  const readiness = assessScopeReadiness(draft, analysis.conflicts);
  const lines: string[] = [
    '# BriefReady Project Brief',
    '',
    `> **Scope Readiness:** ${readiness.label} (${readiness.resolvedSections}/${readiness.applicableSections} applicable sections resolved · ${readiness.unresolvedConflicts} unresolved conflict(s) · ${readiness.openQuestions} open question(s))`,
    `> **Engine:** ${analysis.engine} (${analysis.model}) | **Evidence Gate:** ${r.confirmedCount} confirmed · ${r.unclearCount} unclear · ${r.missingCount} missing · ${r.rejectedCount} rejected`,
    '',
    `*${readiness.disclaimer}*`,
    '',
    '## Brief Summary',
    '',
  ];

  for (const section of draft.briefSections) {
    const statusLabel = section.nonApplicable
      ? 'Not applicable'
      : section.status === 'confirmed'
        ? 'Confirmed'
        : 'Unresolved';
    lines.push(`### ${section.label} *(${statusLabel})*${provenanceTag(section.provenance)}`);
    lines.push('');
    lines.push(section.nonApplicable ? '*Marked non-applicable for this request.*' : section.value);
    if (section.evidenceRefs.length > 0 && !section.nonApplicable) {
      lines.push('');
      for (const ref of section.evidenceRefs) {
        lines.push(`> Original source [${ref.start}–${ref.end}]: "${ref.quote}"`);
      }
    }
    if (section.clarifications.length > 0 && !section.nonApplicable) {
      lines.push('');
      for (const c of section.clarifications) {
        lines.push(`> Client clarification (post-intake, not original quote): "${c.statement}"`);
      }
    } else if (
      !section.nonApplicable &&
      section.evidenceRefs.length === 0 &&
      section.unresolvedNote &&
      section.provenance !== 'user_edited'
    ) {
      lines.push('');
      lines.push(`*${section.unresolvedNote}*`);
    }
    lines.push('');
  }

  lines.push('## Deliverables Checklist');
  lines.push('');
  if (draft.checklist.length === 0) {
    lines.push('*No confirmed deliverables yet — unresolved scope must be clarified first.*');
  } else {
    for (const item of draft.checklist) {
      const box = item.checked ? 'x' : ' ';
      lines.push(`- [${box}] ${item.title}${provenanceTag(item.provenance)}`);
    }
  }
  lines.push('');

  if (draft.excludedItems.length > 0) {
    lines.push('### Explicitly Excluded (Out of Scope)');
    lines.push('');
    for (const excl of draft.excludedItems) {
      lines.push(`- ${excl.title} *([${excl.evidence.start}–${excl.evidence.end}])*`);
    }
    lines.push('');
  }

  if (draft.questions.length > 0) {
    lines.push('## Client Clarification Questions');
    lines.push('');
    lines.push(formatQuestionsText(draft.questions));
    lines.push('');
  }

  lines.push('---');
  lines.push(`*Evidence Gate Disclaimer:* ${r.semanticAccuracyDisclaimer}`);
  lines.push('*Prepared with BriefReady by Team ScopeSignal (CodeAtScale Hackathon).*');

  return lines.join('\n');
}

export function formatBriefPlainText(
  analysis: AnalyzeResponse,
  draft: WorkspaceDraft
): string {
  const r = analysis.verificationReport;
  const readiness = assessScopeReadiness(draft, analysis.conflicts);
  const lines: string[] = [
    'BRIEFREADY PROJECT BRIEF',
    '========================',
    `Scope Readiness: ${readiness.label} (${readiness.resolvedSections}/${readiness.applicableSections} applicable sections resolved, ${readiness.unresolvedConflicts} unresolved conflict(s))`,
    `Engine: ${analysis.engine} (${analysis.model})`,
    `Gate summary: ${r.confirmedCount} confirmed, ${r.unclearCount} unclear, ${r.missingCount} missing, ${r.rejectedCount} rejected`,
    `Note: ${readiness.disclaimer}`,
    '',
  ];

  for (const section of draft.briefSections) {
    const statusLabel = section.nonApplicable
      ? 'NOT APPLICABLE'
      : section.status === 'confirmed'
        ? 'CONFIRMED'
        : 'UNRESOLVED';
    lines.push(`${section.label.toUpperCase()} [${statusLabel}]${provenanceTag(section.provenance)}`);
    lines.push(section.nonApplicable ? 'Marked non-applicable for this request.' : section.value);
    if (!section.nonApplicable) {
      for (const ref of section.evidenceRefs) {
        lines.push(`  Original source [${ref.start}-${ref.end}]: "${ref.quote}"`);
      }
      for (const c of section.clarifications) {
        lines.push(`  Client clarification (post-intake): "${c.statement}"`);
      }
    }
    lines.push('');
  }

  lines.push('DELIVERABLES CHECKLIST');
  lines.push('----------------------');
  lines.push(formatChecklistText(draft.checklist, draft.excludedItems));
  lines.push('');

  lines.push('CLIENT CLARIFICATION QUESTIONS');
  lines.push('------------------------------');
  lines.push(formatQuestionsText(draft.questions));
  lines.push('');

  lines.push(`DISCLAIMER: ${r.semanticAccuracyDisclaimer}`);
  lines.push('Prepared with BriefReady by Team ScopeSignal (CodeAtScale Hackathon).');

  return lines.join('\n');
}
