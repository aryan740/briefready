import { expect, test, type Page } from '@playwright/test';

/**
 * Deterministic Playwright E2E suite.
 * Mocks `/api/health` and `/api/analyze` via `page.route` so browser tests are
 * reproducible and quota-free. Live Gemini API verification runs separately.
 */
const SAMPLE_SOURCE = `Meridian Dental needs a lightweight web portal where patients can request hygiene or consultation appointments online.
- Request form collecting preferred day, time window, and appointment type.
- Staff schedule view with pending requests and approve or reschedule actions.
Do not include online payments or SMS reminders.
Reception schedules strictly in EST, though our practice manager asked whether patients can see slots in their local timezone.`;

function makeDeterministicPayload(sourceText: string) {
  const objQuote =
    'Meridian Dental needs a lightweight web portal where patients can request hygiene or consultation appointments online.';
  const delivQuote =
    '- Request form collecting preferred day, time window, and appointment type.\n- Staff schedule view with pending requests and approve or reschedule actions.';
  const exclQuote = 'Do not include online payments or SMS reminders.';
  const tzA = 'Reception schedules strictly in EST';
  const tzB = 'though our practice manager asked whether patients can see slots in their local timezone.';

  const idxOf = (q: string) => {
    const start = sourceText.indexOf(q);
    return start === -1 ? { start: 0, end: 1 } : { start, end: start + q.length };
  };

  const o = idxOf(objQuote);
  const d = idxOf(delivQuote);
  const e = idxOf(exclQuote);
  const a = idxOf(tzA);
  const b = idxOf(tzB);

  return {
    analysisId: 'e2e-fixture-001',
    engine: 'mock',
    model: 'e2e-deterministic-fixture',
    analyzedAt: '2026-12-31T06:45:00.000Z',
    sourceText,
    projectSummary: 'Unverified model context: dental portal with hypothetical mobile app.',
    requirements: [
      {
        id: 'req-1',
        category: 'objective',
        status: 'confirmed',
        originalStatus: 'confirmed',
        title: 'Appointment portal',
        statement: 'Lightweight web portal for online appointment requests.',
        sourceQuote: objQuote,
        quoteStart: o.start,
        quoteEnd: o.end,
        rationale: 'Direct.',
        flags: [],
        conflictIds: [],
      },
      {
        id: 'req-2',
        category: 'deliverables_features',
        status: 'confirmed',
        originalStatus: 'confirmed',
        title: 'Core portal features',
        statement: 'Request form and staff schedule view.',
        sourceQuote: delivQuote,
        quoteStart: d.start,
        quoteEnd: d.end,
        rationale: 'Listed.',
        flags: [],
        conflictIds: [],
      },
      {
        id: 'req-3',
        category: 'constraints_exclusions',
        status: 'confirmed',
        originalStatus: 'confirmed',
        title: 'No online payments or SMS reminders',
        statement: 'Explicitly excludes online payments and SMS reminders.',
        sourceQuote: exclQuote,
        quoteStart: e.start,
        quoteEnd: e.end,
        rationale: 'Exclusion.',
        flags: [],
        conflictIds: [],
      },
      {
        id: 'req-4',
        category: 'budget',
        status: 'missing',
        originalStatus: 'missing',
        title: 'Approved budget',
        statement: 'No budget provided — To be confirmed',
        sourceQuote: null,
        quoteStart: null,
        quoteEnd: null,
        rationale: 'Absent.',
        flags: [],
        conflictIds: [],
      },
      {
        id: 'req-5',
        category: 'deadline',
        status: 'missing',
        originalStatus: 'missing',
        title: 'Target launch date',
        statement: 'No deadline provided — To be confirmed',
        sourceQuote: null,
        quoteStart: null,
        quoteEnd: null,
        rationale: 'Absent.',
        flags: [],
        conflictIds: [],
      },
    ],
    conflicts: [
      {
        id: 'conflict-1',
        type: 'timezone',
        severity: 'medium',
        summary: 'Timezone contradiction: EST-only scheduling vs local timezone display.',
        quoteA: tzA,
        startA: a.start,
        endA: a.end,
        quoteB: tzB,
        startB: b.start,
        endB: b.end,
      },
    ],
    rejectedRequirements: [
      {
        category: 'developer_responsibilities',
        claimedStatus: 'confirmed',
        title: 'Unsupported 24/7 support',
        attemptedQuote: '24/7 pager coverage included',
        reason: 'quote_not_found_verbatim',
        detail: 'Rejected confirmed item because the quotation does not match verbatim.',
      },
    ],
    verificationReport: {
      verificationScope: 'phase3_evidence_gate',
      totalCandidates: 6,
      acceptedCount: 5,
      confirmedCount: 3,
      unclearCount: 0,
      missingCount: 2,
      downgradedCount: 0,
      rejectedCount: 1,
      missingEvidenceStripped: 0,
      negationRiskCount: 0,
      ambiguityCount: 0,
      conflictCount: 1,
      promptInjectionSignals: [],
      semanticAccuracyDisclaimer:
        'Exact quote matching verifies verbatim textual grounding and character offsets inside the original request — it does not guarantee semantic accuracy.',
    },
  };
}

async function mockHealthyApi(page: Page, failFirstAnalyze = false) {
  let analyzeCalls = 0;
  await page.route('**/api/health', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'ok',
        service: 'briefready-api',
        team: 'Team ScopeSignal',
        phase: 3,
        aiConfigured: true,
        model: 'e2e-deterministic-fixture',
        timestamp: '2026-12-31T06:45:00.000Z',
      }),
    });
  });

  await page.route('**/api/analyze', async (route) => {
    analyzeCalls += 1;
    if (failFirstAnalyze && analyzeCalls === 1) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Simulated transient upstream outage.',
          code: 'upstream_error',
        }),
      });
      return;
    }
    const postData = route.request().postDataJSON() as { requestText: string };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(makeDeterministicPayload(postData.requestText)),
    });
  });
}

test.describe('BriefReady E2E workflow (deterministic API fixtures)', () => {
  test('error recovery & retry flow works cleanly, then full brief/checklist/clarification/readiness/export workflow', async ({
    page,
  }) => {
    await mockHealthyApi(page, true);
    await page.goto('/');

    // Custom request submission -> simulated 503 -> Retry succeeds
    const input = page.locator('#project-request-input');
    await input.fill(SAMPLE_SOURCE);
    await page.getByRole('button', { name: /Analyse request/i }).click();

    await expect(page.getByRole('alert')).toContainText(/Simulated transient upstream outage/i);
    await page.getByRole('button', { name: /Retry analysis/i }).click();

    // Workbench rendered with Readiness strip & verified summary (never unverified AI prose)
    await expect(
      page.getByRole('heading', { name: /Evidence-backed project brief/i })
    ).toBeVisible();
    await expect(page.getByTestId('verified-summary')).toContainText(
      /Confirmed scope: Appointment portal; Core portal features/i
    );
    await expect(page.getByTestId('verified-summary')).not.toContainText(
      /hypothetical mobile app/i
    );
    await expect(page.getByText(/1 detected · 1 unresolved/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /How assessed/i })).toBeVisible();

    // Critical sections (Budget, Timeline, Objective, Deliverables) MUST NOT expose Mark N/A
    const objSection = page.locator('section[aria-labelledby="brief-section-objective"]');
    await expect(objSection.getByRole('button', { name: /Mark N\/A/i })).toHaveCount(0);
    const exclSection = page.locator('section[aria-labelledby="brief-section-exclusions"]');
    await expect(exclSection.getByRole('button', { name: /Mark N\/A/i })).toBeVisible();

    // Source highlighting click on Brief quote
    await page.getByRole('button', { name: /Original quote \[0–/i }).first().click();
    await expect(page.getByText(/Spotlight:/i)).toBeVisible();

    // Editable Brief + Revert
    await page.getByRole('button', { name: /Edit Project objective/i }).click();
    const editArea = page.getByLabel('Project objective text');
    await editArea.fill('Edited objective summary');
    await expect(page.getByText('Edited manually')).toBeVisible();
    await page.getByRole('button', { name: /Revert Project objective/i }).click();
    await expect(page.getByText('Edited manually')).toHaveCount(0);

    // Checklist: exclusions isolated + add manual item + check off
    await page.getByRole('tab', { name: /Checklist/i }).click();
    await expect(page.getByText(/EXPLICITLY EXCLUDED \(1\)/i)).toBeVisible();
    await page.locator('#add-deliverable-input').fill('Staff onboarding walkthrough');
    await page.getByRole('button', { name: /^Add$/i }).click();
    await expect(page.getByText('Manual — not from client request')).toBeVisible();
    await page.getByLabel(/Mark "Staff onboarding walkthrough" complete/i).check();

    // Clarification workflow: ambiguous reply blocked, clear replies resolve conflicts/gaps & update Readiness!
    await page.getByRole('tab', { name: /Questions/i }).click();
    const firstReply = page.locator('textarea[id^="q-answer-"]').first();
    await firstReply.fill('Maybe around May depending on our founder');
    await expect(page.getByText(/still sounds tentative/i)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Approve & apply to brief/i }).first()
    ).toBeDisabled();

    // Approve timezone conflict question + Budget + Deadline
    const replies = [
      'EST only for all appointment slots.',
      'Approved budget is $9,000 fixed price.',
      'Target launch is April 30.',
    ];
    for (const reply of replies) {
      const box = page.locator('textarea[id^="q-answer-"]:enabled').first();
      await box.fill(reply);
      const approveBtn = page
        .getByRole('button', { name: /Approve & apply to brief/i })
        .and(page.locator(':enabled'))
        .first();
      await approveBtn.click();
    }

    // Open How assessed -> verify post-intake clarification & Reopen & revert
    await page.getByRole('button', { name: /How assessed/i }).click();
    const readinessRegion = page.getByRole('region', { name: 'Scope readiness assessment' });
    await expect(readinessRegion.getByText(/Post-intake clarifications applied:/i)).toBeVisible();
    await expect(readinessRegion.getByText(/not AI accuracy/i)).toBeVisible();

    await page.getByRole('button', { name: /Reopen & revert/i }).first().click();
    await expect(page.getByText(/1 detected · 1 unresolved/i)).toBeVisible();

    // Conflicts tab + Highlight both quotes
    await page.getByRole('tab', { name: /Conflicts/i }).click();
    await page.getByRole('button', { name: /Highlight both quotes/i }).click();
    await expect(page.getByText(/timezone conflict/i).first()).toBeVisible();

    // Verification report tab shows rejected candidate & clearly labelled unverified AI context
    await page.getByRole('tab', { name: /Report/i }).click();
    await expect(page.getByText('Unsupported 24/7 support')).toBeVisible();
    await expect(
      page.getByText(/Unverified AI-generated context \(not quote-verified\)/i)
    ).toBeVisible();
    await expect(page.locator('#verification-ledger-heading')).toBeVisible();
    await expect(
      page.locator('section[aria-label="Brief workspace"]').getByText(/does not guarantee semantic accuracy/i)
    ).toBeVisible();

    // Export menu keyboard Escape + Markdown download
    await page.getByRole('button', { name: /^Export$/i }).click();
    await expect(page.getByRole('menuitem', { name: /Download Markdown/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: /Download Markdown/i })).toHaveCount(0);

    await page.getByRole('button', { name: /^Export$/i }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Download Markdown/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('briefready-brief.md');

    // No horizontal overflow on either desktop or mobile viewport!
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('sample request load, keyboard skip link, and zero horizontal overflow on intake', async ({
    page,
  }) => {
    await mockHealthyApi(page, false);
    await page.goto('/');

    // Skip link becomes visible on Tab
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: /Skip to request intake/i })).toBeFocused();

    // Click first sample request -> focuses composer
    await page.getByRole('button', { name: /Specialty coffee storefront/i }).click();
    await expect(page.locator('#project-request-input')).toBeFocused();
    await expect(page.locator('#project-request-input')).toHaveValue(/Harbor Roasters/);

    // Verify zero horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
