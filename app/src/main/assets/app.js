(function () {
  'use strict';

  var KEY = 'deutscha2_v1';
  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');

  // ------------------------------------------------------------ данные и состояние

  var ALL = [];
  LEVELS.forEach(function (L, i) {
    L.words.forEach(function (w) {
      ALL.push({ lv: i + 1, a: w.a, w: w.w, ru: w.ru, s: w.s, sr: w.sr });
    });
  });
  function wkey(w) { return w.lv + '|' + w.w; }
  function isNoun(w) { return w.a === 'der' || w.a === 'die' || w.a === 'das'; }
  function full(w) { return isNoun(w) ? w.a + ' ' + w.w : w.w; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function load() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') { o = {}; }
    var def = { start: todayStr(), learned: {}, passed: {}, streak: 0, best: 0, sound: true, built: 0, openAll: false };
    for (var k in def) { if (o[k] === undefined) { o[k] = def[k]; } }
    // перенос со старой версии: целый уровень "изучен" -> все слова выучены
    if (o.studied) {
      ALL.forEach(function (w) { if (o.studied[w.lv]) { o.learned[wkey(w)] = true; } });
      delete o.studied;
    }
    // новый набор слов (v2): старый прогресс не подходит
    if (o.v !== 2) {
      o.v = 2; o.learned = {}; o.passed = {}; o.streak = 0; o.best = 0;
    }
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

  function untilMidnight() {
    var n = new Date();
    var m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    var ms = m - n;
    if (ms < 3600000) { return Math.max(1, Math.ceil(ms / 60000)) + ' мин'; }
    return Math.ceil(ms / 3600000) + 'ч';
  }

  function levelWords(n) { return ALL.filter(function (w) { return w.lv === n; }); }
  function learnedCount(n) {
    return levelWords(n).filter(function (w) { return S.learned[wkey(w)]; }).length;
  }
  function learnedWords() { return ALL.filter(function (w) { return S.learned[wkey(w)]; }); }

  function levelStatus(n) {
    if (n === 1 || S.openAll) { return { open: true }; }
    var wait = n - (dayIndex() + 1);
    if (!S.passed[n - 1]) { return { open: false, wait: wait, reason: 'Сдай тест дня ' + (n - 1) }; }
    if (wait > 0) {
      return { open: false, wait: wait,
        reason: 'Откроется через ' + (wait === 1 ? untilMidnight() : wait + ' дн.') };
    }
    return { open: true };
  }

  /** Первый открытый уровень, тест которого ещё не сдан. */
  function currentLevel() {
    for (var n = 1; n <= LEVELS.length; n++) {
      if (!S.passed[n] && levelStatus(n).open) { return n; }
    }
    return LEVELS.length;
  }

  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) { return one; }
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) { return few; }
    return many;
  }

  // ------------------------------------------------------------ значки (SVG, без эмодзи)

  var ICON = {
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M9 20h6M10 17h4"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 4 5 5 9-1 4-5 4-5 9M17 3c0 5-4 5-5 9 1 4 5 4 5 9"/>',
    speaker: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/>',
    briefcase: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>',
    building: '<path d="M6 21V4h9v17M15 9h4v12M9 8h3M9 12h3M9 16h3M3 21h18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    leaf: '<path d="M5 19C5 9 11 5 20 5c0 9-4 15-13 15M5 19c3-5 6-8 10-10"/>',
    house: '<path d="M3 11l9-7 9 7M6 10v10h12V10M10 20v-6h4v6"/>',
    cart: '<path d="M3 4h3l2 11h10l2-8H7M10 20h.01M17 20h.01"/>',
    train: '<path d="M7 3h10a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM5 11h14M8 21l2-3M16 21l-2-3"/>',
    heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',
    sun: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z"/>'
  };
  var COIN_ICONS = ['star', 'briefcase', 'building', 'crown', 'book', 'house', 'cart', 'train', 'heart', 'sun', 'leaf'];
  var COIN_COLORS = [
    ['#ffd45a', '#f0a81c'], ['#ffb057', '#ee7d12'], ['#6fb3ff', '#2f7be0'], ['#7bdc83', '#2fae4a'],
    ['#b79bff', '#7a56e0'], ['#5fd8cf', '#1fa89f'], ['#ff9bb5', '#e0507a']
  ];

  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'ic');
    s.innerHTML = ICON[name];
    return s;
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

  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }
  function render(node) { clear(app); app.appendChild(node); }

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
  var redraw = null;
  var lastWide = null;
  window.appBack = function () {
    if (backFn) { var f = backFn; f(); return true; }
    return false;
  };
  function isWide() { return window.innerWidth >= 900; }
  window.addEventListener('resize', function () {
    var w = isWide();
    if (lastWide !== null && w !== lastWide && redraw) { lastWide = w; redraw(); }
    lastWide = w;
  });
  lastWide = isWide();

  var KIND_LABEL = { verb: 'глагол', adj: 'прил.', adv: 'нареч.' };
  function artSpan(a) { return h('span', { class: 'art ' + a }, KIND_LABEL[a] || a); }

  // ------------------------------------------------------------ каркас с вкладками

  var TABS = [
    { id: 'map', label: 'Карта', icon: 'map', go: function () { screenMap(); } },
    { id: 'streak', label: 'Стрик', icon: 'flame', go: function () { screenStreak(); } },
    { id: 'learned', label: 'Выучено', icon: 'check', go: function () { screenLearned(); } }
  ];

  function tabsBar(active) {
    return h('nav', { class: 'tabs' }, TABS.map(function (t) {
      var label = t.id === 'learned' ? 'Выучено (' + learnedWords().length + ')' : t.label;
      return h('button', { class: 'tab' + (t.id === active ? ' on' : ''), onclick: t.go },
        icon(t.icon), h('span', null, label));
    }));
  }

  /** hideTabs: без нижних вкладок; noAnim: без анимации входа экрана. */
  function shell(content, active, hideTabs, noAnim) {
    if (content.classList) { content.classList.add('sin'); }
    var main = h('main', { class: 'main' }, content);
    render(h('div', { class: 'shell' + (noAnim ? ' noanim' : '') }, main, hideTabs ? null : tabsBar(active)));
    return main;
  }

  // ------------------------------------------------------------ карта

  var selDay = null;
  var leftScroll = 0;

  function connector(fromRight, done) {
    var color = done ? '#ecd79b' : '#d3d8e4';
    var d = fromRight ? 'M 97 0 C 97 22, 33 8, 33 30' : 'M 33 0 C 33 22, 97 8, 97 30';
    var wrap = h('div', { class: 'conn' });
    wrap.innerHTML = '<svg width="150" height="30" viewBox="0 0 150 30"><path d="' + d +
      '" fill="none" stroke="' + color + '" stroke-width="3" stroke-dasharray="7 7" stroke-linecap="round"/></svg>';
    return wrap;
  }

  function mapNode(n, cur, onPick) {
    var st = levelStatus(n);
    var title = LEVELS[n - 1].title;
    var done = !!S.passed[n];
    var isCur = st.open && n === cur && !done;
    var col = COIN_COLORS[(n - 1) % COIN_COLORS.length];
    var coin = h('div', { class: 'coin' + (st.open ? '' : ' locked') + (isCur ? ' cur' : '') },
      icon(st.open ? COIN_ICONS[(n - 1) % COIN_ICONS.length] : 'lock'));
    if (st.open) { coin.style.background = 'linear-gradient(160deg,' + col[0] + ',' + col[1] + ')'; }
    if (done) { coin.appendChild(h('div', { class: 'badge' }, icon('check'))); }
    var lc = learnedCount(n);
    if (isCur) { coin.appendChild(h('div', { class: 'prog' }, lc + '/10')); }

    var nd = h('div', { class: 'nd' }, 'ДЕНЬ ' + pad(n));
    var lines = [];
    if (!st.open) {
      if (st.wait === 1 && S.passed[n - 1]) {
        nd.appendChild(h('span', { class: 'chip-s' }, 'Завтра', icon('hourglass')));
      }
      lines.push(h('div', { class: 'ns' }, st.reason));
      lines.push(h('div', { class: 'ns' }, title + ' \u2022 10 слов'));
    } else if (isCur) {
      var today = n === dayIndex() + 1;
      lines.push(h('div', { class: 'ns' }, title + ' - ', h('b', null, today ? 'СЕГОДНЯ' : 'ПРОДОЛЖИ')));
      lines.push(h('div', { class: 'ns' }, '10 слов'));
    } else {
      lines.push(h('div', { class: 'ns' }, title + ' \u2022 ' + lc + '/10'));
    }
    var row = h('div', {
      class: 'node ' + (n % 2 ? 'l' : 'r') + (selDay === n ? ' sel' : ''),
      onclick: function () { if (st.open) { onPick(n); } else { toast(st.reason); } }
    }, coin, h('div', null, nd, lines));
    return row;
  }

  function mapList(onPick) {
    var cur = currentLevel();
    var list = h('div', { class: 'list' });
    for (var n = 1; n <= LEVELS.length; n++) {
      list.appendChild(mapNode(n, cur, onPick));
      if (n < LEVELS.length) { list.appendChild(connector(n % 2 === 0, !!S.passed[n])); }
    }
    return list;
  }

  // ------------------------------------------------------------ настройки

  function toggleRow(title, sub, on, onChange) {
    var sw = h('button', { class: 'sw' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: function () { onChange(!on); } },
      h('span', { class: 'knob' }));
    return h('div', { class: 'setrow' }, h('div', { class: 'st' }, h('b', null, title), h('div', { class: 'ss' }, sub)), sw);
  }

  function screenSettings() {
    redraw = screenSettings;
    backFn = screenMap;
    var resetBtn = h('button', { class: 'btn danger', onclick: function () {
      if (!resetBtn.armed) {
        resetBtn.armed = true;
        resetBtn.textContent = 'Точно сбросить? Нажми ещё раз';
        return;
      }
      S.learned = {}; S.passed = {}; S.streak = 0; S.best = 0; S.built = 0; S.start = todayStr();
      selDay = null; modeLearn = false;
      save();
      screenMap();
      toast('Прогресс сброшен');
    } }, 'Сбросить прогресс');

    shell(h('div', { class: 'col' },
      h('button', { class: 'back', onclick: screenMap }, '< К карте'),
      h('div', { class: 'title' }, 'Настройки'),
      toggleRow('Открыть все уровни', 'Любой кружок на карте можно открыть без теста и ожидания', !!S.openAll,
        function (v) { S.openAll = v; save(); screenSettings(); }),
      toggleRow('Озвучка ответов', 'Произносить слово после ответа в тестах', !!S.sound,
        function (v) { S.sound = v; save(); screenSettings(); }),
      h('div', { class: 'setrow' }, h('div', { class: 'st' }, h('b', null, 'Прогресс'),
        h('div', { class: 'ss' }, 'Пройдено дней: ' + Object.keys(S.passed).length + ' из ' + LEVELS.length +
          ', выучено слов: ' + learnedWords().length))),
      resetBtn), 'map');
  }

  function mapHeader() {
    return h('div', null,
      h('div', { class: 'hrow' },
        h('div', { class: 'title' }, 'Немецкий A2'),
        h('button', { class: 'gearbtn', 'aria-label': 'Настройки', onclick: function () { screenSettings(); } }, icon('gear'))),
      h('div', { class: 'rule' }, 'Каждый день \u2014 10 новых слов'),
      h('button', { class: 'pill', onclick: function () { builder(null); } }, icon('book'), 'Собери предложение'));
  }

  function screenMap(noAnim) {
    redraw = screenMap;
    backFn = null;
    if (selDay === null || !levelStatus(selDay).open) { selDay = currentLevel(); }

    if (!isWide()) {
      shell(h('div', { class: 'col' }, mapHeader(), mapList(function (n) { modeLearn = false; selDay = n; screenDay(n); })), 'map');
      return;
    }

    var prev = document.querySelector('.mapsplit .left');
    if (prev) { leftScroll = prev.scrollTop; }
    var detail = h('div', { class: 'detail' });
    var left = h('div', { class: 'left' }, h('div', { class: 'col' }, mapHeader(),
      mapList(function (n) {
        modeLearn = false;
        selDay = n;
        var l = document.querySelector('.mapsplit .left');
        if (l) { leftScroll = l.scrollTop; }
        screenMap(true);
      })));
    var box = dayBox(selDay);
    detail.appendChild(h('div', { class: 'col' }, box));
    shell(h('div', { class: 'mapsplit' }, left, detail), 'map', false, noAnim === true);
    left.scrollTop = leftScroll;
    box.draw();
  }

  // ------------------------------------------------------------ день

  var modeLearn = false;     // true: показаны слова дня, внизу кнопка "Выучил"
  var curDraw = null;

  function goDay(n, learn) {
    modeLearn = !!learn;
    selDay = n;
    if (isWide()) { screenMap(true); } else { screenDay(n); }
  }

  function wordCard(w, i) {
    return h('div', { class: 'card pop', style: '--i:' + i },
      h('div', { class: 'ct' },
        artSpan(w.a),
        h('span', { class: 'de' }, w.w),
        h('button', { class: 'icobtn', onclick: function () { say(full(w)); } }, icon('speaker'), 'Слово')),
      h('div', { class: 'ru' }, w.ru),
      h('div', { class: 'ex' }, w.s),
      h('div', { class: 'exru' }, w.sr),
      h('button', { class: 'icobtn', onclick: function () { say(w.s); } }, icon('speaker'), 'Фраза'));
  }

  /** Контейнер дня; box.draw() перерисовывает его, не сбрасывая прокрутку. */
  function dayBox(n) {
    var box = h('div');
    box.draw = function () {
      var scroller = null;
      var el = box;
      while (el && el !== document.body) {
        if (el.classList && (el.classList.contains('main') || el.classList.contains('detail'))) { scroller = el; break; }
        el = el.parentNode;
      }
      var st = scroller ? scroller.scrollTop : 0;
      curDraw = box.draw;
      clear(box);
      box.appendChild(dayContent(n, box.draw));
      if (scroller) { scroller.scrollTop = modeLearn ? 0 : st; }
      var lbl = document.querySelector('.tab:nth-child(3) span');
      if (lbl) { lbl.textContent = 'Выучено (' + learnedWords().length + ')'; }
      if (modeLearn) {
        backFn = function () { modeLearn = false; box.draw(); };
      } else {
        backFn = isWide() ? null : screenMap;
      }
    };
    return box;
  }

  function dayContent(n, redrawDay) {
    var L = LEVELS[n - 1];
    var passed = !!S.passed[n];
    var words = levelWords(n);

    if (modeLearn) {
      return h('div', { class: 'in' },
        h('button', { class: 'back', onclick: function () { modeLearn = false; redrawDay(); } }, '< Назад'),
        h('div', { class: 'dh' },
          h('div', { class: 'title' }, 'День ' + pad(n) + ' \u2022 ' + L.title),
          h('div', { class: 'ns' }, '10 слов')),
        words.map(function (w, i) { return wordCard(w, i); }),
        h('button', { class: 'btn good pulse', onclick: function () { startTest(n); } }, 'Выучил'),
        h('div', { class: 'small' }, 'Дальше тест: артикли и переводы всех слов. Уровень засчитывается, только если нет ни одной ошибки.'));
    }

    return h('div', { class: 'in' },
      isWide() ? null : h('button', { class: 'back', onclick: screenMap }, '< К карте'),
      h('div', { class: 'dh' },
        h('div', { class: 'title' }, 'День ' + pad(n) + ' \u2022 ' + L.title),
        h('div', { class: 'ns' }, passed ? 'Пройден' : 'Новый')),
      h('div', { class: 'bar' }, h('i', { style: 'width:' + (passed ? 100 : 0) + '%' })),
      h('div', { class: 'intro' },
        h('div', { class: 'big10' }, '10'),
        h('div', null, h('b', null, 'новых слов'), h('div', { class: 'ns' }, 'Тема: ' + L.title))),
      h('div', { class: 'steps' },
        h('div', null, h('span', null, '1'), 'Нажми \u00abУчить\u00bb и прочитай слова с примерами'),
        h('div', null, h('span', null, '2'), 'Нажми \u00abВыучил\u00bb внизу'),
        h('div', null, h('span', null, '3'), 'Пройди тест без ошибок, и день засчитан')),
      passed ? h('div', { class: 'note' }, 'Тест пройден без ошибок') : null,
      h('button', { class: 'btn primary' + (passed ? '' : ' pulse'), onclick: function () { modeLearn = true; redrawDay(); } },
        passed ? 'Повторить слова' : 'Учить'),
      passed ? h('button', { class: 'btn', onclick: function () { startTest(n); } }, 'Пройти тест ещё раз') : null,
      passed ? h('button', { class: 'btn', onclick: function () { builder(n); } }, 'Собрать предложения дня') : null);
  }

  function screenDay(n) {
    redraw = function () { if (isWide()) { screenMap(true); } else { screenDay(n); } };
    selDay = n;
    var box = dayBox(n);
    shell(h('div', { class: 'col' }, box), 'map');
    box.draw();
  }

  // ------------------------------------------------------------ тест дня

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
    var correct = full(w);
    if (type === 'art') {
      return {
        word: w, prompt: 'Какой артикль у этого слова?', big: '___ ' + w.w, sub: w.ru, three: true,
        options: ['der', 'die', 'das'].map(function (a) { return { label: a, ok: a === w.a, cls: a }; }),
        fb: correct, say: correct
      };
    }
    var first = function (r) { return r.split(/[ ,(]/)[0]; };
    var kind = function (x) { return isNoun(x) ? 'n' : x.a; };
    var all = ALL.filter(function (x) { return x.w !== w.w && first(x.ru) !== first(w.ru); });
    var same = all.filter(function (x) { return kind(x) === kind(w); });
    var others = shuffle(same.length >= 6 ? same : all);
    var d1 = uniqueBy(others, function (x) { return x.ru; }, 3, w.ru);
    return {
      word: w, prompt: 'Что значит это слово?', big: correct, sub: '', three: false,
      options: shuffle([{ label: w.ru, ok: true }].concat(d1.map(function (x) { return { label: x.ru, ok: false }; }))),
      fb: correct + ' = ' + w.ru, say: correct
    };
  }

  /** Тест дня: перевод каждого из 10 слов и артикль у существительных. */
  function makeTest(n) {
    var own = levelWords(n);
    var qs = own.filter(isNoun).map(function (w) { return mkQ(w, 'art'); })
      .concat(own.map(function (w) { return mkQ(w, 'tr'); }));
    return shuffle(qs);
  }

  function confetti() {
    var wrap = h('div', { class: 'confetti' });
    var colors = ['#ffd45a', '#ff7a8a', '#5fd8cf', '#6fb3ff', '#7bdc83', '#b79bff'];
    for (var i = 0; i < 36; i++) {
      var p = h('i');
      p.style.left = (Math.random() * 100) + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.6) + 's';
      p.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { if (wrap.parentNode) { wrap.parentNode.removeChild(wrap); } }, 3600);
  }

  function startTest(n) {
    var qs = makeTest(n);
    var i = 0, errors = 0;
    var missed = [];
    var exit = function () { goDay(n, false); };
    backFn = exit;
    redraw = null;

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
          if (o.ok) { b.className = 'opt right'; fb.className = 'fb good'; fb.textContent = 'Верно'; }
          else {
            errors++;
            if (missed.indexOf(q.word) < 0) { missed.push(q.word); }
            b.className = 'opt wrong'; fb.className = 'fb bad'; fb.textContent = 'Правильно: ' + q.fb;
            optEls.forEach(function (el, idx) { if (q.options[idx].ok) { el.className = 'opt right'; } });
            errCnt.textContent = 'Ошибок: ' + errors;
          }
          say(q.say, true);
          nextBtn.style.display = 'block';
        } }, o.label);
        return b;
      });
      var errCnt = h('span', { class: 'err' }, 'Ошибок: ' + errors);
      shell(h('div', null,
        h('div', { class: 'top' }, 'ТЕСТ ДНЯ ' + pad(n)),
        h('div', { class: 'col' },
          h('div', { class: 'progress' }, h('span', null, 'Вопрос ' + (i + 1) + ' из ' + qs.length), errCnt),
          h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.round(i / qs.length * 100) + '%' })),
          h('div', { class: 'q slide' },
            h('div', { class: 'p' }, q.prompt),
            h('div', { class: 'bigw' }, q.big),
            q.sub ? h('div', { class: 'hint' }, '(' + q.sub + ')') : null,
            h('div', { class: 'opts' + (q.three ? ' three' : '') }, optEls)),
          fb, nextBtn,
          h('button', { class: 'back', onclick: exit }, 'Выйти из теста'))), 'map', true);
    }

    function finish() {
      var pass = errors === 0;
      if (pass) {
        S.passed[n] = true;
        levelWords(n).forEach(function (w) { S.learned[wkey(w)] = true; });
        save();
        confetti();
      }
      var msg;
      if (pass) {
        if (n >= LEVELS.length) { msg = 'Все дни пройдены. Отличная работа!'; }
        else if (levelStatus(n + 1).open) { msg = 'День ' + (n + 1) + ' уже открыт.'; }
        else { msg = 'День ' + (n + 1) + ' откроется завтра.'; }
      } else {
        msg = 'Для зачёта нужен тест без единой ошибки. Повтори эти слова:';
      }
      shell(h('div', { class: 'col' },
        h('div', { class: 'result' },
          h('div', { class: 'ns' }, pass ? 'День пройден' : 'Есть ошибки'),
          h('div', { class: 'score' + (pass ? ' win' : '') }, (qs.length - errors) + ' / ' + qs.length),
          h('p', null, msg),
          pass ? null : h('div', { class: 'miss' }, missed.map(function (w) {
            return h('div', { class: 'mw' }, artSpan(w.a), h('b', null, w.w), ' \u2014 ' + w.ru);
          }))),
        h('button', { class: 'btn primary', onclick: function () { selDay = null; modeLearn = false; screenMap(); } }, 'К карте'),
        pass ? null : h('button', { class: 'btn good', onclick: function () { startTest(n); } }, 'Пройти тест ещё раз'),
        pass ? null : h('button', { class: 'btn', onclick: function () { goDay(n, true); } }, 'Учить слова')), 'map', true);
    }

    showQ();
  }

  // ------------------------------------------------------------ стрик артиклей

  function screenStreak() {
    redraw = screenStreak;
    backFn = screenMap;
    var pool = learnedWords().filter(isNoun);
    if (!pool.length) {
      shell(h('div', null, h('div', { class: 'top' }, 'ТЕСТ АРТИКЛЕЙ'),
        h('div', { class: 'col' }, h('div', { class: 'empty' },
          'Здесь только выученные существительные. Пройди тест любого дня без ошибок, и слова появятся здесь.'),
        h('button', { class: 'btn primary', onclick: screenMap }, 'К карте'))), 'streak');
      return;
    }
    var recent = [];
    var cur = null, locked = false, timer = null;

    var cntStreak = h('b', null, S.streak);
    var cntBest = h('b', null, S.best);
    var wordEl = h('div', { class: 'bigw' });
    var ruEl = h('div', { class: 'hint' });
    var fb = h('div', { class: 'fb' });
    var nextBtn = h('button', { class: 'btn primary', style: 'display:none', onclick: function () { next(); } }, 'Дальше');
    var btns = {};
    var optsEl = h('div', { class: 'opts three' });
    ['der', 'die', 'das'].forEach(function (a) {
      btns[a] = h('button', { class: 'opt ' + a, onclick: function () { answer(a); } }, a);
      optsEl.appendChild(btns[a]);
    });

    function pick() {
      var cand = pool.filter(function (w) { return recent.indexOf(wkey(w)) < 0; });
      if (!cand.length) { cand = pool; }
      var w = cand[Math.floor(Math.random() * cand.length)];
      recent.push(wkey(w));
      if (recent.length > Math.min(8, pool.length - 1)) { recent.shift(); }
      return w;
    }

    function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    function refresh() {
      cntStreak.textContent = S.streak; cntBest.textContent = S.best;
      bump(cntStreak);
    }

    function next() {
      clearTimeout(timer);
      locked = false;
      cur = pick();
      wordEl.textContent = cur.w;
      ruEl.textContent = '(' + cur.ru + ')';
      fb.textContent = ''; fb.className = 'fb';
      nextBtn.style.display = 'none';
      ['der', 'die', 'das'].forEach(function (a) { btns[a].className = 'opt ' + a; });
    }

    function answer(a) {
      if (locked) { return; }
      locked = true;
      var fullW = cur.a + ' ' + cur.w;
      if (a === cur.a) {
        var wasBest = S.streak >= S.best;
        S.streak++;
        var rec = S.streak > S.best;
        if (rec) { S.best = S.streak; }
        save(); refresh();
        btns[a].className = 'opt right';
        fb.className = 'fb good';
        fb.textContent = 'Верно: ' + fullW + (rec && S.streak > 1 && wasBest ? ' \u2022 новый рекорд' : '');
        say(fullW, true);
        timer = setTimeout(next, 900);
      } else {
        S.streak = 0;
        save(); refresh();
        btns[a].className = 'opt wrong';
        btns[cur.a].className = 'opt right';
        fb.className = 'fb bad';
        fb.textContent = 'Ошибка, серия сброшена. Правильно: ' + fullW;
        say(fullW, true);
        nextBtn.style.display = 'block';
      }
    }

    var main = shell(h('div', null,
      h('div', { class: 'top' }, 'ТЕСТ АРТИКЛЕЙ'),
      h('div', { class: 'col' },
        h('div', { class: 'stats' },
          h('span', { class: 'fl' }, icon('flame'), h('span', { style: 'color:var(--txt)' }, 'Стрик: ', cntStreak)),
          h('span', { class: 'sep' }),
          h('span', { class: 'tr' }, icon('trophy'), h('span', { style: 'color:var(--txt)' }, 'Лучший: ', cntBest))),
        h('div', { class: 'q' }, wordEl, ruEl, optsEl),
        fb, nextBtn,
        h('div', { class: 'small' }, 'Ошибка = сброс в 0'))), 'streak');
    void main;
    next();
  }

  // ------------------------------------------------------------ выучено

  var filterArt = 'all';

  function screenLearned() {
    redraw = screenLearned;
    backFn = screenMap;
    var lw = learnedWords();
    var counts = { der: 0, die: 0, das: 0, other: 0 };
    lw.forEach(function (w) { counts[isNoun(w) ? w.a : 'other']++; });

    var chips = [['all', 'Все (' + lw.length + ')'], ['der', 'der (' + counts.der + ')'],
      ['die', 'die (' + counts.die + ')'], ['das', 'das (' + counts.das + ')'],
      ['other', 'глаголы и др. (' + counts.other + ')']].map(function (c) {
      return h('button', { class: 'fchip' + (filterArt === c[0] ? ' on' : ''), onclick: function () {
        filterArt = c[0]; screenLearned();
      } }, c[1]);
    });

    var groups = [];
    for (var n = LEVELS.length; n >= 1; n--) {
      var ws = lw.filter(function (w) { return w.lv === n && (filterArt === 'all' || (filterArt === 'other' ? !isNoun(w) : w.a === filterArt)); });
      if (!ws.length) { continue; }
      groups.push(h('div', { class: 'gh' }, 'ДЕНЬ ' + n + ' (' + learnedCount(n) + '/10)'));
      groups.push(h('div', { class: 'rows' }, ws.map(function (w) {
        return h('div', { class: 'rw', onclick: function () { say(full(w)); } },
          artSpan(w.a), h('span', { class: 't' }, h('b', null, w.w), ' \u2014 ' + w.ru),
          h('span', { class: 'ck' }, icon('check')));
      })));
    }

    shell(h('div', { class: 'col' },
      h('div', { class: 'title' }, 'ВЫУЧЕНО: ' + lw.length + ' ' + plural(lw.length, 'слово', 'слова', 'слов')),
      h('div', { class: 'stats', style: 'justify-content:flex-start' },
        h('span', { class: 'fl' }, icon('flame'), h('span', { style: 'color:var(--txt)' }, 'Лучший стрик: ' + S.best)),
        h('span', { class: 'sep' }),
        h('span', { style: 'color:var(--txt)' }, 'Всего слов: ' + ALL.length + ' (A2)')),
      h('div', { class: 'fchips' }, chips),
      lw.length ? groups : h('div', { class: 'empty' }, 'Пока нет выученных слов. Пройди тест любого дня без ошибок, и слова появятся здесь.')),
      'learned');
  }

  // ------------------------------------------------------------ сборка предложения

  function splitSentence(s) {
    var m = s.match(/[.?!]+$/);
    var end = m ? m[0] : '';
    var body = s.slice(0, s.length - end.length);
    return { tokens: body.split(' '), end: end };
  }

  function builderPool(n) {
    var src = n ? levelWords(n) : learnedWords();
    return src.filter(function (w) { return splitSentence(w.s).tokens.length >= 4; });
  }

  function builder(n) {
    var exit = function () {
      if (n && !isWide()) { screenDay(n); } else { screenMap(); }
    };
    var pool = builderPool(n);
    if (!pool.length) {
      toast('Нет доступных предложений. Сначала отметь слова выученными.');
      return;
    }
    backFn = exit;
    redraw = null;
    var recent = [];
    var w, parts, chips, placed, finished;
    var box = h('div');

    function pick() {
      var cand = pool.filter(function (x) { return recent.indexOf(wkey(x)) < 0; });
      if (!cand.length) { cand = pool; }
      var x = cand[Math.floor(Math.random() * cand.length)];
      recent.push(wkey(x));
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

      clear(box);
      box.appendChild(h('div', null,
        h('div', { class: 'q' },
          h('div', { class: 'p' }, 'Собери предложение по-немецки'),
          h('div', { class: 'bigw', style: 'font-size:1.5rem' }, w.sr),
          h('div', { class: 'hint' }, 'Слово: ' + full(w))),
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

    shell(h('div', null,
      h('div', { class: 'top' }, n ? 'ПРЕДЛОЖЕНИЯ ДНЯ ' + pad(n) : 'СОБЕРИ ПРЕДЛОЖЕНИЕ'),
      h('div', { class: 'col' }, box,
        h('button', { class: 'back', onclick: exit }, 'Выйти'))), 'map', true);
    next();
  }

  screenMap();
})();
