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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('deutscha2_v1')));
  const toastText = () => page.locator('#toast').textContent();
  const tab = name => page.locator('.tab', { hasText: name }).click();

  // 1. карта
  check('30 nodes', (await page.locator('.node').count()) === 30);
  check('only day 1 open', (await page.locator('.coin:not(.locked)').count()) === 1);
  check('today label', (await page.locator('.node').first().textContent()).includes('СЕГОДНЯ'));
  await page.locator('.node').nth(1).click();
  check('locked toast day 2', (await toastText()).includes('Сдай тест дня 1'), await toastText());
  await page.screenshot({ path: '/tmp/p_map.png' });

  // 2. день 1: учить -> слова -> выучил -> тест
  await tab('Стрик');
  check('streak empty state', (await page.locator('.empty').count()) === 1);
  await tab('Карта');
  await page.locator('.node').first().click();
  check('intro hides words', (await page.locator('.card').count()) === 0);
  check('intro has Учить button', (await page.locator('button:has-text("Учить")').count()) === 1);
  await page.screenshot({ path: '/tmp/p_intro.png' });
  await page.locator('button:has-text("Учить")').click();
  check('10 cards after Учить', (await page.locator('.card').count()) === 10);
  check('no checkmark buttons', (await page.locator('.known-btn').count()) === 0);
  check('Выучил button at bottom', (await page.locator('button:has-text("Выучил")').count()) === 1);
  await page.screenshot({ path: '/tmp/p_day.png' });

  async function answerQuestion(correct) {
    const info = await page.evaluate(() => {
      const prompt = document.querySelector('.q .p').textContent;
      const big = document.querySelector('.q .bigw').textContent;
      const opts = Array.from(document.querySelectorAll('.opt')).map(b => b.textContent);
      const all = []; LEVELS.forEach(L => L.words.forEach(w => all.push(w)));
      let right;
      if (prompt.startsWith('Какой артикль')) right = all.find(w => w.w === big.replace('___ ', '')).a;
      else right = all.find(w => w.w === big || w.w === big.split(' ').slice(1).join(' ')).ru;
      return { opts, right };
    });
    const target = correct ? info.right : info.opts.find(o => o !== info.right);
    await page.locator('.opt', { hasText: new RegExp('^' + target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
    await page.locator('.btn.primary').click();
  }

  // 3. тест: одна ошибка = провал, 20 вопросов
  await page.locator('button:has-text("Выучил")').click();
  const NQ = await page.evaluate(() => LEVELS[0].words.length + LEVELS[0].words.filter(w => ['der','die','das'].includes(w.a)).length);
  check('test has 18 questions (10 tr + 8 nouns)', NQ === 18 && (await page.locator('.progress span').first().textContent()).includes('из 18'));
  await answerQuestion(false);
  for (let i = 0; i < NQ - 1; i++) await answerQuestion(true);
  check('failed with a single mistake', (await page.locator('.result .ns').textContent()) === 'Есть ошибки');
  check('score 17/18', (await page.locator('.score').textContent()) === '17 / 18');
  check('missed word listed', (await page.locator('.mw').count()) === 1);
  check('not passed after fail', !(await state()).passed['1']);
  await page.screenshot({ path: '/tmp/p_fail.png' });
  await page.locator('button:has-text("Пройти тест ещё раз")').click();
  await page.screenshot({ path: '/tmp/p_test.png' });
  for (let i = 0; i < NQ; i++) await answerQuestion(true);
  check('passed with zero errors', (await page.locator('.result .ns').textContent()) === 'День пройден');
  check('passed saved', (await state()).passed['1'] === true);
  check('words learned after pass', Object.keys((await state()).learned).length === 10);
  check('next day tomorrow', (await page.locator('.result p').textContent()).includes('завтра'));
  check('confetti shown', (await page.locator('.confetti').count()) === 1);
  await page.screenshot({ path: '/tmp/p_win.png' });
  await page.locator('button:has-text("К карте")').click();
  check('check badge on day 1', (await page.locator('.node').first().locator('.badge').count()) === 1);
  const n2 = await page.locator('.node').nth(1).textContent();
  check('day 2 shows Завтра and countdown', n2.includes('Завтра') && /Откроется через \d+(ч| мин)/.test(n2), n2);
  await page.locator('.node').nth(2).click();
  check('day 3 locked by test 2', (await toastText()).includes('Сдай тест дня 2'), await toastText());

  // 4. следующий день
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('deutscha2_v1'));
    const d = new Date(); d.setDate(d.getDate() - 1);
    s.start = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    localStorage.setItem('deutscha2_v1', JSON.stringify(s));
  });
  await page.reload();
  check('day 2 open and current', (await page.locator('.node').nth(1).textContent()).includes('СЕГОДНЯ'));
  check('2 open coins', (await page.locator('.coin:not(.locked)').count()) === 2);

  // 5. стрик
  await tab('Стрик');
  async function streakAnswer(correct) {
    const right = await page.evaluate(() => {
      const word = document.querySelector('.q .bigw').textContent;
      const all = []; LEVELS.forEach(L => L.words.forEach(w => all.push(w)));
      return all.find(w => w.w === word).a;
    });
    const choice = correct ? right : ['der', 'die', 'das'].find(a => a !== right);
    await page.locator('.opt.' + choice).click();
  }
  const seen = [];
  for (let i = 0; i < 3; i++) { seen.push(await page.locator('.q .bigw').textContent()); await streakAnswer(true); await page.waitForTimeout(1000); }
  let st = await state();
  check('streak 3', st.streak === 3 && st.best === 3, st);
  check('no immediate repeats', new Set(seen).size === 3, seen);
  const lvl1 = await page.evaluate(() => LEVELS[0].words.map(w => w.w));
  check('only learned words', seen.every(w => lvl1.includes(w)), seen);
  await streakAnswer(false);
  st = await state();
  check('reset on mistake, best kept', st.streak === 0 && st.best === 3, st);
  check('correct shown', (await page.locator('.fb').textContent()).includes('Правильно'));
  await page.screenshot({ path: '/tmp/p_streak.png' });
  await page.locator('.btn.primary:has-text("Дальше")').click();
  await streakAnswer(true); await page.waitForTimeout(1000);
  st = await state();
  check('restart from 1', st.streak === 1 && st.best === 3, st);

  // 6. выучено
  await tab('Выучено');
  check('learned title', (await page.locator('.title').textContent()) === 'ВЫУЧЕНО: 10 слов');
  check('group header', (await page.locator('.gh').first().textContent()) === 'ДЕНЬ 1 (10/10)');
  check('10 rows', (await page.locator('.rw').count()) === 10);
  const derCount = await page.evaluate(() => LEVELS[0].words.filter(w => w.a === 'der').length);
  await page.locator('.fchip', { hasText: 'der' }).click();
  check('filter der', (await page.locator('.rw').count()) === derCount, derCount);
  await page.locator('.fchip', { hasText: 'Все' }).click();
  await page.screenshot({ path: '/tmp/p_learned.png' });

  // 7. сборка предложения
  await tab('Карта');
  await page.locator('.pill').click();
  await page.waitForSelector('.chip');
  for (let i = 0; i < 12; i++) { if (await page.locator('.fb.good').count()) break; await page.locator('button:has-text("Подсказка")').click(); }
  check('builder solved by hints', (await page.locator('.fb.good').count()) === 1);
  check('built counter', (await state()).built === 1);
  await page.screenshot({ path: '/tmp/p_builder.png' });
  await page.locator('.btn.primary:has-text("Дальше")').click();
  await page.waitForSelector('.chip');
  let guard = 0;
  while (!(await page.locator('.fb.good, .fb.bad').count()) && guard++ < 20) await page.locator('.chips .chip').first().click();
  check('builder verdict', (await page.locator('.fb.good, .fb.bad').count()) === 1);

  // 8. миграция со старой версии
  await page.evaluate(() => localStorage.setItem('deutscha2_v1', JSON.stringify({ start: '2020-01-01', studied: { 1: true, 2: true }, passed: { 1: true }, streak: 0, best: 5 })));
  await page.reload();
  st = await state();
  check('old progress reset for new word set', Object.keys(st.learned).length === 0 && st.v === 2 && st.best === 0, st);

  // 8b. настройки: открыть все уровни
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  check('gear button on map', (await page.locator('.gearbtn').count()) === 1);
  check('before: only 1 open coin', (await page.locator('.coin:not(.locked)').count()) === 1);
  await page.locator('.gearbtn').click();
  check('settings screen', (await page.locator('.title').textContent()) === 'Настройки');
  await page.locator('.setrow').first().locator('.sw').click();
  check('openAll saved', (await state()).openAll === true);
  await page.locator('button:has-text("К карте")').click();
  check('after: 30 open coins', (await page.locator('.coin:not(.locked)').count()) === 30);
  await page.locator('.node').nth(9).click();
  check('day 10 opens', (await page.locator('button:has-text("Учить")').count()) === 1);
  await page.screenshot({ path: '/tmp/p_day10.png' });
  await page.evaluate(() => window.appBack && window.appBack());
  await page.locator('.gearbtn').click();
  await page.locator('.setrow').first().locator('.sw').click();
  await page.locator('button:has-text("К карте")').click();
  check('off again: 1 open coin', (await page.locator('.coin:not(.locked)').count()) === 1);

  // 9. планшет, альбомная ориентация
  const tab2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tp = await tab2.newPage();
  tp.on('pageerror', e => errors.push(String(e)));
  await tp.goto(url);
  check('tablet split layout', (await tp.locator('.mapsplit .left').count()) === 1 && (await tp.locator('.mapsplit .detail').count()) === 1);
  check('tablet detail shows day 1', (await tp.locator('.detail .title').textContent()).includes('День 01'));
  check('tablet no back button', (await tp.locator('.detail .back').count()) === 0);
  await tp.locator('.detail button:has-text("Учить")').click();
  check('tablet learn mode keeps split', (await tp.locator('.mapsplit').count()) === 1 && (await tp.locator('.detail .card').count()) === 10);
  check('tablet has Выучил', (await tp.locator('.detail button:has-text("Выучил")').count()) === 1);
  await tp.locator('.detail .back').click();
  check('tablet back to intro', (await tp.locator('.detail .card').count()) === 0);
  await tp.locator('.detail button:has-text("Учить")').click();
  await tp.screenshot({ path: '/tmp/t_map.png' });
  await tp.setViewportSize({ width: 800, height: 1280 });
  await tp.waitForTimeout(300);
  check('tablet portrait uses single column', (await tp.locator('.mapsplit').count()) === 0 && (await tp.locator('.node').count()) === 30);
  await tp.screenshot({ path: '/tmp/t_map_portrait.png' });

  check('no JS errors', errors.length === 0, errors);
  await browser.close();
  console.log(failures ? failures + ' FAILURES' : 'ALL OK');
  process.exit(failures ? 1 : 0);
})();
