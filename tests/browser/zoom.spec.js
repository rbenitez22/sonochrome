// Zoom view: the button at the right of the music card's header hides the title and the settings
// column so the card fills the window; it toggles back, and Esc leaves it.
import { test, expect, openPlayer } from './fixtures.js';

const zoomBtn = '.music-card [data-zoom-toggle]';

test('Zoom hides the title and settings, and the music card fills the window', async ({ page }) => {
  await openPlayer(page, 'pi');
  const card = page.locator('.music-card');
  const before = await card.boundingBox();
  await page.click(zoomBtn);
  await expect(page.locator('.masthead')).toBeHidden();
  await expect(page.locator('aside.controls')).toBeHidden();
  await expect(page.locator(zoomBtn)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(zoomBtn)).toHaveText('Exit zoom');
  const after = await card.boundingBox();
  const vw = page.viewportSize().width;
  expect(after.width).toBeGreaterThan(before.width);
  expect(after.width).toBeGreaterThan(vw - 80);
  expect(after.y).toBeLessThan(before.y);

  await page.click(zoomBtn);
  await expect(page.locator('.masthead')).toBeVisible();
  await expect(page.locator('aside.controls')).toBeVisible();
  await expect(page.locator(zoomBtn)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator(zoomBtn)).toHaveText('Zoom');
});

test('Esc leaves zoom, and a reload starts unzoomed', async ({ page }) => {
  await openPlayer(page, 'pi');
  await page.click(zoomBtn);
  await expect(page.locator('.masthead')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('.masthead')).toBeVisible();
  await page.click(zoomBtn);
  await page.reload();
  await page.waitForSelector('.chip', { state: 'attached' });
  await expect(page.locator('.masthead')).toBeVisible();
});

test('the score redraws to the zoomed width', async ({ page }) => {
  await openPlayer(page, 'pi');
  await page.click('#tab-sheet');
  const svgWidth = () => page.locator('#sheet svg').evaluate((el) => el.getBoundingClientRect().width);
  await page.waitForSelector('#sheet svg');
  const before = await svgWidth();
  await page.click(zoomBtn);
  await expect.poll(svgWidth).toBeGreaterThan(before + 100);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test('Zoom hides the settings cards and the music card comes first', async ({ page }) => {
    await openPlayer(page, 'pi');
    await page.click(zoomBtn);
    await expect(page.locator('.series-panel')).toBeHidden();
    await expect(page.locator('.scheme-card')).toBeHidden();
    expect((await page.locator('.music-card').boundingBox()).y).toBeLessThan(40);
  });
});

test.describe('on Colour', () => {
  const colorBtn = '.color-card [data-zoom-toggle]';

  test('Zoom hides the title and settings, and the Result card fills the window', async ({ page }) => {
    await openPlayer(page, 'pi/color');
    const before = await page.locator('.color-card').boundingBox();
    await page.click(colorBtn);
    await expect(page.locator('.masthead')).toBeHidden();
    await expect(page.locator('aside.controls')).toBeHidden();
    await expect(page.locator(colorBtn)).toHaveAttribute('aria-pressed', 'true');
    const after = await page.locator('.color-card').boundingBox();
    expect(after.width).toBeGreaterThan(before.width);
    await page.keyboard.press('Escape');
    await expect(page.locator('.masthead')).toBeVisible();
    await expect(page.locator(colorBtn)).toHaveAttribute('aria-pressed', 'false');
  });

  test('Zoom stays on when switching views, and both buttons show it', async ({ page }) => {
    await openPlayer(page, 'pi');
    await page.click(zoomBtn);
    await page.evaluate(() => { location.hash = location.hash.replace(/^#pi\b/, '#pi/color'); });
    await page.waitForSelector('#list div', { state: 'attached' });
    await expect(page.locator('.masthead')).toBeHidden();
    await expect(page.locator(colorBtn)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(colorBtn)).toHaveText('Exit zoom');
  });
});
