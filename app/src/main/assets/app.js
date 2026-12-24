(function () {
  'use strict';

  var KEY = 'deutscha2_v1';
  var PASS_SCORE = 5;      // сколько правильных ответов из 6 нужно для сдачи теста
  var TEST_SIZE = 6;
  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');

  // ------------------------------------------------------------ данные и состояние

  var ALL = [];
  LEVELS.forEach(function (L, i) {
    L.words.forEach(function (w) {
      ALL.push({ lv: i + 1, a: w.a, w: w.w, ru: w.ru, s: w.s, sr: w.sr });
    });
  });

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function load() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') { o = {}; }
    var def = { start: todayStr(), studied: {}, passed: {}, streak: 0, best: 0, sound: true, built: 0 };
    for (var k in def) { if (o[k] === undefined) { o[k] = def[k]; } }
    return o;
  }
  var S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
  }
  save();

  function dayIndex() {
    var p = S.start.split('-').map(Number);
    var a = new Date(p[0], p[1] - 1, p[2]);
    var n = new Date();
    var b = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    return Math.max(0, Math.round((b - a) / 86400000));
  }

  function levelStatus(n) {
    if (n === 1) { return { open: true }; }
    if (!S.passed[n - 1]) {
      return { open: false, reason: 'Сначала сдай тест уровня ' + (n - 1) };
    }
    var wait = n - (dayIndex() + 1);
    if (wait > 0) {
      return { open: false, reason: 'Этот уровень откроется ' + (wait === 1 ? 'завтра' : 'через ' + wait + ' дн.') };
    }
    return { open: true };
  }

  function learnedWords() {
    return ALL.filter(function (w) { return S.studied[w.lv]; });
  }

  // ------------------------------------------------------------ помощники

  function h(tag, props) {
    var e = document.createElement(tag);
    if (props) {
      for (var k in props) {
        var v = props[k];
        if (k === 'class') { e.className = v; }
        else if (k === 'onclick') { e.onclick = v; }
        else { e.setAttribute(k, v); }
      }
    }
    var kids = Array.prototype.slice.call(arguments, 2);
    (function add(list) {
      list.forEach(function (c) {
        if (c === null || c === undefined || c === false) { return; }
        if (Array.isArray(c)) { add(c); return; }
        e.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
      });
    })(kids);
    return e;
  }

  function render(node) {
    while (app.firstChild) { app.removeChild(app.firstChild); }
    app.appendChild(node);
    window.scrollTo(0, 0);
  }

  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.className = 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = ''; }, 2400);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var ttsWarned = false;
  function say(text, onlyIfSound) {
    if (onlyIfSound && !S.sound) { return; }
    try {
      if (window.Android && window.Android.speak) {
        if (window.Android.ttsReady && !window.Android.ttsReady() && !ttsWarned) {
          ttsWarned = true;
          toast('Нет немецкого голоса. Установи его в настройках озвучки планшета.');
        }
        window.Android.speak(text);
      } else if ('speechSynthesis' in window) {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'de-DE';
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    } catch (e) { /* ignore */ }
  }

  var backFn = null;
  window.appBack = function () {
    if (backFn) { var f = backFn; f(); return true; }
    return false;
  };

  function artSpan(a) { return h('span', { class: 'art ' + a }, a); }

  // ------------------------------------------------------------ главный экран

  function stat(label, value) {
    return h('div', { class: 'stat' }, h('b', null, value), h('span', null, label));
  }

  function bigBtn(title, sub, fn, disabled, why) {
    return h('button', {
      class: 'big' + (disabled ? ' dis' : ''),
      onclick: function () { if (disabled) { toast(why); } else { fn(); } }
    }, h('b', null, title), h('span', null, sub));
  }

  function tile(n) {
    var st = levelStatus(n);
    var badge = !st.open ? 'Закрыт' : S.passed[n] ? 'Тест сдан' : S.studied[n] ? 'Изучен' : 'Новый';
    var cls = 'tile ' + (st.open ? 'open' : 'locked') + (S.passed[n] ? ' passed' : S.studied[n] ? ' studied' : '');
    return h('div', {
      class: cls,
      onclick: function () { if (st.open) { level(n); } else { toast(st.reason); } }
    }, h('div', { class: 'n' }, 'Уровень ' + n), h('div', { class: 't' }, LEVELS[n - 1].title), h('div', { class: 'b' }, badge));
  }

  var resetArmed = false;

  function home() {
    backFn = null;
    resetArmed = false;
    var learned = learnedWords();
    var tiles = [];
    for (var i = 1; i <= LEVELS.length; i++) { tiles.push(tile(i)); }

    var soundBtn = h('button', {
      class: 'btn small',
      onclick: function () { S.sound = !S.sound; save(); home(); }
    }, 'Озвучка ответов: ' + (S.sound ? 'вкл' : 'выкл'));

    var resetBtn = h('button', { class: 'btn small', onclick: function () {
      if (!resetArmed) {
        resetArmed = true;
        resetBtn.textContent = 'Точно сбросить? Нажми ещё раз';
        return;
      }
      S = load();
      S.studied = {}; S.passed = {}; S.streak = 0; S.best = 0; S.built = 0; S.start = todayStr();
      save();
      home();
      toast('Прогресс сброшен');
    } }, 'Сбросить прогресс');

    render(h('div', { class: 'wrap' },
      h('h1', null, 'Немецкий A2'),
      h('div', { class: 'sub' }, 'День ' + (dayIndex() + 1) + ' · выучено слов: ' + learned.length + ' из ' + ALL.length),
      h('div', { class: 'stats' },
        stat('Серия артиклей', S.streak),
        stat('Рекорд', S.best),
        stat('Тестов сдано', Object.keys(S.passed).length)),
      h('div', { class: 'row' },
        bigBtn('Стрик артиклей', 'der, die или das, только по выученным словам', streakMode,
          learned.length < 1, 'Сначала изучи хотя бы один уровень'),
        bigBtn('Собери предложение', 'Расставь слова в правильном порядке', function () { builder(null); },
          builderPool(null).length < 1, 'Сначала изучи хотя бы один уровень')),
      h('h2', null, 'Уровни'),
      h('div', { class: 'grid' }, tiles),
      h('div', { class: 'foot' }, soundBtn, resetBtn)
    ));
  }

  // ------------------------------------------------------------ уровень

  function card(w) {
    return h('div', { class: 'card' },
      h('div', { class: 'cardtop' },
        artSpan(w.a),
        h('span', { class: 'de' }, w.w),
        h('button', { class: 'spk', onclick: function () { say(w.a + ' ' + w.w); } }, 'Озвучить')),
      h('div', { class: 'ru' }, w.ru),
      h('div', { class: 'ex' }, w.s),
      h('div', { class: 'exru' }, w.sr),
      h('button', { class: 'spk', onclick: function () { say(w.s); } }, 'Фраза'));
  }

  function level(n) {
    backFn = home;
    var L = LEVELS[n - 1];
    var cards = L.words.map(card);

    var studyPart = S.studied[n]
      ? h('div', { class: 'ok' }, 'Слова отмечены как изученные и попали в тренажёр артиклей')
      : h('button', { class: 'btn primary', onclick: function () {
          S.studied[n] = true; save(); toast('Слова добавлены в тренажёр артиклей'); level(n);
        } }, 'Я изучил эти слова');

    var testBtn = h('button', {
      class: 'btn ' + (S.studied[n] ? 'accent' : 'dis'),
      onclick: function () {
        if (!S.studied[n]) { toast('Сначала отметь слова как изученные'); return; }
        startTest(n);
      }
    }, S.passed[n] ? 'Пройти тест ещё раз' : 'Пройти тест уровня');

    render(h('div', { class: 'wrap' },
      h('button', { class: 'back', onclick: home }, '< К уровням'),
      h('h1', null, 'Уровень ' + n),
      h('div', { class: 'sub' }, L.title + ' · 10 слов'),
      cards,
      studyPart,
      testBtn,
      h('button', { class: 'btn', onclick: function () { builder(n); } }, 'Собрать предложения этого уровня')
    ));
  }

  // ------------------------------------------------------------ тест уровня

  function uniqueBy(list, keyFn, count, avoid) {
    var seen = {}; seen[avoid] = true;
    var out = [];
    for (var i = 0; i < list.length && out.length < count; i++) {
      var k = keyFn(list[i]);
      if (!seen[k]) { seen[k] = true; out.push(list[i]); }
    }
    return out;
  }

  function mkQ(w, type) {
    var correct = w.a + ' ' + w.w;
    if (type === 'art') {
      return {
        prompt: 'Какой артикль у этого слова?', big: '___ ' + w.w, sub: w.ru, three: true,
        options: ['der', 'die', 'das'].map(function (a) { return { label: a, ok: a === w.a, cls: a }; }),
        fb: correct, say: correct
      };
    }
    var others = shuffle(ALL.filter(function (x) { return x.w !== w.w; }));
    if (type === 'tr') {
      var d1 = uniqueBy(others, function (x) { return x.ru; }, 3, w.ru);
      return {
        prompt: 'Что значит это слово?', big: correct, sub: '', three: false,
        options: shuffle([{ label: w.ru, ok: true }].concat(d1.map(function (x) { return { label: x.ru, ok: false }; }))),
        fb: correct + ' = ' + w.ru, say: correct
      };
    }
    var d2 = uniqueBy(others, function (x) { return x.a + ' ' + x.w; }, 3, correct);
    return {
      prompt: 'Как это по-немецки?', big: w.ru, sub: '', three: false,
      options: shuffle([{ label: correct, ok: true }].concat(d2.map(function (x) { return { label: x.a + ' ' + x.w, ok: false }; }))),
      fb: correct, say: correct
    };
  }

  function makeTest(n) {
    var own = ALL.filter(function (w) { return w.lv === n; });
    var picks;
    if (n > 1) {
      var prev = shuffle(ALL.filter(function (w) { return w.lv < n; }));
      picks = shuffle(own).slice(0, TEST_SIZE - 2).concat(prev.slice(0, 2));
    } else {
      picks = shuffle(own).slice(0, TEST_SIZE);
    }
    picks = shuffle(picks);
    var types = shuffle(['art', 'tr', 'de', 'art', 'tr', 'de']);
    return picks.map(function (w, i) { return mkQ(w, types[i % types.length]); });
  }

  function startTest(n) {
    backFn = function () { level(n); };
    var qs = makeTest(n);
    var i = 0, score = 0;

    function showQ() {
      if (i >= qs.length) { finish(); return; }
      var q = qs[i];
      var locked = false;
      var fb = h('div', { class: 'fb' });
      var nextBtn = h('button', { class: 'btn primary', style: 'display:none', onclick: function () { i++; showQ(); } },
        i === qs.length - 1 ? 'Результат' : 'Дальше');
      var optEls = q.options.map(function (o) {
        var b = h('button', { class: 'opt ' + (o.cls || ''), onclick: function () {
          if (locked) { return; }
          locked = true;
          if (o.ok) { score++; b.className = 'opt right'; fb.className = 'fb good'; fb.textContent = 'Верно'; }
          else {
            b.className = 'opt wrong'; fb.className = 'fb bad'; fb.textContent = 'Правильно: ' + q.fb;
            optEls.forEach(function (el, idx) { if (q.options[idx].ok) { el.className = 'opt right'; } });
          }
          say(q.say, true);
          nextBtn.style.display = 'block';
        } }, o.label);
        return b;
      });
      render(h('div', { class: 'wrap' },
        h('button', { class: 'back', onclick: function () { level(n); } }, '< Выйти из теста'),
        h('div', { class: 'progress' }, 'Тест уровня ' + n + ' · вопрос ' + (i + 1) + ' из ' + qs.length),
        h('div', { class: 'q' },
          h('div', { class: 'p' }, q.prompt),
          h('div', { class: 'bigw' }, q.big),
          q.sub ? h('div', { class: 'hint' }, q.sub) : null,
          h('div', { class: 'opts' + (q.three ? ' three' : '') }, optEls)),
        fb, nextBtn));
    }

    function finish() {
      var pass = score >= PASS_SCORE;
      if (pass) { S.passed[n] = true; S.studied[n] = true; save(); }
      var msg;
      if (pass) {
        if (n >= LEVELS.length) { msg = 'Все уровни пройдены. Отличная работа!'; }
        else if (levelStatus(n + 1).open) { msg = 'Уровень ' + (n + 1) + ' уже открыт.'; }
        else { msg = 'Уровень ' + (n + 1) + ' откроется завтра.'; }
      } else {
        msg = 'Нужно минимум ' + PASS_SCORE + ' из ' + qs.length + '. Повтори слова и попробуй снова.';
      }
      render(h('div', { class: 'wrap' },
        h('div', { class: 'result' },
          h('div', { class: 'sub' }, pass ? 'Тест сдан' : 'Тест не сдан'),
          h('div', { class: 'score' }, score + ' / ' + qs.length),
          h('p', null, msg)),
        h('button', { class: 'btn primary', onclick: home }, 'К уровням'),
        pass ? null : h('button', { class: 'btn', onclick: function () { startTest(n); } }, 'Пройти тест ещё раз'),
        pass ? null : h('button', { class: 'btn', onclick: function () { level(n); } }, 'Вернуться к словам')));
    }

    showQ();
  }

  // ------------------------------------------------------------ стрик артиклей

  function streakMode() {
    backFn = home;
    var pool = learnedWords();
    if (!pool.length) { toast('Сначала изучи хотя бы один уровень'); home(); return; }
    var recent = [];
    var cur = null, locked = false, newRecord = false;

    var cntStreak = h('b', null, S.streak);
    var cntBest = h('b', null, S.best);
    var wordEl = h('div', { class: 'bigw' });
    var ruEl = h('div', { class: 'hint' });
    var fb = h('div', { class: 'fb' });
    var nextBtn = h('button', { class: 'btn primary', style: 'display:none', onclick: next }, 'Дальше');
    var btns = {};
    var optsEl = h('div', { class: 'opts three' });
    ['der', 'die', 'das'].forEach(function (a) {
      btns[a] = h('button', { class: 'opt ' + a, onclick: function () { answer(a); } }, a);
      optsEl.appendChild(btns[a]);
    });

    function pick() {
      var cand = pool.filter(function (w) { return recent.indexOf(w.w) < 0; });
      if (!cand.length) { cand = pool; }
      var w = cand[Math.floor(Math.random() * cand.length)];
      recent.push(w.w);
      if (recent.length > 8) { recent.shift(); }
      return w;
    }

    function refresh() {
      cntStreak.textContent = S.streak;
      cntBest.textContent = S.best;
    }

    function next() {
      locked = false;
      cur = pick();
      wordEl.textContent = cur.w;
      ruEl.textContent = cur.ru;
      fb.textContent = ''; fb.className = 'fb';
      nextBtn.style.display = 'none';
      ['der', 'die', 'das'].forEach(function (a) { btns[a].className = 'opt ' + a; });
    }

    function answer(a) {
      if (locked) { return; }
      locked = true;
      var full = cur.a + ' ' + cur.w;
      if (a === cur.a) {
        S.streak++;
        if (S.streak > S.best) { S.best = S.streak; newRecord = true; }
        save(); refresh();
        btns[a].className = 'opt right';
        fb.className = 'fb good';
        fb.textContent = 'Верно: ' + full + (newRecord && S.streak === S.best && S.streak > 1 ? ' · новый рекорд' : '');
        say(full, true);
        setTimeout(function () { if (locked && cur) { next(); } }, 900);
      } else {
        S.streak = 0; newRecord = false;
        save(); refresh();
        btns[a].className = 'opt wrong';
        btns[cur.a].className = 'opt right';
        fb.className = 'fb bad';
        fb.textContent = 'Ошибка, серия сброшена. Правильно: ' + full;
        say(full, true);
        nextBtn.style.display = 'block';
      }
    }

    render(h('div', { class: 'wrap' },
      h('button', { class: 'back', onclick: home }, '< Назад'),
      h('h1', null, 'Стрик артиклей'),
      h('div', { class: 'stats' },
        h('div', { class: 'stat' }, cntStreak, h('span', null, 'Серия')),
        h('div', { class: 'stat' }, cntBest, h('span', null, 'Рекорд'))),
      h('div', { class: 'q' }, h('div', { class: 'p' }, 'Выбери артикль'), wordEl, ruEl, optsEl),
      fb, nextBtn));
    next();
  }

  // ------------------------------------------------------------ сборка предложения

  function splitSentence(s) {
    var m = s.match(/[.?!]+$/);
    var end = m ? m[0] : '';
    var body = s.slice(0, s.length - end.length);
    return { tokens: body.split(' '), end: end };
  }

  function builderPool(n) {
    var src = n ? ALL.filter(function (w) { return w.lv === n; }) : learnedWords();
    return src.filter(function (w) { return splitSentence(w.s).tokens.length >= 4; });
  }

  function builder(n) {
    backFn = n ? function () { level(n); } : home;
    var pool = builderPool(n);
    if (!pool.length) { toast('Нет доступных предложений. Сначала изучи уровень.'); if (n) { level(n); } else { home(); } return; }
    var recent = [];
    var w, parts, chips, placed, finished;
    var box = h('div');

    function pick() {
      var cand = pool.filter(function (x) { return recent.indexOf(x.w) < 0; });
      if (!cand.length) { cand = pool; }
      var x = cand[Math.floor(Math.random() * cand.length)];
      recent.push(x.w);
      if (recent.length > Math.max(1, pool.length - 1)) { recent.shift(); }
      return x;
    }

    function next() {
      w = pick();
      parts = splitSentence(w.s);
      chips = parts.tokens.map(function (t, i) { return { t: t, id: i }; });
      var orig = parts.tokens.join(' ');
      var order = shuffle(chips);
      var tries = 0;
      while (order.map(function (c) { return c.t; }).join(' ') === orig && tries < 20) {
        order = shuffle(chips); tries++;
      }
      chips = order;
      placed = [];
      finished = false;
      draw('');
    }

    function chipText(id) {
      for (var i = 0; i < chips.length; i++) { if (chips[i].id === id) { return chips[i].t; } }
      return '';
    }

    function check() {
      var got = placed.map(chipText).join(' ');
      var want = parts.tokens.join(' ');
      finished = true;
      if (got === want) { S.built++; save(); say(w.s, true); draw('good'); }
      else { draw('bad'); }
    }

    function draw(state) {
      var ansEls = placed.map(function (id) {
        return h('button', { class: 'chip placed', onclick: function () {
          if (finished) { return; }
          placed = placed.filter(function (x) { return x !== id; });
          draw('');
        } }, chipText(id));
      });
      if (parts.end) { ansEls.push(h('span', { class: 'end' }, parts.end)); }

      var left = chips.filter(function (c) { return placed.indexOf(c.id) < 0; }).map(function (c) {
        return h('button', { class: 'chip', onclick: function () {
          if (finished) { return; }
          placed.push(c.id);
          if (placed.length === chips.length) { check(); } else { draw(''); }
        } }, c.t);
      });

      var fb = h('div', { class: 'fb' + (state ? ' ' + state : '') });
      if (state === 'good') { fb.textContent = 'Верно'; }
      if (state === 'bad') { fb.textContent = 'Почти. Правильно: ' + w.s; }

      var controls = [];
      if (finished) {
        controls.push(h('button', { class: 'btn primary', onclick: next }, 'Дальше'));
        controls.push(h('button', { class: 'btn', onclick: function () { say(w.s); } }, 'Озвучить предложение'));
      } else {
        controls.push(h('button', { class: 'btn', onclick: hint }, 'Подсказка'));
        controls.push(h('button', { class: 'btn', onclick: function () { placed = []; draw(''); } }, 'Сбросить'));
      }

      while (box.firstChild) { box.removeChild(box.firstChild); }
      box.appendChild(h('div', null,
        h('div', { class: 'q' },
          h('div', { class: 'p' }, 'Переведи на немецкий, собрав предложение'),
          h('div', { class: 'bigw', style: 'font-size:24px' }, w.sr),
          h('div', { class: 'hint' }, 'Слово: ' + w.a + ' ' + w.w)),
        h('div', { class: 'answer' + (state ? ' ' + state : '') }, ansEls),
        h('div', { class: 'chips' }, left),
        fb, controls));
    }

    function hint() {
      var k = 0;
      while (k < placed.length && chipText(placed[k]) === parts.tokens[k]) { k++; }
      placed = placed.slice(0, k);
      for (var i = 0; i < chips.length; i++) {
        if (placed.indexOf(chips[i].id) < 0 && chips[i].t === parts.tokens[k]) {
          placed.push(chips[i].id);
          break;
        }
      }
      if (placed.length === chips.length) { check(); } else { draw(''); }
    }

    render(h('div', { class: 'wrap' },
      h('button', { class: 'back', onclick: function () { if (n) { level(n); } else { home(); } } }, '< Назад'),
      h('h1', null, 'Собери предложение'),
      h('div', { class: 'sub' }, n ? 'Уровень ' + n : 'Выученные слова'),
      box));
    next();
  }

  home();
})();
