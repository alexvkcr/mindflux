import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium, webkit, devices } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const url = process.env.TEST_URL || 'http://127.0.0.1:5188/mindflux/';
for (const [engine, device] of [[chromium, 'Pixel 7'], [webkit, 'iPhone 13']]) {
  const browser = await engine.launch({ headless: true });
  try {
    const page = await browser.newPage({ ...devices[device] });
    await page.goto(url);
    const selectGame = async (category, game) => {
      await page.locator('select').nth(0).selectOption(category);
      await page.locator('select').nth(1).selectOption(game);
    };
    const start = () => page.getByRole('button', { name: 'Arranque', exact: true }).click();
    const stop = () => page.getByRole('button', { name: 'Alto', exact: true }).click();
    await selectGame('math', 'mentalCount');
    await page.locator('select').nth(2).selectOption('5');
    await page.locator('select').nth(3).selectOption('14');
    await start();
    const input = page.getByPlaceholder('Cuenta acumulada');
    await input.waitFor();
    assert.equal(await input.getAttribute('inputmode'), 'numeric');
    await page.getByRole('button', { name: 'Lo se y quiero continuar', exact: true }).click();
    assert.equal(await input.isVisible(), true);
    await input.fill('7');
    await page.getByRole('button', { name: 'Cambiar signo' }).tap();
    assert.equal(await input.inputValue(), '-7');
    await page.getByRole('button', { name: 'Cambiar signo' }).tap();
    assert.equal(await input.inputValue(), '7');
    await stop();

    await selectGame('reactionTime', 'quickMath');
    const odd = page.getByRole('button', { name: 'Z impar' });
    const even = page.getByRole('button', { name: 'X par' });
    assert.equal(await odd.isDisabled(), true);
    await start();
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent?.includes('impar') && !b.disabled), { timeout: 10000 });
    const digits = await page.locator('[class*="digitRow"] span').allTextContents();
    assert.equal(digits.length, 2);
    const isOdd = (Number(digits[0]) + Number(digits[1])) % 2 !== 0;
    await (isOdd ? odd : even).tap();
    await page.getByText(/Tiempo: \d+ ms - Correcto/).waitFor();
    assert.equal(await odd.isDisabled(), true);
    await stop();

    await selectGame('reactionTime', 'quickReflex');
    const board = page.getByLabel('Area de respuesta del reflejo rapido');
    const stimulus = page.locator('[data-reflex-stimulus]');
    await start();
    await board.tap();
    await stimulus.waitFor({ timeout: 12000 });
    await board.tap();
    await page.getByText(/^Tiempo de reaccion: \d+ ms$/).waitFor();
    assert.equal(await stimulus.count(), 0);
    await stimulus.waitFor({ timeout: 12000 });
    // Exercise the touchstart fallback without relying on pointer events.
    await board.evaluate(el => {
      const touch = new Event('touchstart', { bubbles: true });
      Object.defineProperty(touch, 'touches', { value: [{}] });
      el.dispatchEvent(touch);
      el.dispatchEvent(touch);
    });
    await page.getByText('Intento 3/10', { exact: true }).waitFor();
    await stimulus.waitFor({ timeout: 12000 });
    await page.keyboard.press('0');
    await page.getByText('Intento 4/10', { exact: true }).waitFor();
    await stop();
    console.log(device + ': signed answers and reaction controls OK');
  } finally {
    await browser.close();
  }
}
