import {
  TBC_LABEL,
  type CandidateAnalysis,
  type QuoteValidationSummary,
  type RejectedRequirement,
  type VerifiedRequirement,
} from './schemas.js';

export const PHASE2_VALIDATION_NOTE =
  'Phase 2 performs basic verbatim substring quote checks only. It does not guarantee semantic accuracy, detect negations/conflicts, or replace the full independent Evidence Gate planned for Phase 3.';

export interface QuoteValidationResult {
  requirements: VerifiedRequirement[];
  rejectedRequirements: RejectedRequirement[];
  quoteValidation: QuoteValidationSummary;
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

  // Tolerate incidental leading/trailing whitespace around an otherwise exact quote.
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

/**
 * Basic Phase 2 verbatim quote validation.
 *
 * Rules:
 * - Confirmed and Unclear items must cite an exact substring present in `sourceText`.
 *   Missing or non-verbatim quotes are rejected so unsupported claims cannot appear as facts.
 * - Missing items carry no fabricated quote (`sourceQuote: null`) and explicitly note
 *   "To be confirmed" inside their statement.
 */
export function validateCandidateQuotes(
  sourceText: string,
  candidate: CandidateAnalysis
): QuoteValidationResult {
  const requirements: VerifiedRequirement[] = [];
  const rejectedRequirements: RejectedRequirement[] = [];
  let missingEvidenceStripped = 0;

  for (const item of candidate.requirements) {
    const title = item.title.trim();
    const statement = item.statement.trim();
    const rationale = item.rationale.trim();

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
        title,
        statement: normalizedStatement,
        sourceQuote: null,
        quoteStart: null,
        quoteEnd: null,
        rationale,
      });
      continue;
    }

    // Confirmed and Unclear items require a verbatim quote from the original request.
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

    requirements.push({
      id: `req-${requirements.length + 1}`,
      category: item.category,
      status: item.status,
      title,
      statement,
      sourceQuote: match.quote,
      quoteStart: match.start,
      quoteEnd: match.end,
      rationale,
    });
  }

  return {
    requirements,
    rejectedRequirements,
    quoteValidation: {
      verificationScope: 'phase2_basic_verbatim_quote_check',
      totalCandidates: candidate.requirements.length,
      acceptedCount: requirements.length,
      rejectedCount: rejectedRequirements.length,
      missingEvidenceStripped,
      note: PHASE2_VALIDATION_NOTE,
    },
  };
}
