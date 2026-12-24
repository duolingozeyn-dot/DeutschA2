const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../app/src/main/assets/index.html');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await p.goto(url);
  await p.locator('.node').first().click();
  await p.waitForTimeout(700);
  await p.screenshot({ path: '/tmp/s_intro.png' });
  await p.locator('button:has-text("Учить")').click();
  await p.waitForTimeout(1200);
  await p.screenshot({ path: '/tmp/s_learn.png' });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.locator('button:has-text("Выучил")').click();
  await p.waitForTimeout(700);
  // ответить на один вопрос неверно для скрина анимации
  const wrong = p.locator('.opt').first();
  await wrong.click();
  await p.waitForTimeout(500);
  await p.screenshot({ path: '/tmp/s_test.png' });
  await b.close();
})();
