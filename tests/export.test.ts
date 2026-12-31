import { describe, expect, it } from 'vitest';
import { buildWorkspaceDraft } from '../shared/briefBuilder.js';
import { runEvidenceGate } from '../shared/evidenceGate.js';
import {
  formatBriefMarkdown,
  formatBriefPlainText,
  formatChecklistText,
  formatQuestionsText,
  formatSingleQuestionText,
} from '../shared/export.js';
import type { AnalyzeResponse } from '../shared/schemas.js';

describe('Phase 4 export formatters', () => {
  const sourceText =
    'Build a web portal for appointments. Do not include SMS reminders. Fixed budget is $9,000.';

  const gated = runEvidenceGate(sourceText, {
    projectSummary: 'Appointment portal.',
    requirements: [
      {
        category: 'deliverables_features',
        status: 'confirmed',
        title: 'Appointment web portal',
        statement: 'Build a web portal for appointments.',
        sourceQuote: 'Build a web portal for appointments.',
        rationale: 'Direct.',
      },
      {
        category: 'constraints_exclusions',
        status: 'confirmed',
        title: 'No SMS reminders',
        statement: 'Explicitly excludes SMS reminders.',
        sourceQuote: 'Do not include SMS reminders.',
        rationale: 'Exclusion.',
      },
      {
        category: 'budget',
        status: 'confirmed',
        title: 'Budget $9,000',
        statement: 'Fixed budget is $9,000.',
        sourceQuote: 'Fixed budget is $9,000.',
        rationale: 'Stated.',
      },
      {
        category: 'deadline',
        status: 'missing',
        title: 'Deadline',
        statement: 'No target date.',
        sourceQuote: null,
        rationale: 'Absent.',
      },
    ],
  });

  const analysis: AnalyzeResponse = {
    analysisId: 'exp-1',
    engine: 'mock',
    model: 'mock-export',
    analyzedAt: '2026-12-31T06:00:00.000Z',
    sourceText,
    projectSummary: 'Appointment portal.',
    requirements: gated.requirements,
    conflicts: gated.conflicts,
    rejectedRequirements: gated.rejectedRequirements,
    verificationReport: gated.verificationReport,
  };

  const draft = buildWorkspaceDraft(analysis);
  // Simulate a manual brief edit + a manually added checklist item + a client reply
  draft.briefSections[0] = {
    ...draft.briefSections[0],
    value: 'Custom edited objective note',
    provenance: 'user_edited',
  };
  draft.checklist.push({
    id: 'manual-1',
    title: 'Post-launch handover call',
    originalTitle: 'Post-launch handover call',
    checked: true,
    provenance: 'user_added',
    evidence: null,
  });
  draft.questions[0] = {
    ...draft.questions[0],
    clientAnswer: 'Targeting mid-May.',
    resolved: true,
  };

  it('preserves unresolved items, exclusions, manual-edit distinctions, and disclaimer in Markdown & Plain Text', () => {
    const md = formatBriefMarkdown(analysis, draft);
    expect(md).toContain('To be confirmed');
    expect(md).toContain('[Manually edited]');
    expect(md).toContain('[Added manually — not from client request]');
    expect(md).toContain('Explicitly Excluded (Out of Scope)');
    expect(md).toContain('No SMS reminders');
    expect(md).toContain('Client reply (post-intake): Targeting mid-May.');
    expect(md).toContain('does not guarantee semantic accuracy');

    const txt = formatBriefPlainText(analysis, draft);
    expect(txt).toContain('BRIEFREADY PROJECT BRIEF');
    expect(txt).toContain('[Manually edited]');
    expect(txt).toContain('[Added manually — not from client request]');
    expect(txt).toContain('EXPLICITLY EXCLUDED (OUT OF SCOPE)');
    expect(txt).toContain('DISCLAIMER:');
  });

  it('formats standalone checklist, full questions, and single question cleanly', () => {
    const checklist = formatChecklistText(draft.checklist, draft.excludedItems);
    expect(checklist).toContain('[ ] Appointment web portal');
    expect(checklist).toContain('[x] Post-launch handover call [Added manually — not from client request]');
    expect(checklist).toContain('No SMS reminders');

    const allQ = formatQuestionsText(draft.questions);
    expect(allQ).toContain('1. [HIGH · RESOLVED]');
    expect(allQ).toContain('Client reply (post-intake): Targeting mid-May.');

    const singleQ = formatSingleQuestionText(draft.questions[0]);
    expect(singleQ).toContain('[HIGH · RESOLVED]');
    expect(singleQ).toContain('Client reply (post-intake): Targeting mid-May.');
  });
});
