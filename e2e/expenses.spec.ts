import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const card = (page: Page, name: string) =>
  page.locator(`[data-testid="category-card"][data-category="${name}"]`);

async function typeAmount(page: Page, digits: string) {
  for (const d of digits) await page.getByRole('button', { name: d, exact: true }).click();
}

test('criterion 2: Haushalt 300 €, expense 112,60 € via the card "+" leaves 187,40 €', async ({
  page,
}) => {
  // Set Haushalt (seeded with 200 €) to 300 €
  await page.goto('/#/kategorien');
  await page
    .locator('.row', { hasText: 'Haushalt' })
    .getByRole('button', { name: 'Bearbeiten' })
    .click();
  await page.getByLabel('Budget in Euro pro Monat').fill('300');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.locator('.row', { hasText: 'Haushalt' })).toContainText(
    /300,00\s€\s+pro Monat/,
  );

  await page.goto('/#/');
  await expect(card(page, 'Haushalt').getByTestId('remaining')).toHaveText(/300,00\s€/);

  // No global "+" any more: each card has its own
  await card(page, 'Haushalt').getByRole('link', { name: 'Ausgabe in Haushalt erfassen' }).click();
  await expect(page.getByTestId('chosen-category')).toContainText('Haushalt');
  await typeAmount(page, '11260');
  await expect(page.getByTestId('amount')).toHaveText(/112,60\s€/);
  await page.getByRole('button', { name: 'Lebensmittel' }).click();
  await expect(page.getByRole('button', { name: 'Lebensmittel' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Criterion 9: saving without a necessity rating is not possible
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('alert')).toContainText('wie notwendig');
  await expect(page).toHaveURL(/#\/neu/);

  await page.getByRole('radio', { name: /^Angemessen/ }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();

  // Back on the overview: number and fill bar show 187,40 €
  await expect(page).toHaveURL(/#\/$/);
  const haushalt = card(page, 'Haushalt');
  await expect(haushalt.getByTestId('remaining')).toHaveText(/187,40\s€/);
  await expect(haushalt.getByRole('meter')).toHaveAttribute(
    'aria-label',
    /187,40\s€ von 300,00\s€/,
  );
});

test('criterion 4: editing and deleting an expense updates the numbers immediately', async ({
  page,
}) => {
  await page.goto('/#/');
  await card(page, 'Haushalt')
    .getByRole('link', { name: /^Haushalt/ })
    .click();
  await expect(page.getByTestId('remaining')).toHaveText(/187,40\s€/);
  await expect(page.getByTestId('subcategory-totals')).toContainText(/Lebensmittel.*112,60\s€/);
  await expect(page.getByTestId('expense-row').first()).toContainText('Lebensmittel');

  // Edit: 112,60 € -> 20,00 €
  await page.getByTestId('expense-row').first().click();
  await expect(page.getByTestId('amount')).toHaveText(/112,60\s€/);
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Letzte Ziffer löschen' }).click();
  }
  await typeAmount(page, '2000');
  await expect(page.getByTestId('amount')).toHaveText(/20,00\s€/);
  await page.getByRole('button', { name: 'Speichern' }).click();

  await expect(page).toHaveURL(/#\/kategorie\//);
  await expect(page.getByTestId('remaining')).toHaveText(/280,00\s€/);

  // Delete
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('expense-row').first().click();
  await page.getByRole('button', { name: 'Ausgabe löschen' }).click();
  await expect(page).toHaveURL(/#\/kategorie\//);
  await expect(page.getByTestId('remaining')).toHaveText(/300,00\s€/);
  await expect(page.getByText('Keine Ausgaben in diesem Zeitraum.')).toBeVisible();

  // Overview agrees
  await page.goto('/#/');
  await expect(card(page, 'Haushalt').getByTestId('remaining')).toHaveText(/300,00\s€/);
});

test('a category without budget tracks spending; subcategories can be added while recording', async ({
  page,
}) => {
  await page.goto('/#/');
  const anschaffungen = card(page, 'Anschaffungen');
  await expect(anschaffungen.getByTestId('spent')).toHaveText(/0,00\s€/);
  await expect(anschaffungen.getByRole('meter')).toHaveCount(0);

  await anschaffungen.getByRole('link', { name: 'Ausgabe in Anschaffungen erfassen' }).click();
  await typeAmount(page, '4999');
  await page.getByRole('button', { name: '+ neu' }).click();
  await page.getByLabel('Name der neuen Unterkategorie').fill('Bücher');
  await page.getByLabel('Name der neuen Unterkategorie').press('Enter');
  await expect(page.getByRole('button', { name: 'Bücher' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('radio', { name: /^Notwendig/ }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();

  await expect(page).toHaveURL(/#\/$/);
  await expect(anschaffungen.getByTestId('spent')).toHaveText(/49,99\s€/);

  // The quick-added subcategory shows up in category management
  await page.goto('/#/kategorien');
  await expect(page.locator('.row', { hasText: 'Anschaffungen' })).toContainText(
    'Klamotten · Technik · Bücher',
  );
});

test('the category can be changed in the expense form', async ({ page }) => {
  await page.goto('/#/');
  await card(page, 'Haushalt').getByRole('link', { name: 'Ausgabe in Haushalt erfassen' }).click();
  await page.getByRole('button', { name: 'Lebensmittel' }).click();
  await page.getByRole('button', { name: 'Kategorie ändern' }).click();
  await page.getByRole('radio', { name: /Urlaub/ }).click();
  await expect(page.getByTestId('chosen-category')).toContainText('Urlaub');
  // Urlaub has no subcategories, the selection from Haushalt is gone
  await expect(page.getByRole('button', { name: 'Lebensmittel' })).toHaveCount(0);

  await typeAmount(page, '15000');
  await page.getByRole('radio', { name: /^Angemessen/ }).click();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(card(page, 'Urlaub').getByTestId('remaining')).toHaveText(/450,00\s€/);
});
