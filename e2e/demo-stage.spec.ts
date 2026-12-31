import { test, expect, type Page } from '@playwright/test';

const DEMO_PIN = process.env.DEMO_ACCESS_PIN || process.env.E2E_DEMO_PIN || '';

async function unlockDemoIfNeeded(page: Page, targetPath: string) {
  await page.goto(targetPath, { waitUntil: 'domcontentloaded' });
  if (!page.url().includes('/login')) return;

  const pinInput = page.locator('input#pin');
  const submit = page.getByRole('button', { name: /Enter Executive Demo/i });
  await pinInput.waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const input = document.querySelector('input#pin') as HTMLInputElement | null;
    return Boolean(input && Object.keys(input).some((key) => key.startsWith('__react')));
  });
  await pinInput.fill('');
  await pinInput.type(DEMO_PIN, { delay: 20 });
  await expect(pinInput).toHaveValue(DEMO_PIN);
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth') && res.request().method() === 'POST', {
      timeout: 20_000,
    }),
    submit.click(),
  ]);
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 });
}

test.describe('One Manulife Executive Stage — 4 Dry-Run Beats & Responsive Verification', () => {
  test('0. Health endpoint is green (config-only) and privacy wall holds on /api/health-claims', async ({
    request,
  }) => {
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    // Public liveness is config-only (no unauthenticated service-role DB probes).
    expect(health.checks.supabaseConfigured).toBe(true);
    expect(health.checks.diagnostics).toBe('auth_required');
    expect(health.checks.clientCount).toBeNull();

    // Health claims must not leak private medical info without a client-role session
    const claimsRes = await request.get(
      '/api/health-claims?clientId=11111111-1111-4111-8111-000000000000'
    );
    expect([200, 401, 503]).toContain(claimsRes.status());
    const claimsText = (await claimsRes.text()).toLowerCase();
    expect(claimsText).not.toContain('gleneagles');
    expect(claimsText).not.toContain('mri');
    expect(claimsText).not.toContain('diagnosis_or_treatment_private');
  });

  test('1. Responsive viewport check: /client (390x844 mobile) and /advisor (1024x768 tablet) have zero horizontal overflow', async ({
    browser,
  }) => {
    // Mobile 390x844
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await unlockDemoIfNeeded(mobilePage, '/client');
    await expect(mobilePage.getByLabel('Client Mobile Navigation')).toBeVisible();
    const mobileOverflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(4);
    await mobileCtx.close();

    // Tablet 1024x768
    const tabletCtx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
    const tabletPage = await tabletCtx.newPage();
    await unlockDemoIfNeeded(tabletPage, '/advisor');
    await expect(tabletPage.getByText(/CASE-2026-HK-0045|Book Overview|Priority Client Queue/i).first()).toBeVisible({
      timeout: 15_000,
    });
    const tabletOverflow = await tabletPage.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(tabletOverflow).toBeLessThanOrEqual(4);
    await tabletCtx.close();
  });

  test('2. Full 4-Beat Split-Screen Dry-Run on /demo-stage (Kelvin Wong CASE-2026-HK-0045)', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await unlockDemoIfNeeded(page, '/demo-stage');
    await page.waitForLoadState('networkidle');

    // Reset Demo to deterministic starting state (Plan v1, Expired Risk Profile, all 5 consents shared)
    const resetBtn = page.getByRole('button', { name: /^Reset Demo$/i });
    await expect(resetBtn).toBeVisible();
    await expect(resetBtn).toBeEnabled();
    await resetBtn.scrollIntoViewIfNeeded();
    const resetResponse = page.waitForResponse(
      (res) => res.url().includes('/api/clients/reset') && res.request().method() === 'POST',
      { timeout: 90_000 },
    );
    await resetBtn.click({ force: true });
    const resetRes = await resetResponse;
    expect(resetRes.ok()).toBeTruthy();
    await expect(page.getByText(/Demo database reset cleanly|Reset failed/i)).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText(/Demo database reset cleanly/i)).toBeVisible();

    const full12Btn = page.getByRole('button', { name: /^12-Scene$/i });
    if (await full12Btn.isVisible()) {
      await full12Btn.click();
    }

    const advisorFrame = page.frameLocator('iframe[title="One Manulife Advisor Workspace"]');
    const clientFrame = page.frameLocator('iframe[title="One Manulife Client Mobile App"]');

    // Confirm both iframes loaded Kelvin Wong's shared case
    await expect(advisorFrame.getByText(/CASE-2026-HK-0045/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(clientFrame.getByText(/CASE-2026-HK-0045/i).first()).toBeVisible({ timeout: 20_000 });

    // -------------------------------------------------------------------------
    // BEAT 1 (Scene 2 -> Scene 4): Confirm 3 facts & renew expired risk profile
    // -------------------------------------------------------------------------
    await page.getByRole('button', { name: /#2/i }).click();
    const confirmFactsBtn = clientFrame.getByRole('button', { name: /Confirm All 3 Pre-Filled Facts/i });
    await expect(confirmFactsBtn).toBeVisible();
    await confirmFactsBtn.click();
    await expect(clientFrame.getByRole('button', { name: /3 Facts Confirmed/i })).toBeVisible();

    // Renew risk profile on Client phone -> unlocks Advisor Portfolio Builder
    await clientFrame.getByRole('button', { name: /Renew Risk Profile/i }).first().click();
    await clientFrame.getByRole('button', { name: /Confirm & Unlock Models/i }).click();
    await expect(
      clientFrame.getByText(/Suitability Current|Risk profile renewed/i).first(),
    ).toBeVisible();

    // -------------------------------------------------------------------------
    // BEAT 2 (Scene 6 -> Scene 9): Publish Plan v2 -> E-Sign -> Supervisor -> Callback Confirmed
    // -------------------------------------------------------------------------
    await page.getByRole('button', { name: /#6/i }).click();
    const publishBtn = advisorFrame.getByRole('button', {
      name: /Publish Plan v2 to Client App|Send Proposal to Client/i,
    });
    await expect(publishBtn).toBeEnabled({ timeout: 15_000 });
    await publishBtn.click();
    await expect(advisorFrame.getByText(/Published Plan v2|Proposal sent to/i)).toBeVisible();

    // Scene 8: Client E-Signs the published Rev. 2 proposal, not an unsent draft
    await page.getByRole('button', { name: /#8/i }).click();
    const sentProposal = clientFrame.locator('[data-rail-status="Sent"]');
    await expect(sentProposal.getByText(/Updated Proposal \(Rev\. 2\)/i)).toBeVisible({ timeout: 15_000 });
    const esignBtn = sentProposal.getByRole('button', {
      name: /E-Sign & Approve This Version|E-Sign & Approve Proposal/i,
    });
    await expect(esignBtn).toBeVisible({ timeout: 15_000 });
    await esignBtn.scrollIntoViewIfNeeded();
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/rails/submit') && res.request().method() === 'POST',
        { timeout: 20_000 },
      ),
      esignBtn.click(),
    ]);
    await expect(esignBtn).toBeHidden({ timeout: 15_000 });
    await expect(clientFrame.locator('[data-rail-status="Client Approved"]').getByText(/Updated Proposal \(Rev\. 2\)/i)).toBeVisible({
      timeout: 15_000,
    });
    await expect(advisorFrame.getByText(/Signed by Client/i).first()).toBeVisible({ timeout: 15_000 });

    // Advisor runs Supervisor Suitability Sign-Off & submits to Manulife ILP
    const supBtn = advisorFrame
      .getByRole('button', { name: /Supervisor Sign-Off \(A15\)|Supervisor Suitability Sign-Off/i })
      .first();
    await expect(supBtn).toBeVisible({ timeout: 20_000 });
    await supBtn.scrollIntoViewIfNeeded();
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/rails/submit') && res.request().method() === 'POST',
        { timeout: 20_000 },
      ),
      supBtn.click(),
    ]);
    await expect(supBtn).toBeHidden({ timeout: 15_000 });

    const submitRailBtn = advisorFrame
      .getByRole('button', { name: /Submit to LifeCo ILAS|Submit to Manulife ILP/i })
      .first();
    await expect(submitRailBtn).toBeVisible({ timeout: 15_000 });
    await submitRailBtn.scrollIntoViewIfNeeded();
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/rails/submit') && res.request().method() === 'POST',
        { timeout: 20_000 },
      ),
      submitRailBtn.click(),
    ]);

    // Scene 9: Record Processing Confirmation on both screens
    const confirmCbBtn = advisorFrame
      .getByRole('button', {
        name: /Simulate Provider Callback: Confirmed|Record Processing Confirmation/i,
      })
      .first();
    await expect(confirmCbBtn).toBeVisible({ timeout: 20_000 });
    await confirmCbBtn.scrollIntoViewIfNeeded();
    await confirmCbBtn.click();
    await expect(
      advisorFrame.getByText(/Provider callback received|Confirmation received from/i),
    ).toBeVisible();

    // -------------------------------------------------------------------------
    // BEAT 3 (Scene 10 -> Scene 11): Ask Manulife Refusal + MPF Consent Withdrawal Proof
    // -------------------------------------------------------------------------
    await page.getByRole('button', { name: /#10/i }).click();
    await clientFrame.getByRole('button', { name: /Should I switch funds|我應唔應該轉基金/i }).click();
    const handoffBtn = clientFrame.getByRole('button', {
      name: /Talk to My Advisor|Book a Call with Alex Cheung|聯絡我嘅理財顧問|預約同 Alex Cheung|預約與 Alex Cheung/i,
    });
    await expect(handoffBtn).toBeVisible({ timeout: 15_000 });
    await handoffBtn.click();
    await expect(clientFrame.getByText(/Sent to Advisor Queue|Chat Summary Attached|Callback Request/i)).toBeVisible();

    // Scene 11: Withdraw MPF sharing in Consent Centre -> locks Advisor Retirement card
    await page.getByRole('button', { name: /#11/i }).click();
    const mpfRow = clientFrame.locator('[data-pillar="mpf"]');
    await expect(mpfRow).toBeVisible({ timeout: 15_000 });
    await mpfRow.getByRole('button', { name: 'Withdraw Sharing' }).click();
    await expect(clientFrame.getByText(/Retirement \(MPF & TVC\) sharing withdrawn/i)).toBeVisible();
    await expect(mpfRow.getByText(/Not Shared/i)).toBeVisible();

    // Scene 11 routes Advisor to Reference Drawer — prove the live consent lock via MPF fee refusal
    const mpfProofBtn = advisorFrame.getByRole('button', {
      name: /Review MPF fund fees|Check MPF fund fees \(Consent Proof\)/i,
    });
    await expect(mpfProofBtn).toBeVisible({ timeout: 15_000 });
    await mpfProofBtn.click();
    await expect(
      advisorFrame.getByText(/Privacy Boundary|GUARDRAIL REFUSAL|not shared|excluded from both/i).first(),
    ).toBeVisible({ timeout: 20_000 });

    // -------------------------------------------------------------------------
    // BEAT 4 (Scene 12): Open Executive Impact Modal & verify live telemetry
    // -------------------------------------------------------------------------
    await page.getByRole('button', { name: /Pilot & Governance|Scene 12: Impact/i }).click();
    await expect(
      page.getByRole('heading', { name: /The One Manulife Difference/i }),
    ).toBeVisible();
    await expect(page.getByText(/Before vs\. After/i)).toBeVisible();
    await expect(page.getByText(/Demo Scope vs\. Hong Kong Production Discovery Gates/i)).toBeVisible();
  });
});
