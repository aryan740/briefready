import { describe, expect, it } from 'vitest';
import {
  AnalyzeRequestSchema,
  REQUEST_MAX_CHARS,
  TBC_LABEL,
  type CandidateAnalysis,
} from '../shared/schemas.js';
import { validateCandidateQuotes } from '../shared/quoteValidation.js';

describe('AnalyzeRequestSchema', () => {
  it('accepts meaningful short project requests like "Need a website ASAP"', () => {
    const parsed = AnalyzeRequestSchema.safeParse({
      requestText: 'Need a website ASAP',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.requestText).toBe('Need a website ASAP');
    }
  });

  it('rejects empty and whitespace-only requests', () => {
    expect(AnalyzeRequestSchema.safeParse({ requestText: '' }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ requestText: '   \n\t  ' }).success).toBe(false);
  });

  it('rejects punctuation-only or ultra-trivial payloads', () => {
    expect(AnalyzeRequestSchema.safeParse({ requestText: 'hi' }).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ requestText: '???' }).success).toBe(false);
  });

  it('rejects requests exceeding the maximum length', () => {
    const oversized = 'a'.repeat(REQUEST_MAX_CHARS + 1);
    expect(AnalyzeRequestSchema.safeParse({ requestText: oversized }).success).toBe(false);
  });

  it('rejects non-string or missing requestText fields', () => {
    expect(AnalyzeRequestSchema.safeParse({}).success).toBe(false);
    expect(AnalyzeRequestSchema.safeParse({ requestText: 42 }).success).toBe(false);
  });
});

describe('validateCandidateQuotes (Phase 2 basic quote check)', () => {
  const source =
    'Need a marketing website ASAP. Do not include a blog. Client will supply logo files.';

  it('accepts confirmed and unclear items with exact verbatim quotes and computes offsets', () => {
    const candidate: CandidateAnalysis = {
      projectSummary: 'Marketing website requested urgently with logo supplied by client.',
      requirements: [
        {
          category: 'objective',
          status: 'confirmed',
          title: 'Marketing website',
          statement: 'Build a marketing website.',
          sourceQuote: 'Need a marketing website ASAP.',
          rationale: 'Explicitly stated.',
        },
        {
          category: 'deadline',
          status: 'unclear',
          title: 'Urgency without calendar date',
          statement: 'Client asked for ASAP delivery with no specific date.',
          sourceQuote: 'ASAP',
          rationale: 'Urgent wording without a concrete deadline.',
        },
      ],
    };

    const checked = validateCandidateQuotes(source, candidate);
    expect(checked.requirements).toHaveLength(2);
    expect(checked.rejectedRequirements).toHaveLength(0);
    expect(checked.requirements[0].quoteStart).toBe(0);
    expect(source.slice(checked.requirements[0].quoteStart!, checked.requirements[0].quoteEnd!)).toBe(
      'Need a marketing website ASAP.'
    );
    expect(checked.requirements[1].sourceQuote).toBe('ASAP');
  });

  it('rejects unsupported, paraphrased, or missing quotes on confirmed/unclear items', () => {
    const candidate: CandidateAnalysis = {
      projectSummary: 'Summary.',
      requirements: [
        {
          category: 'budget',
          status: 'confirmed',
          title: 'Invented $10,000 budget',
          statement: 'Budget is $10,000.',
          sourceQuote: 'Budget is $10,000 fixed price',
          rationale: 'Hallucinated quote.',
        },
        {
          category: 'acceptance_criteria',
          status: 'unclear',
          title: 'Missing quote on unclear item',
          statement: 'Must load fast.',
          sourceQuote: null,
          rationale: 'No quote attached.',
        },
        {
          category: 'constraints_exclusions',
          status: 'confirmed',
          title: 'Paraphrased exclusion',
          statement: 'Exclude blog section.',
          sourceQuote: 'No blogging functionality',
          rationale: 'Not verbatim.',
        },
      ],
    };

    const checked = validateCandidateQuotes(source, candidate);
    expect(checked.requirements).toHaveLength(0);
    expect(checked.rejectedRequirements).toHaveLength(3);
    expect(checked.rejectedRequirements.map((r) => r.reason)).toEqual([
      'quote_not_found_verbatim',
      'missing_quote',
      'quote_not_found_verbatim',
    ]);
  });

  it('strips accidental quotes on missing items and enforces "To be confirmed"', () => {
    const candidate: CandidateAnalysis = {
      projectSummary: 'Short brief.',
      requirements: [
        {
          category: 'budget',
          status: 'missing',
          title: 'Approved budget',
          statement: 'No budget mentioned.',
          sourceQuote: 'Need a marketing website ASAP.',
          rationale: 'Budget is absent.',
        },
      ],
    };

    const checked = validateCandidateQuotes(source, candidate);
    expect(checked.requirements).toHaveLength(1);
    expect(checked.requirements[0].sourceQuote).toBeNull();
    expect(checked.requirements[0].quoteStart).toBeNull();
    expect(checked.requirements[0].quoteEnd).toBeNull();
    expect(checked.requirements[0].statement).toContain(TBC_LABEL);
    expect(checked.quoteValidation.missingEvidenceStripped).toBe(1);
  });
});
