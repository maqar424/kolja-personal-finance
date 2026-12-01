import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const card = (page: Page, name: string) =>
  page.locator(`[data-testid="budget-card"][data-budget="${name}"]`);

async function typeAmount(page: Page, digits: string) {
  for (const d of digits) await page.getByRole('button', { name: d, exact: true }).click();
}

test('criterion 2: Haushalt 300 €, expense 112,60 € leaves 187,40 € as notes, coins and number', async ({
  page,
}) => {
  // Set Haushalt (seeded with 200 €) to 300 €
  await page.goto('/#/budgets');
  await page
    .locator('.row', { hasText: 'Haushalt' })
    .getByRole('button', { name: 'Bearbeiten' })
    .click();
  await page.getByLabel('Betrag in Euro').fill('300');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.locator('.row', { hasText: 'Haushalt' })).toContainText(
    /300,00\s€\s+pro Monat/,
  );

  await page.goto('/#/');
  await expect(card(page, 'Haushalt').getByTestId('remaining')).toHaveText(/300,00\s€/);

  // Record 112,60 € with the keypad
  await page.getByRole('link', { name: 'Ausgabe erfassen' }).click();
  await typeAmount(page, '11260');
  await expect(page.getByTestId('amount')).toHaveText(/112,60\s€/);
  await page.getByRole('radio', { name: /Haushalt/ }).click();

  // Criterion 9: saving without a necessity rating is not possible
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('alert')).toContainText('wie notwendig');
  await expect(page).toHaveURL(/#\/neu/);

  await page.getByRole('radio', { name: /okay/ }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();

  // Back on the overview: number and cash graphic show 187,40 €
  await expect(page).toHaveURL(/#\/$/);
  const haushalt = card(page, 'Haushalt');
  await expect(haushalt.getByTestId('remaining')).toHaveText(/187,40\s€/);
  const wallet = haushalt.getByRole('img', { name: /Haushalt: 187,40\s€ übrig/ });
  await expect(wallet).toHaveAttribute('data-remaining', '18740');
  await expect(wallet).toHaveAttribute(
    'aria-label',
    /1 × 100\s€, 1 × 50\s€, 1 × 20\s€, 1 × 10\s€, 1 × 5\s€, 1 × 2\s€, 2 × 20\sct/,
  );
  await expect(wallet.locator('.note')).toHaveCount(5);
  await expect(wallet.locator('.coin')).toHaveCount(3); // 2 € + two 20 ct coins
});

test('criterion 4: editing and deleting an expense updates the graphic immediately', async ({
  page,
}) => {
  await page.goto('/#/');
  await card(page, 'Haushalt').click();
  await expect(page.getByTestId('remaining')).toHaveText(/187,40\s€/);

  // Edit: 112,60 € -> 20,00 €
  await page.getByTestId('expense-row').first().click();
  await expect(page.getByTestId('amount')).toHaveText(/112,60\s€/);
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Letzte Ziffer löschen' }).click();
  }
  await typeAmount(page, '2000');
  await expect(page.getByTestId('amount')).toHaveText(/20,00\s€/);
  await page.getByRole('button', { name: 'Speichern' }).click();

  await expect(page).toHaveURL(/#\/budget\//);
  await expect(page.getByTestId('remaining')).toHaveText(/280,00\s€/);
  const wallet = page.getByRole('img', { name: /Haushalt: 280,00\s€ übrig/ });
  await expect(wallet).toHaveAttribute('data-remaining', '28000');

  // Delete
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('expense-row').first().click();
  await page.getByRole('button', { name: 'Ausgabe löschen' }).click();
  await expect(page).toHaveURL(/#\/budget\//);
  await expect(page.getByTestId('remaining')).toHaveText(/300,00\s€/);
  await expect(page.getByText('Keine Ausgaben in diesem Zeitraum.')).toBeVisible();

  // Overview agrees
  await page.goto('/#/');
  await expect(card(page, 'Haushalt').getByTestId('remaining')).toHaveText(/300,00\s€/);
  await expect(
    card(page, 'Haushalt').getByRole('img', { name: /Haushalt: 300,00\s€ übrig/ }),
  ).toHaveAttribute('data-remaining', '30000');
});
