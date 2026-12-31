import { describe, expect, it } from 'vitest';
import { buildVerifiedSummary, buildWorkspaceDraft } from '../shared/briefBuilder.js';
import { runEvidenceGate } from '../shared/evidenceGate.js';
import { TBC_LABEL, type AnalyzeResponse, type CandidateAnalysis } from '../shared/schemas.js';

function makeAnalysis(sourceText: string, candidate: CandidateAnalysis): AnalyzeResponse {
  const gated = runEvidenceGate(sourceText, candidate);
  return {
    analysisId: 'test-analysis-id',
    engine: 'mock',
    model: 'mock-phase4-test',
    analyzedAt: '2026-12-31T06:00:00.000Z',
    sourceText,
    projectSummary: candidate.projectSummary,
    requirements: gated.requirements,
    conflicts: gated.conflicts,
    rejectedRequirements: gated.rejectedRequirements,
    verificationReport: gated.verificationReport,
  };
}

describe('buildWorkspaceDraft (Phase 4 brief, checklist & questions)', () => {
  it('builds all 8 brief sections from confirmed findings only and leaves unresolved/rejected as To be confirmed', () => {
    const sourceText = `Meridian Dental needs a web portal for online appointment requests.
- Request form collecting preferred day and time.
- Staff schedule view with approve action.
Do not include online payments or SMS reminders.
Target launch is April 30.
Fixed budget is $9,000.`;

    const candidate: CandidateAnalysis = {
      projectSummary: 'Dental appointment request portal.',
      requirements: [
        {
          category: 'objective',
          status: 'confirmed',
          title: 'Appointment portal',
          statement: 'Web portal for online appointment requests.',
          sourceQuote: 'Meridian Dental needs a web portal for online appointment requests.',
          rationale: 'Direct.',
        },
        {
          category: 'deliverables_features',
          status: 'confirmed',
          title: 'Core portal features',
          statement: 'Request form and staff schedule view.',
          sourceQuote:
            '- Request form collecting preferred day and time.\n- Staff schedule view with approve action.',
          rationale: 'Listed.',
        },
        {
          category: 'constraints_exclusions',
          status: 'confirmed',
          title: 'No online payments or SMS reminders',
          statement: 'Explicitly excludes online payments and SMS reminders.',
          sourceQuote: 'Do not include online payments or SMS reminders.',
          rationale: 'Explicit exclusion.',
        },
        {
          category: 'deadline',
          status: 'confirmed',
          title: 'April 30 launch',
          statement: 'Target launch April 30.',
          sourceQuote: 'Target launch is April 30.',
          rationale: 'Stated date.',
        },
        {
          category: 'budget',
          status: 'confirmed',
          title: 'Fixed $9,000 budget',
          statement: 'Fixed budget is $9,000.',
          sourceQuote: 'Fixed budget is $9,000.',
          rationale: 'Stated budget.',
        },
        {
          category: 'acceptance_criteria',
          status: 'missing',
          title: 'Acceptance criteria',
          statement: 'Not specified.',
          sourceQuote: null,
          rationale: 'Absent.',
        },
        {
          // Unsupported quote MUST be rejected by Evidence Gate and never enter brief/checklist
          category: 'developer_responsibilities',
          status: 'confirmed',
          title: 'Hallucinated 24/7 support',
          statement: 'Includes 24/7 pager support.',
          sourceQuote: 'Includes 24/7 emergency pager support',
          rationale: 'Fake quote.',
        },
      ],
    };

    const analysis = makeAnalysis(sourceText, candidate);
    const draft = buildWorkspaceDraft(analysis);

    expect(draft.briefSections).toHaveLength(8);
    expect(draft.briefSections.map((s) => s.key)).toEqual([
      'objective',
      'deliverables_features',
      'exclusions',
      'budget',
      'timeline',
      'client_responsibilities',
      'developer_responsibilities',
      'acceptance_criteria',
    ]);

    const obj = draft.briefSections.find((s) => s.key === 'objective')!;
    expect(obj.status).toBe('confirmed');
    expect(obj.evidenceRefs).toHaveLength(1);
    expect(sourceText.slice(obj.evidenceRefs[0].start, obj.evidenceRefs[0].end)).toBe(
      obj.evidenceRefs[0].quote
    );

    const exclusions = draft.briefSections.find((s) => s.key === 'exclusions')!;
    expect(exclusions.status).toBe('confirmed');
    expect(exclusions.value.toLowerCase()).toContain('excludes');

    // Rejected hallucination must NOT become confirmed developer responsibility
    const devResp = draft.briefSections.find((s) => s.key === 'developer_responsibilities')!;
    expect(devResp.status).toBe('unresolved');
    expect(devResp.value).toBe(TBC_LABEL);

    // Missing acceptance criteria must stay "To be confirmed"
    const criteria = draft.briefSections.find((s) => s.key === 'acceptance_criteria')!;
    expect(criteria.status).toBe('unresolved');
    expect(criteria.value).toBe(TBC_LABEL);

    // Checklist splits multi-line confirmed deliverables with exact sub-offsets
    expect(draft.checklist).toHaveLength(2);
    expect(draft.checklist.map((c) => c.title)).toEqual([
      'Request form collecting preferred day and time',
      'Staff schedule view with approve action',
    ]);
    for (const item of draft.checklist) {
      expect(item.provenance).toBe('source_confirmed');
      expect(sourceText.slice(item.evidence!.start, item.evidence!.end)).toBe(
        item.evidence!.quote
      );
    }

    // Explicit exclusions stay strictly separate from required deliverables
    expect(draft.excludedItems).toHaveLength(1);
    expect(draft.excludedItems[0].title).toBe('No online payments or SMS reminders');
    expect(draft.checklist.some((c) => /payments|sms/i.test(c.title))).toBe(false);
  });

  it('keeps conflicting or vague requests unresolved and generates prioritised non-duplicate questions', () => {
    const sourceText = `For this phase we definitely do not need a native mobile app — a responsive web storefront is enough. That said, our marketing lead mentioned wanting an iOS loyalty experience with restock push notifications, so let us know if that fits into the same build.

Timing: ideally live by the end of next month, though we're flexible about moving into Q1 if design polish needs extra time. Send over a rough estimate when you can.`;

    const candidate: CandidateAnalysis = {
      projectSummary: 'Storefront refresh with conflicting signals.',
      requirements: [
        {
          category: 'constraints_exclusions',
          status: 'confirmed',
          title: 'No native mobile app',
          statement: 'Explicitly excludes native mobile app.',
          sourceQuote:
            'For this phase we definitely do not need a native mobile app — a responsive web storefront is enough.',
          rationale: 'Stated.',
        },
        {
          category: 'deadline',
          status: 'unclear',
          title: 'Target launch vs Q1',
          statement: 'Conflicting timing statements.',
          sourceQuote:
            "Timing: ideally live by the end of next month, though we're flexible about moving into Q1 if design polish needs extra time.",
          rationale: 'Ambiguous.',
        },
        {
          category: 'budget',
          status: 'unclear',
          title: 'Rough estimate requested',
          statement: 'No approved budget.',
          sourceQuote: 'Send over a rough estimate when you can.',
          rationale: 'Hedged.',
        },
        {
          category: 'acceptance_criteria',
          status: 'missing',
          title: 'Acceptance criteria',
          statement: 'Missing.',
          sourceQuote: null,
          rationale: 'Not provided.',
        },
      ],
    };

    const analysis = makeAnalysis(sourceText, candidate);
    const draft = buildWorkspaceDraft(analysis);

    // Conflicting timeline & exclusion must NOT be treated as confirmed brief commitments
    expect(draft.briefSections.find((s) => s.key === 'timeline')!.value).toBe(TBC_LABEL);
    expect(draft.briefSections.find((s) => s.key === 'budget')!.value).toBe(TBC_LABEL);
    expect(draft.briefSections.find((s) => s.key === 'exclusions')!.value).toBe(TBC_LABEL);
    // Checklist must NOT contain the disputed iOS/mobile app
    expect(draft.checklist).toHaveLength(0);

    // High priority questions come before Medium priority questions
    const priorities = draft.questions.map((q) => q.priority);
    const firstMedium = priorities.indexOf('medium');
    const lastHigh = priorities.lastIndexOf('high');
    if (firstMedium !== -1 && lastHigh !== -1) {
      expect(lastHigh).toBeLessThan(firstMedium);
    }

    // Conflict questions preserve both verbatim quotes
    const scopeQ = draft.questions.find((q) => q.id.startsWith('q-conflict-') && q.secondaryEvidence);
    expect(scopeQ).toBeDefined();
    expect(scopeQ!.priority).toBe('high');
    expect(sourceText.slice(scopeQ!.evidence!.start, scopeQ!.evidence!.end)).toBe(
      scopeQ!.evidence!.quote
    );
    expect(
      sourceText.slice(scopeQ!.secondaryEvidence!.start, scopeQ!.secondaryEvidence!.end)
    ).toBe(scopeQ!.secondaryEvidence!.quote);

    // No duplicate questions
    const normalized = draft.questions.map((q) => q.question.toLowerCase().trim());
    expect(new Set(normalized).size).toBe(normalized.length);
  });

  it('handles short vague request "Need a website ASAP" without inventing deliverables or budget', () => {
    const sourceText = 'Need a website ASAP';
    const candidate: CandidateAnalysis = {
      projectSummary: 'Short website request with urgent timing.',
      requirements: [
        {
          category: 'objective',
          status: 'missing',
          title: 'Project objective',
          statement: 'Not specified.',
          sourceQuote: null,
          rationale: 'Missing.',
        },
        {
          category: 'deliverables_features',
          status: 'confirmed',
          title: 'Website deliverable',
          statement: 'Client requested a website.',
          sourceQuote: 'Need a website ASAP',
          rationale: 'Stated.',
        },
        {
          category: 'deadline',
          status: 'unclear',
          title: 'ASAP deadline',
          statement: 'Urgent without calendar date.',
          sourceQuote: 'ASAP',
          rationale: 'Ambiguous.',
        },
        {
          category: 'budget',
          status: 'missing',
          title: 'Budget',
          statement: 'Not stated.',
          sourceQuote: null,
          rationale: 'Missing.',
        },
      ],
    };

    const draft = buildWorkspaceDraft(makeAnalysis(sourceText, candidate));
    expect(draft.briefSections.find((s) => s.key === 'budget')!.value).toBe(TBC_LABEL);
    expect(draft.briefSections.find((s) => s.key === 'timeline')!.value).toBe(TBC_LABEL);
    expect(draft.briefSections.find((s) => s.key === 'objective')!.value).toBe(TBC_LABEL);
    expect(draft.checklist).toHaveLength(1);
    expect(draft.questions.some((q) => q.priority === 'high')).toBe(true);
  });

  it('derives header summary exclusively from verified confirmed findings', () => {
    const sourceText = 'Need a booking portal. Budget maybe $10,000?';
    const analysis = makeAnalysis(sourceText, {
      projectSummary: 'UNVERIFIED CLAIM: Guaranteed $50,000 enterprise deal.',
      requirements: [
        {
          category: 'objective',
          status: 'confirmed',
          title: 'Booking portal',
          statement: 'Build a booking portal.',
          sourceQuote: 'Need a booking portal.',
          rationale: 'Direct.',
        },
        {
          category: 'budget',
          status: 'unclear',
          title: 'Tentative budget',
          statement: 'Budget maybe $10,000.',
          sourceQuote: 'Budget maybe $10,000?',
          rationale: 'Hedged.',
        },
        {
          category: 'deadline',
          status: 'missing',
          title: 'Deadline',
          statement: 'Not specified.',
          sourceQuote: null,
          rationale: 'Missing.',
        },
      ],
    });

    const summary = buildVerifiedSummary(analysis.requirements);
    expect(summary).toBe('Confirmed scope: Booking portal.');
    expect(summary).not.toContain('UNVERIFIED CLAIM');
    expect(summary).not.toContain('Tentative budget');
    expect(summary).not.toContain('50,000');

    const zeroConfirmed = makeAnalysis('Need help soon', {
      projectSummary: 'Unverified model prose that must never appear.',
      requirements: [
        {
          category: 'deadline',
          status: 'unclear',
          title: 'Soon',
          statement: 'No date.',
          sourceQuote: 'soon',
          rationale: 'Ambiguous.',
        },
      ],
    });
    expect(buildVerifiedSummary(zeroConfirmed.requirements)).toContain(
      'No confirmed requirements verified yet'
    );
    expect(buildVerifiedSummary(zeroConfirmed.requirements)).not.toContain(
      'Unverified model prose'
    );
  });

  it('generates clarification questions for missing domains including developer_responsibilities even when omitted by AI', () => {
    const sourceText = 'Need a website. Make it modern.';
    const analysis = makeAnalysis(sourceText, {
      projectSummary: 'Website request.',
      requirements: [
        {
          category: 'deliverables_features',
          status: 'confirmed',
          title: 'Website deliverable',
          statement: 'Build a website.',
          sourceQuote: 'Need a website.',
          rationale: 'Direct.',
        },
        // Deliberately omit `developer_responsibilities`, `client_responsibilities`, `budget`, `deadline`
      ],
    });

    const draft = buildWorkspaceDraft(analysis);
    const categoriesAsked = draft.questions.map((q) => q.category);
    expect(categoriesAsked).toContain('developer_responsibilities');
    expect(categoriesAsked).toContain('client_responsibilities');
    expect(categoriesAsked).toContain('budget');
    expect(categoriesAsked).toContain('deadline');

    // Recovered "Make it modern" finding must produce an actionable clarification question
    expect(
      draft.questions.some(
        (q) => q.evidence && q.evidence.quote === 'Make it modern'
      )
    ).toBe(true);

    // No duplicate questions per missing category
    const devQuestions = draft.questions.filter(
      (q) => q.category === 'developer_responsibilities'
    );
    expect(devQuestions).toHaveLength(1);
    expect(devQuestions[0].linkedSectionKey).toBe('developer_responsibilities');
  });
});
