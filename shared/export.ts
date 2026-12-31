import type {
  ChecklistItem,
  ClarificationQuestion,
  ExcludedItem,
  WorkspaceDraft,
} from './briefBuilder.js';
import type { AnalyzeResponse } from './schemas.js';

function provenanceTag(provenance: string): string {
  if (provenance === 'user_edited') return ' [Manually edited]';
  if (provenance === 'user_added') return ' [Added manually — not from client request]';
  return '';
}

export function formatSingleQuestionText(question: ClarificationQuestion): string {
  const lines = [`[${question.priority.toUpperCase()}] ${question.question}${provenanceTag(question.provenance)}`];
  if (question.evidence) {
    lines.push(`Source [${question.evidence.start}–${question.evidence.end}]: "${question.evidence.quote}"`);
  }
  if (question.secondaryEvidence) {
    lines.push(`Conflicting source [${question.secondaryEvidence.start}–${question.secondaryEvidence.end}]: "${question.secondaryEvidence.quote}"`);
  }
  if (question.clientAnswer.trim()) {
    lines.push(`Client reply: ${question.clientAnswer.trim()}`);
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
      const status = q.resolved ? ' · RESOLVED' : '';
      const lines = [
        `${idx + 1}. [${q.priority.toUpperCase()}${status}] ${q.question}${provenanceTag(q.provenance)}`,
        `   Why it matters: ${q.reason}`,
      ];
      if (q.evidence) {
        lines.push(`   Source [${q.evidence.start}–${q.evidence.end}]: "${q.evidence.quote}"`);
      }
      if (q.secondaryEvidence) {
        lines.push(`   Conflicting source [${q.secondaryEvidence.start}–${q.secondaryEvidence.end}]: "${q.secondaryEvidence.quote}"`);
      }
      if (q.clientAnswer.trim()) {
        lines.push(`   Client reply: ${q.clientAnswer.trim()}`);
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
  const lines: string[] = [
    '# BriefReady Project Brief',
    '',
    `> **Engine:** ${analysis.engine} (${analysis.model}) | **Verified:** ${r.confirmedCount} confirmed · ${r.unclearCount} unclear · ${r.missingCount} missing · ${r.conflictCount} conflict(s) · ${r.rejectedCount} rejected`,
    '',
    '## Brief Summary',
    '',
  ];

  for (const section of draft.briefSections) {
    const statusLabel = section.status === 'confirmed' ? 'Confirmed' : 'Unresolved';
    lines.push(`### ${section.label} *(${statusLabel})*${provenanceTag(section.provenance)}`);
    lines.push('');
    lines.push(section.value);
    if (section.evidenceRefs.length > 0) {
      lines.push('');
      for (const ref of section.evidenceRefs) {
        lines.push(`> Source [${ref.start}–${ref.end}]: "${ref.quote}"`);
      }
    } else if (section.unresolvedNote && section.provenance !== 'user_edited') {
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
    draft.questions.forEach((q, idx) => {
      const resolved = q.resolved ? ' · RESOLVED' : '';
      lines.push(`${idx + 1}. **[${q.priority.toUpperCase()}${resolved}]** ${q.question}${provenanceTag(q.provenance)}`);
      lines.push(`   - Priority rationale: ${q.reason}`);
      if (q.evidence) {
        lines.push(`   - Source [${q.evidence.start}–${q.evidence.end}]: "${q.evidence.quote}"`);
      }
      if (q.secondaryEvidence) {
        lines.push(`   - Conflicting source [${q.secondaryEvidence.start}–${q.secondaryEvidence.end}]: "${q.secondaryEvidence.quote}"`);
      }
      if (q.clientAnswer.trim()) {
        lines.push(`   - Client reply: ${q.clientAnswer.trim()}`);
      }
    });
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
  const lines: string[] = [
    'BRIEFREADY PROJECT BRIEF',
    '========================',
    `Engine: ${analysis.engine} (${analysis.model})`,
    `Gate summary: ${r.confirmedCount} confirmed, ${r.unclearCount} unclear, ${r.missingCount} missing, ${r.conflictCount} conflict(s), ${r.rejectedCount} rejected`,
    '',
  ];

  for (const section of draft.briefSections) {
    const statusLabel = section.status === 'confirmed' ? 'CONFIRMED' : 'UNRESOLVED';
    lines.push(`${section.label.toUpperCase()} [${statusLabel}]${provenanceTag(section.provenance)}`);
    lines.push(section.value);
    for (const ref of section.evidenceRefs) {
      lines.push(`  Source [${ref.start}-${ref.end}]: "${ref.quote}"`);
    }
    if (section.evidenceRefs.length === 0 && section.unresolvedNote && section.provenance !== 'user_edited') {
      lines.push(`  Note: ${section.unresolvedNote}`);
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
