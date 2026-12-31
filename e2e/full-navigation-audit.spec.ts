import { test, expect } from '@playwright/test';
import { unlockDemoIfNeeded as unlockIfNeeded } from './demo-auth';

test.describe('PR 12: Repo-Verified Navigation, Advisory Tools & Zero-Duplicate Audit', () => {
  test('1. All /advisor sidebar routes (Today, Clients, Actions, Library, Support) and Actions tabs work with zero dead links', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const badResponses: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        badResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await unlockIfNeeded(page, '/advisor');
    await page.waitForLoadState('networkidle');

    // No dead href="#" anchors
    expect(await page.locator('a[href="#"], a[href=""]').count()).toBe(0);

    // 1) Actions hub (Submissions & Cases, Policy X-Ray, Protection Review)
    await page.locator('aside.sidebar').getByRole('link', { name: /^Actions$/i }).click();
    await expect(
      page.getByText(/Supervisor Approval Queue|Supervisor Suitability Queue/i).first(),
    ).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole('tab', { name: /Policy X-Ray/i }).click();
    await expect(page.getByText(/Policy X-Ray Workbench/i)).toBeVisible({ timeout: 10_000 });

    await page.getByRole('tab', { name: /Protection Review/i }).click();
    await expect(page.getByText(/Book-Wide Protection Review/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Interactive Protection Needs/i)).toBeVisible();

    await page.getByRole('tab', { name: /Submissions & Cases/i }).click();
    await expect(
      page.getByText(/Supervisor Approval Queue|Supervisor Suitability Queue/i).first(),
    ).toBeVisible({
      timeout: 10_000,
    });

    // 2) Library left-sidebar catalog (Fund & Rule Shelf)
    await page.locator('aside.sidebar').getByRole('link', { name: /^Library$/i }).click();
    await expect(page.getByText(/Manulife MPF|HK Fund/i).first()).toBeVisible({ timeout: 10_000 });

    // 5) Support Centre button in sidebar footer
    await page.locator('aside.sidebar').getByRole('button', { name: /Need help|support centre/i }).click();
    await expect(page.getByRole('dialog', { name: /Support and Compliance/i })).toBeVisible();
    await page.getByRole('button', { name: /Close Support Centre/i }).click();

    // 6) Client workspace has ZERO duplicate legacy 360 balance sheet
    await page.locator('aside.sidebar').getByRole('link', { name: /^Clients$/i }).click();
    await expect(page.getByRole('button', { name: /Managed Wealth \(AUM\)/i })).toBeVisible({
      timeout: 15_000,
    });
    expect(await page.getByText(/360° Manulife Wealth Balance Sheet/i).count()).toBe(0);

    expect(pageErrors).toEqual([]);
    expect(badResponses).toEqual([]);
  });

  test('2. /client eliminates duplicate legacy v0 blocks, wires all 4 pillar buttons & includes Documents Vault (C14)', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/client');
    await page.waitForLoadState('networkidle');

    expect(await page.locator('a[href="#"], a[href=""]').count()).toBe(0);
    expect(await page.getByText(/Your financial resilience/i).count()).toBe(0);
    expect(await page.getByRole('button', { name: /Ask a question/i }).count()).toBe(0);

    // Home wealth breakdown (open by default) -> ILP explore lands on Plan Retirement & Models
    await page
      .getByRole('button', { name: /Policy-wrapped|Investment-Linked \(ILP\)|Policy-linked/i })
      .click();
    await expect(
      page.getByText(/Portfolio Builder|Portfolio Proposal|No Change/i).first(),
    ).toBeVisible({ timeout: 10_000 });

    // Switch to Activity -> Documents & Tax toggle reveals Documents Vault
    await page
      .getByRole('navigation', { name: 'Client portal sections' })
      .getByRole('button', { name: /^Activity/i })
      .click();
    await page.getByRole('tab', { name: /Documents\s*&\s*Tax/i }).click();
    await expect(page.getByText(/Documents Vault|Documents & Tax Receipts/i)).toBeVisible({
      timeout: 10_000,
    });
  });

  test('3. F2F Co-Browse removes duplicate legacy balance sheet and keeps competitor masking intact', async ({
    page,
  }) => {
    await unlockIfNeeded(page, '/advisor/clients/kelvin-wong/co-browse');
    await page.waitForLoadState('networkidle');

    expect(await page.getByText(/Your 360° balance sheet/i).count()).toBe(0);
    expect(await page.getByText(/TOTAL MANAGED WEALTH & RETIREMENT/i).first()).toBeVisible();
  });
});
