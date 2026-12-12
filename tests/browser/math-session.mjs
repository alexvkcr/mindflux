import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const url = process.env.TEST_URL ?? 'http://127.0.0.1:5188/mindflux/';
const page = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
const session = page.locator('[data-math-session]');
const button = name => session.getByRole('button', { name, exact: true });
const start = () => page.getByRole('button', { name: 'Arranque', exact: true }).click();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
async function fit() {
  const box = await session.boundingBox();
  assert.ok(box && box.x >= -1 && box.y >= -1 && box.width <= page.viewportSize().width + 1 && box.height <= page.viewportSize().height + 1);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden');
  for (const control of await session.locator('button, input').all()) {
    if (!await control.isVisible()) continue;
    const rect = await control.boundingBox();
    assert.ok(rect && rect.x >= box.x - 1 && rect.y >= box.y - 1 && rect.x + rect.width <= box.x + box.width + 1 && rect.y + rect.height <= box.y + box.height + 1, 'Visible control outside viewport');
  }
}
try {
  await page.goto(url);
  await page.locator('select').nth(0).selectOption('math');
  await page.locator('select').nth(1).selectOption('mathChain');
  await page.locator('select').nth(2).selectOption('9');
  await page.locator('select').nth(3).selectOption('14');
  await page.evaluate(() => { Math.random = () => 0.4; });
  await start();
  await session.waitFor();
  await fit();
  assert.equal(await session.locator('[data-sum-history]').count(), 0);
  await session.getByPlaceholder('Introduce la suma').fill('200', { timeout: 20000 });
  await fit();
  assert.equal(await session.locator('[data-sum-history]').count(), 0);
  await button('Validar').click();
  await button('Reiniciar').waitFor();
  const rows = session.locator('[data-sum-history] li');
  assert.equal(await rows.count(), 50);
  for (let i = 0; i < 50; i++) assert.equal(await rows.nth(i).innerText(), `${i * 4} + 4 = ${(i + 1) * 4}`);
  await rows.last().scrollIntoViewIfNeeded();
  await fit();
  await button('Reiniciar').click();
  await session.getByText('Comenzando en', { exact: true }).waitFor();
  assert.equal(await session.locator('[data-sum-history]').count(), 0);
  await session.getByPlaceholder('Introduce la suma').waitFor({ timeout: 20000 });
  assert.equal(await session.getByPlaceholder('Introduce la suma').inputValue(), '');
  await button('Validar').click();
  await button('Reiniciar').waitFor();
  await session.getByText('Incorrecto. Tu respuesta: 0. La suma correcta era 200.', { exact: true }).waitFor();
  assert.equal(await session.locator('[data-sum-history] li').count(), 50);
  await button('Cerrar').click();
  await session.waitFor({ state: 'detached' });
  assert.equal(await page.locator('select').nth(2).inputValue(), '9');
  assert.equal(await page.locator('select').nth(3).inputValue(), '14');

  for (const game of ['mentalCount', 'hiLoCount', 'hiLoCountCards', 'hiLoTable']) {
    await page.locator('select').nth(1).selectOption(game);
    if (game === 'mentalCount') {
      await page.locator('select').nth(2).selectOption('5');
      await page.locator('select').nth(3).selectOption('14');
    } else if (game !== 'hiLoTable') {
      await page.locator('select').nth(3).selectOption('5');
      await page.locator('select').nth(4).selectOption('14');
    } else {
      await page.locator('input[aria-label="Rondas por respuesta"]').fill('1');
      await page.locator('input[aria-label="Rondas por respuesta"]').press('Tab');
      await page.locator('select').nth(2).selectOption('200');
    }
    await start();
    const input = session.getByPlaceholder(game === 'mentalCount' ? 'Cuenta acumulada' : 'Cuenta Hi-Lo');
    await input.waitFor({ timeout: 60000 });
    await fit();
    const continueName = game === 'hiLoTable' ? 'Lo sé y quiero continuar' : 'Lo se y quiero continuar';
    const finishName = game === 'hiLoTable' ? 'Lo sé y quiero terminar' : 'Lo se pero quiero terminar';
    assert.ok(await button(continueName).isVisible());
    assert.ok(await button(game === 'hiLoTable' ? 'No lo sé' : 'No lo se').isVisible());
    await input.fill('0');
    await button(finishName).click();
    await button('Reiniciar').waitFor({ timeout: 15000 });
    assert.equal(await session.locator('[data-sum-history]').count(), 0);
    await fit();
    await button('Reiniciar').click();
    await input.waitFor({ timeout: 60000 });
    await page.setViewportSize({ width: 667, height: 375 });
    await fit();
    await button('Alto').click();
    await session.waitFor({ state: 'detached' });
    await page.setViewportSize({ width: 320, height: 640 });
  }
  assert.deepEqual(errors, []);
  console.log('PASS: math sessions, restart, preserved controls and sum history.');
} finally { await browser.close(); }
