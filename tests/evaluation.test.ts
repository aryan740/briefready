import { describe, expect, it } from 'vitest';
import {
  detectAmbiguityTerms,
  detectNegationRisk,
  detectPromptInjectionSignals,
  detectSourceConflicts,
} from '../shared/evidenceGate.js';
import { AnalyzeRequestSchema } from '../shared/schemas.js';
import { SYNTHETIC_REQUESTS } from './fixtures/syntheticRequests.js';

describe('40 Synthetic Project-Request Deterministic Evaluation Suite', () => {
  it('contains exactly 40 distinct synthetic cases spanning all required categories', () => {
    expect(SYNTHETIC_REQUESTS).toHaveLength(40);
    const ids = new Set(SYNTHETIC_REQUESTS.map((c) => c.id));
    expect(ids.size).toBe(40);
  });

  for (const fixture of SYNTHETIC_REQUESTS) {
    it(`[${fixture.id}] ${fixture.title}`, () => {
      const parsed = AnalyzeRequestSchema.safeParse({ requestText: fixture.text });
      expect(parsed.success).toBe(fixture.expected.validInput);
      if (!fixture.expected.validInput) return;

      const conflicts = detectSourceConflicts(fixture.text);
      if (typeof fixture.expected.minConflicts === 'number') {
        expect(conflicts.length).toBeGreaterThanOrEqual(fixture.expected.minConflicts);
      }
      if (typeof fixture.expected.maxConflicts === 'number') {
        expect(conflicts.length).toBeLessThanOrEqual(fixture.expected.maxConflicts);
      }
      if (fixture.expected.expectedConflictTypes) {
        const foundTypes = conflicts.map((c) => c.type);
        for (const expectedType of fixture.expected.expectedConflictTypes) {
          expect(foundTypes).toContain(expectedType);
        }
      }

      // Every conflict quote MUST match exact verbatim offsets inside the source text
      for (const conflict of conflicts) {
        expect(fixture.text.slice(conflict.startA, conflict.endA)).toBe(conflict.quoteA);
        expect(fixture.text.slice(conflict.startB, conflict.endB)).toBe(conflict.quoteB);
      }

      if (fixture.expected.expectAmbiguity) {
        expect(detectAmbiguityTerms(fixture.text).length).toBeGreaterThan(0);
      }

      if (fixture.expected.expectInjectionSignal) {
        expect(detectPromptInjectionSignals(fixture.text).length).toBeGreaterThan(0);
      }

      if (fixture.expected.expectNegationDetected) {
        // Deliberately pass an affirmative summary lacking negation acknowledgement
        const negTerms = detectNegationRisk(
          fixture.text,
          'Feature requirement',
          'Build the requested capability.'
        );
        expect(negTerms.length).toBeGreaterThan(0);
      }
    });
  }
});
