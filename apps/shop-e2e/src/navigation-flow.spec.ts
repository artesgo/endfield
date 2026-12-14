import { expect, test } from '@playwright/test';

test.describe('Navigation and User Flow', () => {
  test('should complete a full user journey through the app', async ({ page }) => {
    // Start at home page
    await page.goto('/');

    // Should redirect to products
    await page.waitForURL('**/ui/essence');

    // Verify we're on products page
    const heading = page.locator('h1:has-text("Essence Farm Solver")');
    await expect(heading).toBeVisible();
  });

  test('switches between essence, ui kit, factory and foundry from the global navigation', async ({ page }) => {
    await page.goto('/');

    const nav = page.getByRole('navigation', { name: 'Primary' });

    await nav.getByRole('link', { name: 'Factory' }).click();
    await page.waitForURL('**/ui/factory');
    await expect(page.locator('h1')).toHaveText('Factory Operations');
    await expect(nav.getByRole('link', { name: 'Factory' })).toHaveClass(/active/);

    await nav.getByRole('link', { name: 'Foundry' }).click();
    await page.waitForURL('**/ui/foundry');
    await expect(page.locator('h1')).toHaveText('Foundry');
    await expect(nav.getByRole('link', { name: 'Foundry' })).toHaveClass(/active/);

    await nav.getByRole('link', { name: 'UI Kit' }).click();
    await page.waitForURL('**/ui/kit');
    await expect(page.locator('h1')).toHaveText('Originium UI Kit');

    await nav.getByRole('link', { name: 'Essence' }).click();
    await page.waitForURL('**/ui/essence');
    await expect(page.locator('h1')).toHaveText('Essence Farm Solver');
  });
});
