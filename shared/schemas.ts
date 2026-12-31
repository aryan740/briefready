import { z } from 'zod';

export const REQUEST_MIN_CHARS = 3;
export const REQUEST_MAX_CHARS = 15000;
export const TBC_LABEL = 'To be confirmed';

const HAS_MEANINGFUL_CONTENT = /[\p{L}\p{N}]/u;

export const RequirementCategorySchema = z.enum([
  'objective',
  'deliverables_features',
  'constraints_exclusions',
  'deadline',
  'budget',
  'client_responsibilities',
  'developer_responsibilities',
  'acceptance_criteria',
]);

export const RequirementStatusSchema = z.enum([
  'confirmed',
  'unclear',
  'missing',
]);

export const REQUIREMENT_CATEGORY_LABELS: Record<RequirementCategory, string> = {
  objective: 'Project objective',
  deliverables_features: 'Deliverables & features',
  constraints_exclusions: 'Constraints & exclusions',
  deadline: 'Deadline',
  budget: 'Budget',
  client_responsibilities: 'Client responsibilities',
  developer_responsibilities: 'Developer responsibilities',
  acceptance_criteria: 'Acceptance criteria',
};

export const AnalyzeRequestSchema = z.object({
  requestText: z
    .string({ required_error: 'requestText is required.' })
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, {
      message: 'Please enter a project request before analysing.',
    })
    .refine(
      (value) => value.length >= REQUEST_MIN_CHARS && HAS_MEANINGFUL_CONTENT.test(value),
      {
        message: 'Enter a brief project description (at least 3 characters with letters or numbers).',
      }
    )
    .refine((value) => value.length <= REQUEST_MAX_CHARS, {
      message: `Project requests cannot exceed ${REQUEST_MAX_CHARS.toLocaleString()} characters.`,
    }),
});

/**
 * Raw structured output schema expected from the Gemini model.
 * Must pass independent quote validation before returning to the client.
 */
export const CandidateRequirementSchema = z.object({
  category: RequirementCategorySchema,
  status: RequirementStatusSchema,
  title: z.string().min(1).max(160),
  statement: z.string().min(1).max(600),
  sourceQuote: z.string().nullable(),
  rationale: z.string().min(1).max(400),
});

export const CandidateAnalysisSchema = z.object({
  projectSummary: z.string().min(1).max(600),
  requirements: z.array(CandidateRequirementSchema).max(60),
});

/**
 * Verified requirement shape returned after Phase 2 basic verbatim quote checks.
 */
export const VerifiedRequirementSchema = z.object({
  id: z.string(),
  category: RequirementCategorySchema,
  status: RequirementStatusSchema,
  title: z.string(),
  statement: z.string(),
  sourceQuote: z.string().nullable(),
  quoteStart: z.number().int().nonnegative().nullable(),
  quoteEnd: z.number().int().positive().nullable(),
  rationale: z.string(),
});

export const RejectedRequirementSchema = z.object({
  category: RequirementCategorySchema,
  claimedStatus: RequirementStatusSchema,
  title: z.string(),
  attemptedQuote: z.string().nullable(),
  reason: z.enum(['missing_quote', 'quote_not_found_verbatim']),
  detail: z.string(),
});

export const QuoteValidationSummarySchema = z.object({
  verificationScope: z.literal('phase2_basic_verbatim_quote_check'),
  totalCandidates: z.number().int().nonnegative(),
  acceptedCount: z.number().int().nonnegative(),
  rejectedCount: z.number().int().nonnegative(),
  missingEvidenceStripped: z.number().int().nonnegative(),
  note: z.string(),
});

export const AnalyzeResponseSchema = z.object({
  analysisId: z.string(),
  engine: z.enum(['gemini', 'mock']),
  model: z.string(),
  analyzedAt: z.string(),
  projectSummary: z.string(),
  requirements: z.array(VerifiedRequirementSchema),
  rejectedRequirements: z.array(RejectedRequirementSchema),
  quoteValidation: QuoteValidationSummarySchema,
});

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('briefready-api'),
  team: z.literal('Team ScopeSignal'),
  phase: z.literal(2),
  aiConfigured: z.boolean(),
  model: z.string().nullable(),
  timestamp: z.string(),
});

export const ApiErrorResponseSchema = z.object({
  error: z.string(),
  code: z.enum([
    'validation_error',
    'invalid_json_body',
    'payload_too_large',
    'rate_limited',
    'cors_blocked',
    'missing_key',
    'timeout',
    'invalid_model_json',
    'model_schema_mismatch',
    'upstream_error',
    'not_found',
    'internal_error',
  ]),
  issues: z
    .array(
      z.object({
        path: z.string(),
        message: z.string(),
      })
    )
    .optional(),
});

export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type CandidateRequirement = z.infer<typeof CandidateRequirementSchema>;
export type CandidateAnalysis = z.infer<typeof CandidateAnalysisSchema>;
export type VerifiedRequirement = z.infer<typeof VerifiedRequirementSchema>;
export type RejectedRequirement = z.infer<typeof RejectedRequirementSchema>;
export type QuoteValidationSummary = z.infer<typeof QuoteValidationSummarySchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;
