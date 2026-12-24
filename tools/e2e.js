const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../app/src/main/assets/index.html');
let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); }
}
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1200 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('deutscha2_v1')));
  const toastText = () => page.locator('#toast').textContent();

  // 1. свежий старт
  check('30 tiles', (await page.locator('.tile').count()) === 30);
  check('only level 1 open', (await page.locator('.tile.open').count()) === 1);
  await page.locator('.tile').nth(1).click();
  check('locked toast level 2', (await toastText()).includes('Сначала сдай тест уровня 1'), await toastText());
  await page.locator('.big').nth(0).click();
  check('streak disabled with no learned words', (await toastText()).includes('Сначала изучи'));
  await page.screenshot({ path: '/tmp/shot_home.png' });

  // 2. уровень 1: слова, изучение
  await page.locator('.tile').nth(0).click();
  check('10 cards', (await page.locator('.card').count()) === 10);
  await page.locator('button:has-text("Пройти тест уровня")').click();
  check('test blocked before studying', (await toastText()).includes('Сначала отметь'));
  await page.screenshot({ path: '/tmp/shot_level.png', fullPage: true });
  await page.locator('button:has-text("Я изучил эти слова")').click();
  check('studied saved', (await state()).studied['1'] === true);

  // помощник: правильный ответ на вопрос теста
  async function answerQuestion(correct) {
    const info = await page.evaluate(() => {
      const prompt = document.querySelector('.q .p').textContent;
      const big = document.querySelector('.q .bigw').textContent;
      const opts = Array.from(document.querySelectorAll('.opt')).map(b => b.textContent);
      const all = [];
      LEVELS.forEach(L => L.words.forEach(w => all.push(w)));
      let right = null;
      if (prompt.startsWith('Какой артикль')) {
        const word = big.replace('___ ', '');
        right = all.find(w => w.w === word).a;
      } else if (prompt.startsWith('Что значит')) {
        const word = big.split(' ').slice(1).join(' ');
        right = all.find(w => w.w === word).ru;
      } else {
        const w = all.find(w => w.ru === big);
        right = w.a + ' ' + w.w;
      }
      return { opts, right };
    });
    let target = correct ? info.right : info.opts.find(o => o !== info.right);
    await page.locator('.opt', { hasText: new RegExp('^' + target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
    await page.locator('.btn.primary').click();
  }

  // 3. тест: провал (все неверно)
  await page.locator('button:has-text("Пройти тест уровня")').click();
  for (let i = 0; i < 6; i++) await answerQuestion(false);
  check('failed result shown', (await page.locator('.sub').first().textContent()) === 'Тест не сдан');
  check('not passed after fail', !(await state()).passed['1']);
  await page.locator('button:has-text("Пройти тест ещё раз")').click();
  // 4. тест: успех
  for (let i = 0; i < 6; i++) await answerQuestion(true);
  check('pass result shown', (await page.locator('.sub').first().textContent()) === 'Тест сдан');
  check('passed saved', (await state()).passed['1'] === true);
  check('next level opens tomorrow', (await page.locator('.result p').textContent()).includes('завтра'));
  await page.locator('button:has-text("К уровням")').click();
  await page.locator('.tile').nth(1).click();
  check('level 2 locked by day', (await toastText()).includes('завтра'), await toastText());

  // 5. следующий день
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('deutscha2_v1'));
    const d = new Date(); d.setDate(d.getDate() - 1);
    s.start = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    localStorage.setItem('deutscha2_v1', JSON.stringify(s));
  });
  await page.reload();
  check('level 2 open next day', (await page.locator('.tile.open').count()) === 2);
  // уровень 3 закрыт (тест 2 не сдан и день не наступил)
  await page.locator('.tile').nth(2).click();
  check('level 3 locked', (await toastText()).includes('Сначала сдай тест уровня 2'));

  // 6. стрик артиклей
  await page.locator('.big').nth(0).click();
  async function streakAnswer(correct) {
    const info = await page.evaluate(() => {
      const word = document.querySelector('.q .bigw').textContent;
      const all = []; LEVELS.forEach(L => L.words.forEach(w => all.push(w)));
      return all.find(w => w.w === word).a;
    });
    const choice = correct ? info : ['der', 'die', 'das'].find(a => a !== info);
    await page.locator('.opt.' + choice).click();
    return info;
  }
  const seen = [];
  for (let i = 0; i < 3; i++) {
    seen.push(await page.locator('.q .bigw').textContent());
    await streakAnswer(true);
    await page.waitForTimeout(1000);
  }
  let st = await state();
  check('streak is 3', st.streak === 3 && st.best === 3, st);
  check('words not immediately repeated', new Set(seen).size === 3, seen);
  const learnedWordsSet = await page.evaluate(() => LEVELS[0].words.map(w => w.w));
  check('streak words only from learned level 1', seen.every(w => learnedWordsSet.includes(w)), seen);
  await streakAnswer(false);
  st = await state();
  check('streak reset to 0 on mistake, best kept', st.streak === 0 && st.best === 3, st);
  check('wrong feedback shows correct article', (await page.locator('.fb').textContent()).includes('Правильно'));
  await page.screenshot({ path: '/tmp/shot_streak.png' });
  await page.locator('.btn.primary:has-text("Дальше")').click();
  await streakAnswer(true); await page.waitForTimeout(1000);
  st = await state();
  check('streak restarts from 1', st.streak === 1 && st.best === 3, st);
  await page.locator('.back').click();

  // 7. сборка предложения
  await page.locator('.big').nth(1).click();
  await page.waitForSelector('.chip');
  const sr = await page.locator('.q .bigw').textContent();
  check('builder shows russian prompt', sr.length > 5);
  for (let i = 0; i < 12; i++) {
    if (await page.locator('.fb.good').count()) break;
    await page.locator('button:has-text("Подсказка")').click();
  }
  check('builder solved with hints', (await page.locator('.fb.good').count()) === 1);
  check('built counter', (await state()).built === 1);
  await page.screenshot({ path: '/tmp/shot_builder.png' });
  await page.locator('.btn.primary:has-text("Дальше")').click();
  // неверный порядок
  await page.waitForSelector('.chip');
  const target = await page.evaluate(() => null);
  // кликаем фишки в произвольном порядке (как показаны) - проверяем что проверка срабатывает
  let guard = 0;
  while (!(await page.locator('.fb.good, .fb.bad').count()) && guard++ < 20) {
    await page.locator('.chips .chip').first().click();
  }
  check('builder gives verdict', (await page.locator('.fb.good, .fb.bad').count()) === 1);

  // 8. сохранение после перезагрузки
  await page.reload();
  st = await state();
  check('progress persists', st.passed['1'] && st.best === 3);
  check('no JS errors', errors.length === 0, errors);
  await browser.close();
  console.log(failures ? failures + ' FAILURES' : 'ALL OK');
  process.exit(failures ? 1 : 0);
})();
