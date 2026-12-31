import { test as setup } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { AUTH_STATE, unlockDemoIfNeeded } from './demo-auth';

setup('authenticate demo session', async ({ page }) => {
  fs.mkdirSync(path.dirname(AUTH_STATE), { recursive: true });
  await unlockDemoIfNeeded(page, '/advisor');
  await page.context().storageState({ path: AUTH_STATE });
});
