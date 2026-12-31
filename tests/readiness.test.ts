import { describe, expect, it, vi } from 'vitest';
import {
  applyClarificationApproval,
  assessClientAnswer,
  buildWorkspaceDraft,
  reopenClarification,
  toggleSectionNonApplicable,
} from '../shared/briefBuilder.js';
import { runEvidenceGate } from '../shared/evidenceGate.js';
import { assessScopeReadiness } from '../shared/readiness.js';
import { executeWithBoundedRetry } from '../server/gemini.js';
import { formatBriefMarkdown } from '../shared/export.js';
import { TBC_LABEL, type AnalyzeResponse, type CandidateAnalysis } from '../shared/schemas.js';

function makeAnalysis(sourceText: string, candidate: CandidateAnalysis): AnalyzeResponse {
  const gated = runEvidenceGate(sourceText, candidate);
  return {
    analysisId: 'p5-test',
    engine: 'mock',
    model: 'mock-phase5',
    analyzedAt: '2026-12-31T06:30:00.000Z',
    sourceText,
    projectSummary: candidate.projectSummary,
    requirements: gated.requirements,
    conflicts: gated.conflicts,
    rejectedRequirements: gated.rejectedRequirements,
    verificationReport: gated.verificationReport,
  };
}

describe('Scope Readiness Assessment (Phase 5)', () => {
  it('reports Not ready with unresolved critical gaps and transparent denominator', () => {
    const analysis = makeAnalysis('Need a website ASAP', {
      projectSummary: 'Short request.',
      requirements: [
        {
          category: 'deliverables_features',
          status: 'confirmed',
          title: 'Website deliverable',
          statement: 'Build a website.',
          sourceQuote: 'Need a website ASAP',
          rationale: 'Stated.',
        },
        {
          category: 'budget',
          status: 'missing',
          title: 'Budget',
          statement: 'Not specified.',
          sourceQuote: null,
          rationale: 'Missing.',
        },
        {
          category: 'deadline',
          status: 'unclear',
          title: 'ASAP deadline',
          statement: 'No date.',
          sourceQuote: 'ASAP',
          rationale: 'Hedged.',
        },
      ],
    });

    const draft = buildWorkspaceDraft(analysis);
    const readiness = assessScopeReadiness(draft, analysis.conflicts);

    expect(readiness.applicableSections).toBe(8);
    expect(readiness.resolvedSections).toBe(1);
    expect(readiness.criticalUnresolvedLabels).toEqual([
      'Project objective',
      'Budget',
      'Timeline',
    ]);
    expect(readiness.status).toBe('not_ready');
    expect(readiness.disclaimer).toContain('not AI accuracy');
  });

  it('excludes non-applicable sections from the denominator cleanly', () => {
    const sourceText = 'Build a landing page. Launch May 10. Fixed budget $5,000. Goal is beta signups.';
    const analysis = makeAnalysis(sourceText, {
      projectSummary: 'Beta landing page.',
      requirements: [
        { category: 'objective', status: 'confirmed', title: 'Beta signups', statement: 'Goal is beta signups.', sourceQuote: 'Goal is beta signups.', rationale: 'Stated.' },
        { category: 'deliverables_features', status: 'confirmed', title: 'Landing page', statement: 'Build a landing page.', sourceQuote: 'Build a landing page.', rationale: 'Stated.' },
        { category: 'deadline', status: 'confirmed', title: 'May 10 launch', statement: 'Launch May 10.', sourceQuote: 'Launch May 10.', rationale: 'Stated.' },
        { category: 'budget', status: 'confirmed', title: '$5,000 budget', statement: 'Fixed budget $5,000.', sourceQuote: 'Fixed budget $5,000.', rationale: 'Stated.' },
      ],
    });

    let draft = buildWorkspaceDraft(analysis);
    draft = toggleSectionNonApplicable(draft, 'exclusions');
    draft = toggleSectionNonApplicable(draft, 'client_responsibilities');

    const readiness = assessScopeReadiness(draft, analysis.conflicts);
    expect(readiness.applicableSections).toBe(6);
    expect(readiness.nonApplicableSections).toBe(2);
    expect(readiness.resolvedSections).toBe(4);
    expect(readiness.status).toBe('ready');
    expect(readiness.label).toBe('Ready for scoping');

    // Critical sections CANNOT be hidden as N/A
    draft = toggleSectionNonApplicable(draft, 'budget');
    draft = toggleSectionNonApplicable(draft, 'timeline');
    expect(draft.briefSections.find((s) => s.key === 'budget')!.nonApplicable).toBe(false);
    expect(draft.briefSections.find((s) => s.key === 'timeline')!.nonApplicable).toBe(false);

    // Reversible
    draft = toggleSectionNonApplicable(draft, 'exclusions');
    expect(assessScopeReadiness(draft, analysis.conflicts).applicableSections).toBe(7);
  });
});

describe('Interactive Clarification Workflow & Provenance (Phase 5)', () => {
  it('flags ambiguous client replies so unresolved status is preserved', () => {
    expect(assessClientAnswer('').isEmpty).toBe(true);
    expect(assessClientAnswer('Maybe around $8,000 depending on the founder').isAmbiguous).toBe(true);
    expect(assessClientAnswer('TBD — we will check next week').isAmbiguous).toBe(true);
    expect(assessClientAnswer('Approved budget is $12,000 fixed price.').isAmbiguous).toBe(false);
  });

  it('applies approved clarification separately from original quotes and supports reopening/reverting', () => {
    const sourceText = 'Build a client portal with login. Launch date not specified yet.';
    const analysis = makeAnalysis(sourceText, {
      projectSummary: 'Client portal.',
      requirements: [
        { category: 'objective', status: 'confirmed', title: 'Client portal', statement: 'Build a client portal.', sourceQuote: 'Build a client portal with login.', rationale: 'Stated.' },
        { category: 'deliverables_features', status: 'confirmed', title: 'Portal with login', statement: 'Portal with login.', sourceQuote: 'Build a client portal with login.', rationale: 'Stated.' },
        { category: 'budget', status: 'missing', title: 'Budget', statement: 'Missing.', sourceQuote: null, rationale: 'Absent.' },
        { category: 'deadline', status: 'missing', title: 'Deadline', statement: 'Missing.', sourceQuote: null, rationale: 'Absent.' },
      ],
    });

    let draft = buildWorkspaceDraft(analysis);
    const budgetQ = draft.questions.find((q) => q.category === 'budget')!;

    // Record concrete reply
    draft = {
      ...draft,
      questions: draft.questions.map((q) =>
        q.id === budgetQ.id
          ? { ...q, clientAnswer: 'Approved budget is $12,000 fixed price.', approvedStatement: 'Approved budget is $12,000 fixed price.' }
          : q
      ),
    };

    // Approve & apply
    draft = applyClarificationApproval(draft, budgetQ.id);
    const budgetSection = draft.briefSections.find((s) => s.key === 'budget')!;
    expect(budgetSection.status).toBe('confirmed');
    expect(budgetSection.provenance).toBe('client_clarified');
    // Crucial: post-intake clarification MUST NEVER masquerade inside original `evidenceRefs`!
    expect(budgetSection.evidenceRefs).toHaveLength(0);
    expect(budgetSection.clarifications).toHaveLength(1);
    expect(budgetSection.clarifications[0].statement).toBe('Approved budget is $12,000 fixed price.');

    // Export distinguishes post-intake clarification from original source quotes
    const md = formatBriefMarkdown(analysis, draft);
    expect(md).toContain('[Updated via client clarification]');
    expect(md).toContain('Client clarification (post-intake, not original quote)');

    // Readiness updates live
    expect(assessScopeReadiness(draft, analysis.conflicts).clarificationsApplied).toBe(1);

    // Reopen & revert restores "To be confirmed" cleanly
    draft = reopenClarification(draft, budgetQ.id);
    const revertedBudget = draft.briefSections.find((s) => s.key === 'budget')!;
    expect(revertedBudget.status).toBe('unresolved');
    expect(revertedBudget.value).toBe(TBC_LABEL);
    expect(revertedBudget.clarifications).toHaveLength(0);
    expect(draft.questions.find((q) => q.id === budgetQ.id)!.resolved).toBe(false);
  });
});

describe('Bounded transient retry helper (Phase 5)', () => {
  it('retries once on transient 503 error and succeeds', async () => {
    const op = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('503 Service Unavailable'), { status: 503 }))
      .mockResolvedValueOnce('ok');
    const result = await executeWithBoundedRetry(op, { maxRetries: 1, retryDelayMs: 1 });
    expect(result.value).toBe('ok');
    expect(result.attempts).toBe(2);
    expect(op).toHaveBeenCalledTimes(2);
  });

  it('does NOT retry non-transient 404 or 400 errors', async () => {
    const op = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('404 NOT_FOUND'), { status: 404 }));
    await expect(
      executeWithBoundedRetry(op, { maxRetries: 1, retryDelayMs: 1 })
    ).rejects.toThrow(/404/);
    expect(op).toHaveBeenCalledTimes(1);
  });
});
