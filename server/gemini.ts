import { GoogleGenAI } from '@google/genai';
import { CandidateAnalysisSchema, type CandidateAnalysis } from '../shared/schemas.js';
import { config, isGeminiConfigured } from './config.js';
import {
  BRIEFREADY_SYSTEM_INSTRUCTION,
  buildUntrustedPrompt,
  GEMINI_OUTPUT_SCHEMA,
} from './prompt.js';

export type GeminiErrorCode =
  | 'missing_key'
  | 'timeout'
  | 'invalid_model_json'
  | 'model_schema_mismatch'
  | 'rate_limited'
  | 'upstream_error';

export class GeminiServiceError extends Error {
  public readonly code: GeminiErrorCode;
  public readonly httpStatus: number;

  constructor(code: GeminiErrorCode, httpStatus: number, message: string) {
    super(message);
    this.name = 'GeminiServiceError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface ModelAnalysisResult {
  engine: 'gemini' | 'mock';
  model: string;
  candidate: CandidateAnalysis;
}

/**
 * Abstraction injected into Express routes so automated tests can exercise
 * real HTTP validation, prompt-boundary handling, error codes, and quote checks
 * using mock responses without making live Gemini API calls.
 */
export type ModelAnalyzer = (requestText: string) => Promise<ModelAnalysisResult>;

/**
 * Parses and validates raw JSON text returned by an AI model (or mock).
 * Used for both live Gemini responses and test harnesses.
 */
export function parseCandidateJson(rawText: string | undefined): CandidateAnalysis {
  if (!rawText || rawText.trim().length === 0) {
    throw new GeminiServiceError(
      'invalid_model_json',
      502,
      'AI model returned an empty response.'
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new GeminiServiceError(
      'invalid_model_json',
      502,
      'AI model returned malformed JSON that could not be parsed.'
    );
  }

  const validated = CandidateAnalysisSchema.safeParse(parsed);
  if (!validated.success) {
    throw new GeminiServiceError(
      'model_schema_mismatch',
      502,
      'AI model output did not match the required BriefReady JSON schema.'
    );
  }

  return validated.data;
}

export interface RetryOptions {
  maxRetries?: number;
  retryDelayMs?: number;
}

function isTransientUpstreamError(err: unknown): boolean {
  if (err instanceof GeminiServiceError) return false;
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  if ([500, 502, 503, 504].includes(status)) return true;

  const message = err instanceof Error ? err.message : '';
  if (/400|401|403|404|429|quota|rate\s*limit|resource_exhausted|invalid_argument|not_found/i.test(message)) {
    return false;
  }
  return /\b(?:500|502|503|504|unavailable|overloaded|econnreset|etimedout|fetch\s+failed)\b/i.test(
    message
  );
}

/**
 * Bounded retry helper for transient upstream failures only.
 * Never retries invalid keys, 404 model errors, 429 quotas, or malformed JSON.
 */
export async function executeWithBoundedRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<{ value: T; attempts: number }> {
  const maxRetries = Math.max(0, Math.min(2, options.maxRetries ?? 1));
  const retryDelayMs = options.retryDelayMs ?? 600;

  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      const value = await operation();
      return { value, attempts: attempt };
    } catch (err) {
      if (attempt <= maxRetries && isTransientUpstreamError(err)) {
        console.warn(
          JSON.stringify({
            event: 'gemini_transient_retry',
            attempt,
            maxRetries,
          })
        );
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
        continue;
      }
      throw err;
    }
  }
}

export const analyzeWithGemini: ModelAnalyzer = async (requestText) => {
  if (!isGeminiConfigured()) {
    throw new GeminiServiceError(
      'missing_key',
      503,
      'GEMINI_API_KEY is not configured on the backend server. Live AI analysis is unavailable.'
    );
  }

  const client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const { prompt } = buildUntrustedPrompt(requestText);

  let timer: NodeJS.Timeout | undefined;
  let rawText: string | undefined;

  try {
    const response = await Promise.race([
      executeWithBoundedRetry(
        () =>
          client.models.generateContent({
            model: config.geminiModel,
            contents: prompt,
            config: {
              systemInstruction: BRIEFREADY_SYSTEM_INSTRUCTION,
              temperature: 0.1,
              responseMimeType: 'application/json',
              responseSchema: GEMINI_OUTPUT_SCHEMA,
            },
          }),
        { maxRetries: 1, retryDelayMs: 600 }
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new GeminiServiceError(
              'timeout',
              504,
              `Gemini API request timed out after ${Math.round(config.geminiTimeoutMs / 1000)}s.`
            )
          );
        }, config.geminiTimeoutMs);
      }),
    ]);

    rawText = response.value.text;
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      throw err;
    }
    const message = err instanceof Error ? err.message : '';
    if (/429|quota|rate\s*limit|resource_exhausted/i.test(message)) {
      throw new GeminiServiceError(
        'rate_limited',
        429,
        'Gemini API quota or rate limit was reached. Please retry shortly.'
      );
    }
    throw new GeminiServiceError(
      'upstream_error',
      503,
      'Google Gemini API is currently unavailable or rejected the request. You can retry shortly.'
    );
  } finally {
    if (timer) clearTimeout(timer);
  }

  const candidate = parseCandidateJson(rawText);
  return {
    engine: 'gemini',
    model: config.geminiModel,
    candidate,
  };
};
