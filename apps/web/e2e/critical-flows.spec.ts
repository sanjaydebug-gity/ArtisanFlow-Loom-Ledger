import { test, expect } from '@playwright/test';

test.describe('ArtisanFlow Critical E2E Flows', () => {
  test('1. Login by OTP -> Artisan Field Check-in -> Quick Work Log', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('tab', { name: /mobile otp/i }).click();
    await page.getByRole('button', { name: /send otp/i }).click();
    await page.getByLabel('Digit 1').fill('1');
    await page.getByLabel('Digit 2').fill('2');
    await page.getByLabel('Digit 3').fill('3');
    await page.getByLabel('Digit 4').fill('4');
    await page.getByLabel('Digit 5').fill('5');
    await page.getByLabel('Digit 6').fill('6');
    await page.getByRole('button', { name: /verify & sign in/i }).click();

    await expect(page).toHaveURL(/\/field/);
    await page.getByRole('link', { name: /check in/i }).first().click();
    await page.getByRole('button', { name: /confirm check in/i }).click();
    await expect(page.getByText(/checked in at/i)).toBeVisible();

    await page.getByRole('link', { name: /log work/i }).first().click();
    await page.getByRole('button', { name: /save work log/i }).click();
    await expect(page.getByRole('status')).toContainText(/Logged/i);
  });

  test('2. Order creation to GST invoice -> Payment run approval -> QC Inspection to Certificate', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /cluster head/i }).click();
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // Order Creation -> Invoice
    await page.goto('/app/sales/orders/new');
    await page.getByRole('button', { name: /confirm order & generate invoice/i }).click();
    await expect(page).toHaveURL(/\/app\/sales\/orders\/ORD-/);

    // Payment Run Approval
    await page.goto('/app/payroll/runs');
    await page.getByRole('button', { name: /approve & pay/i }).first().click();
    await page.getByLabel(/type "PAY" to confirm/i).fill('PAY');
    await page.getByRole('button', { name: /approve & execute payout/i }).click();
    await expect(page.getByText(/disbursed/i).first()).toBeVisible();

    // Inspection -> Certificate
    await page.goto('/app/quality/inspections');
    await page.getByRole('button', { name: /start inspection/i }).click();
    await page.getByRole('button', { name: /complete & issue grade/i }).click();
    await expect(page.getByText(/AF-CERT-/).first()).toBeVisible();
  });
});
