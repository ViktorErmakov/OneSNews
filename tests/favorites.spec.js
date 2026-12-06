const { test, expect } = require('@playwright/test');
const { openIndex, card, waitForDay } = require('./helpers');

test.describe('Избранное', () => {
	test('сохраняет карточки разных дней и показывает их на одной странице', async ({ page }) => {
		await openIndex(page);
		const march = card(page, '2026-03-15-001');
		await march.getByRole('button', { name: 'В избранное' }).click();
		await expect(march.getByRole('button', { name: 'В избранном' })).toHaveAttribute('aria-pressed', 'true');

		const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ones-favorites') || '{}'));
		expect(stored['https://example.com/infostart-invoice']).toMatchObject({
			id: '2026-03-15-001',
			date: '2026-03-15',
			title: 'Срок поставки в счёте покупателю',
		});

		await page.getByRole('button', { name: 'Предыдущий месяц' }).click();
		await page.locator('.calendar-day[data-date="2026-02-10"]').click();
		await waitForDay(page);
		await expect(page).toHaveURL(/date=2026-02-10/);
		await expect(page.locator('#favorites-filter')).toHaveAttribute('aria-pressed', 'false');

		const feb = card(page, '2026-02-10-001');
		await feb.getByRole('button', { name: 'В избранное' }).click();

		await page.locator('#favorites-filter').click();
		await expect(page.locator('#favorites-filter')).toHaveAttribute('aria-pressed', 'true');
		await expect(card(page, '2026-03-15-001')).toBeVisible();
		await expect(card(page, '2026-02-10-001')).toBeVisible();
		await expect(page.locator('.fav-day-title')).toHaveText(['15 марта 2026', '10 февраля 2026']);
		await expect(page.locator('#another-day')).toBeHidden();

		await page.locator('#feed-search').fill('покупателю');
		await expect(card(page, '2026-03-15-001')).toBeVisible();
		await expect(card(page, '2026-02-10-001')).toHaveCount(0);
		await page.locator('#feed-search').fill('');
		await expect(card(page, '2026-02-10-001')).toBeVisible();

		await page.getByRole('button', { name: 'Следующий месяц' }).click();
		await page.locator('.calendar-day[data-date="2026-03-15"]').click();
		await expect(page).toHaveURL(/date=2026-03-15/);
		await expect(page.locator('#favorites-filter')).toHaveAttribute('aria-pressed', 'true');
		await expect(card(page, '2026-03-15-001')).toBeVisible();
		await expect(card(page, '2026-02-10-001')).toBeVisible();

		await card(page, '2026-03-15-001').getByRole('button', { name: 'В избранном' }).click();
		await expect(card(page, '2026-03-15-001')).toHaveCount(0);
		await expect(card(page, '2026-02-10-001')).toBeVisible();

		await page.reload();
		await waitForDay(page);
		await expect(page.locator('#favorites-filter')).toHaveAttribute('aria-pressed', 'false');
		await page.locator('#favorites-filter').click();
		await expect(card(page, '2026-02-10-001')).toBeVisible();
		await expect(card(page, '2026-03-15-001')).toHaveCount(0);
		await expect(card(page, '2026-02-10-001').getByRole('button', { name: 'В избранном' })).toHaveAttribute(
			'aria-pressed',
			'true',
		);

		await page.locator('#favorites-filter').click();
		await expect(page.locator('#favorites-filter')).toHaveAttribute('aria-pressed', 'false');
		await expect(card(page, '2026-03-15-001')).toBeVisible();
		await expect(card(page, '2026-02-10-001')).toHaveCount(0);
		await expect(card(page, '2026-03-15-001').getByRole('button', { name: 'В избранное' })).toHaveAttribute(
			'aria-pressed',
			'false',
		);
	});

	test('на узком экране избранное не сжимает фильтр источника', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openIndex(page);

		const source = page.locator('#source-picker-btn');
		const fav = page.locator('#favorites-filter');
		const sourceBox = await source.boundingBox();
		const favBox = await fav.boundingBox();
		expect(sourceBox.width).toBeGreaterThan(140);
		expect(favBox.y).toBeGreaterThan(sourceBox.y + sourceBox.height - 4);

		await source.click();
		const list = page.locator('#source-picker-list');
		await expect(list).toBeVisible();
		const listBox = await list.boundingBox();
		expect(listBox.width).toBeGreaterThan(200);
		const longName = list.locator('.picker-option-label', { hasText: 'Radio Ingvar' });
		await expect(longName).toBeVisible();
		const clipped = await longName.evaluate((el) => el.scrollWidth - el.clientWidth);
		expect(clipped).toBeLessThanOrEqual(1);
	});
});
