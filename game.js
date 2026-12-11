'use strict';

const byId = id => document.getElementById(id);
const board = byId('board');
const palette = ['#e7c9fb','#fbd3db','#c7ebd7','#ffe5a8','#c9ddfa','#fecfb4','#aee5e5','#f8c6ed','#dceaa9','#e9dbc8','#d2cdfa','#bedfe7','#e6c3ad'];
const storageKey = 'cat-garden-random-v1';
let save = { free: null, daily: {}, history: {} };

function syncSave() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (stored?.daily && stored.history) save = stored;
  } catch {}
}

let size, regions, cats, attempt;
let mode = 'cat';
let stroke;
const cellButtons = [];

function store() {
  if (attempt.kind === 'daily') save.daily[attempt.day] = attempt;
  else save.free = attempt;
  try { localStorage.setItem(storageKey, JSON.stringify(save)); } catch {}
}

function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

function dailySeed(day) {
  return [...day].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0;
}

function makeAttempt(kind, day) {
  const seed = kind === 'daily' ? dailySeed(day) : crypto.getRandomValues(new Uint32Array(1))[0];
  const size = 7 + (seed % 7);
  const { regions } = makePuzzle(size, seed);
  return {
    id: kind === 'daily' ? 'daily-' + day : 'free-' + crypto.getRandomValues(new Uint32Array(2)).join('-'),
    kind, day, size, regions, found: [], hinted: [], marks: [],
    startedAt: Date.now(), complete: false
  };
}

function elapsedSeconds(game, now = Date.now()) {
  return Math.max(0, Math.ceil(((game.finishedAt ?? now) - game.startedAt) / 1000));
}

function scoreFor(size, hints, seconds) {
  const multiplier = seconds == null ? 1 : seconds <= 180 ? 5 : seconds <= 300 ? 3 : seconds <= 600 ? 2 : 1;
  return { points: (size * 10 - hints * 10) * multiplier, multiplier };
}

function tick() {
  if (attempt?.kind !== 'daily' || byId('gameScreen').hidden) return;
  const seconds = elapsedSeconds(attempt);
  byId('timer').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function openGame(game) {
  const solutions = solve(game.regions, game.size);
  if (solutions.length !== 1) {
    byId('startStatus').textContent = '這道題沒有唯一解，無法開啟。';
    return;
  }
  attempt = game;
  size = game.size;
  regions = game.regions;
  [cats] = solutions;
  mode = 'cat';
  stroke = undefined;
  byId('difficulty').textContent = game.kind === 'daily' ? game.day : '隨機關卡';
  byId('levelTitle').textContent = size + ' × ' + size;
  byId('timerMetric').hidden = game.kind !== 'daily';
  byId('startScreen').hidden = true;
  byId('gameScreen').hidden = false;
  byId('goHome').hidden = false;
  board.style.setProperty('--size', size);
  const regionProgress = byId('regionProgress');
  const markers = Array.from({ length: size }, (_, region) => {
    const marker = document.createElement('li');
    marker.style.setProperty('--tile', palette[region]);
    marker.textContent = region + 1;
    return marker;
  });
  regionProgress.replaceChildren(...markers);
  cellButtons.length = 0;
  board.replaceChildren();
  regions.forEach((region, cell) => {
    const button = document.createElement('button');
    button.className = 'cell';
    button.type = 'button';
    button.style.setProperty('--tile', palette[region]);
    button.innerHTML = '<span class="region-number" aria-hidden="true"></span><span class="symbol" aria-hidden="true"></span>';
    button.firstElementChild.textContent = region + 1;
    button.tabIndex = cell === 0 ? 0 : -1;
    button.addEventListener('focus', () => {
      const previous = cellButtons.find(candidate => candidate.tabIndex === 0);
      if (previous) previous.tabIndex = -1;
      button.tabIndex = 0;
    });
    button.addEventListener('click', event => {
      if (mode === 'cat' || event.detail === 0) play(cell, mode);
    });
    button.addEventListener('contextmenu', event => {
      event.preventDefault();
      if (event.pointerType !== 'touch' && !event.sourceCapabilities?.firesTouchEvents && !stroke) play(cell, 'mark');
    });
    button.addEventListener('keydown', event => {
      const next = {
        ArrowUp: cell >= size ? cell - size : cell,
        ArrowDown: cell < size * (size - 1) ? cell + size : cell,
        ArrowLeft: cell % size > 0 ? cell - 1 : cell,
        ArrowRight: cell % size < size - 1 ? cell + 1 : cell
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      cellButtons[next].focus();
    });
    cellButtons.push(button);
    board.append(button);
  });
  render();
  tick();
  byId('levelTitle').focus();
}

function render(message, persist = true) {
  cellButtons.forEach((button, cell) => {
    const found = attempt.found.includes(cell);
    const marked = attempt.marks.includes(cell) || (attempt.complete && !found);
    button.lastElementChild.textContent = found ? '🐱' : marked ? '×' : '';
    button.classList.toggle('given', attempt.hinted.includes(cell));
    button.classList.toggle('marked', marked && !found);
    const state = found ? (attempt.hinted.includes(cell) ? '，已提示的貓咪' : '，已找到貓咪') : marked ? '，已標記空格' : '';
    button.setAttribute('aria-label', '第 ' + (Math.floor(cell / size) + 1) + ' 橫列，第 ' + (cell % size + 1) + ' 直欄，' + '色區 ' + (regions[cell] + 1) + state);
  });
  byId('progress').textContent = attempt.found.length + ' / ' + size;
  const foundRegions = new Set(attempt.found.map(cell => regions[cell]));
  Array.from(byId('regionProgress').children).forEach((marker, region) => {
    const found = foundRegions.has(region);
    marker.classList.toggle('found', found);
    marker.textContent = found ? '✓' : region + 1;
    marker.setAttribute('aria-label', '色區 ' + (region + 1) + (found ? '，已找到' : '，尚未找到'));
  });
  byId('gameScore').textContent = totalPoints().toLocaleString();
  const hintsLeft = 2 - attempt.hinted.length;
  byId('hint').disabled = !hintsLeft || attempt.complete;
  byId('hintLabel').textContent = '提示 (' + hintsLeft + ')';
  byId('reset').hidden = attempt.complete;
  byId('nextFree').hidden = attempt.kind !== 'free';
  byId('catMode').setAttribute('aria-pressed', mode === 'cat');
  byId('markMode').setAttribute('aria-pressed', mode === 'mark');
  board.classList.toggle('marking', mode === 'mark' && !attempt.complete);
  byId('status').textContent = message ?? (attempt.complete ? '所有貓咪都找到了！' : mode === 'cat' ? '點選格子，找出藏起來的貓咪。' : '按住並拖曳可標記多格，從 × 開始拖曳可連續取消。');
  if (persist) store();
}

function setMark(cell, marked) {
  if (attempt.found.includes(cell)) return false;
  const index = attempt.marks.indexOf(cell);
  if (marked === (index >= 0)) return false;
  if (marked) attempt.marks.push(cell);
  else attempt.marks.splice(index, 1);
  return true;
}

board.addEventListener('pointerdown', event => {
  if (!board.classList.contains('marking') || stroke || !event.isPrimary || event.button !== 0) return;
  const button = event.target.closest('.cell');
  const cell = cellButtons.indexOf(button);
  if (cell < 0 || attempt.found.includes(cell)) return;
  event.preventDefault();
  board.setPointerCapture(event.pointerId);
  stroke = {
    id: event.pointerId,
    marked: !attempt.marks.includes(cell),
    x: event.clientX,
    y: event.clientY,
    step: Math.max(1, button.getBoundingClientRect().width / 4)
  };
  if (setMark(cell, stroke.marked)) render();
});

function extendStroke(event) {
  if (stroke?.id !== event.pointerId || !board.classList.contains('marking')) return;
  const dx = event.clientX - stroke.x;
  const dy = event.clientY - stroke.y;
  // Sample between events so a fast sweep still reaches intervening cells.
  const steps = Math.ceil(Math.hypot(dx, dy) / stroke.step);
  let changed = false;
  for (let step = 1; step <= steps; step++) {
    const hit = document.elementFromPoint(stroke.x + dx * step / steps, stroke.y + dy * step / steps);
    const cell = cellButtons.indexOf(hit?.closest('.cell'));
    if (cell >= 0 && setMark(cell, stroke.marked)) changed = true;
  }
  stroke.x = event.clientX;
  stroke.y = event.clientY;
  if (changed) render();
}

function endStroke(event) {
  if (stroke?.id === event.pointerId) stroke = undefined;
}

board.addEventListener('pointermove', extendStroke);
board.addEventListener('pointerup', event => {
  extendStroke(event);
  endStroke(event);
});
board.addEventListener('pointercancel', endStroke);
board.addEventListener('lostpointercapture', endStroke);

function reveal(cell, message) {
  attempt.marks = attempt.marks.filter(mark => mark !== cell);
  attempt.found.push(cell);
  attempt.complete = attempt.found.length === size;
  if (attempt.complete) {
    attempt.finishedAt = Date.now();
    const seconds = attempt.kind === 'daily' ? elapsedSeconds(attempt) : null;
    const score = scoreFor(size, attempt.hinted.length, seconds);
    save.history[attempt.id] = {
      kind: attempt.kind, day: attempt.day, size, hints: attempt.hinted.length, seconds,
      finishedAt: attempt.finishedAt, ...score
    };
    tick();
  }
  render(attempt.complete ? undefined : message);
  if (attempt.complete) showResult();
}

function describeMistake(cell) {
  const row = Math.floor(cell / size);
  const column = cell % size;
  for (const other of attempt.found) {
    const otherRow = Math.floor(other / size);
    const otherColumn = other % size;
    const position = '第 ' + (otherRow + 1) + ' 列第 ' + (otherColumn + 1) + ' 欄的貓咪';
    if (row === otherRow) return '這一橫列已有貓咪。';
    if (column === otherColumn) return '這一直欄已有貓咪。';
    if (Math.abs(row - otherRow) === 1 && Math.abs(column - otherColumn) === 1) {
      return '這格與' + position + '斜角相鄰。';
    }
    if (regions[cell] === regions[other]) return '這個色區已有貓咪。';
  }
  return '在這格放貓後，剩下的格子無法同時滿足三條規則。';
}

function play(cell, action) {
  if (attempt.complete || attempt.found.includes(cell)) return;
  if (action === 'mark') {
    setMark(cell, !attempt.marks.includes(cell));
    render();
    return;
  }
  if (cats.includes(cell)) {
    reveal(cell, '找到一隻貓咪！');
    return;
  }
  setMark(cell, true);
  const button = cellButtons[cell];
  button.classList.add('mistake');
  setTimeout(() => button.classList.remove('mistake'), 450);
  render(describeMistake(cell));
}

function restart() {
  if (attempt.complete) return;
  attempt.found = [...attempt.hinted];
  attempt.marks = [];
  mode = 'cat';
  render();
}

function showResult() {
  byId('resultTitle').textContent = '找到所有貓咪了！';
  const record = save.history[attempt.id];
  const daily = attempt.kind === 'daily';
  byId('resultText').textContent = '本關獲得 ' + record.points + ' 分' +
    (daily ? '（計時倍率 ×' + record.multiplier + '）' : '') + '。';
  byId('resultAction').textContent = daily ? '返回首頁' : '再玩一關';
  byId('resultAction').onclick = () => {
    byId('resultDialog').close();
    if (daily) showHome();
    else start('free', true);
  };
  byId('resultDialog').showModal();
}

function totalPoints() {
  return Object.values(save.history).reduce((sum, record) => sum + record.points, 0);
}

function showHome() {
  syncSave();
  byId('startScreen').hidden = false;
  byId('gameScreen').hidden = true;
  byId('goHome').hidden = true;
  byId('startStatus').textContent = '';
  byId('freePlay').textContent = save.free && !save.free.complete ? '繼續自由遊玩' : '自由遊玩';
  const today = save.daily[dateKey()];
  byId('dailyState').textContent = today?.complete ? '今日關卡已完成，可查看結果。' : today ? '今日關卡已開始，可繼續挑戰。' : '今日關卡尚未開始。';
  const records = Object.values(save.history).sort((a, b) => b.finishedAt - a.finishedAt);
  const total = totalPoints();
  byId('totals').textContent = '累積完成 ' + records.length + ' 關 · 總分 ' + total;
  byId('emptyHistory').hidden = records.length > 0;
  const history = byId('history');
  history.replaceChildren();
  for (const record of records) {
    const row = document.createElement('li');
    const label = document.createElement('span');
    const score = document.createElement('strong');
    label.textContent = (record.day ?? dateKey(new Date(record.finishedAt))) + ' · ' +
      (record.kind === 'daily' ? '每日計時' : '自由遊玩') + ' · ' + record.size + ' × ' + record.size +
      ' · 提示 ' + record.hints + ' 次' + (record.seconds == null ? '' : ' · ' + record.seconds + ' 秒');
    score.textContent = record.points + ' 分';
    row.append(label, score);
    history.append(row);
  }
  byId('startTitle').focus();
}

function start(kind, fresh = false) {
  syncSave();
  const today = dateKey();
  const game = kind === 'daily'
    ? (save.daily[today] ??= makeAttempt(kind, today))
    : (!fresh && save.free && !save.free.complete ? save.free : (save.free = makeAttempt(kind)));
  openGame(game);
}

byId('goHome').onclick = showHome;
byId('freePlay').onclick = () => start('free');
byId('dailyPlay').onclick = () => start('daily');
byId('nextFree').onclick = () => start('free', true);
byId('reset').onclick = restart;
byId('catMode').onclick = () => { if (attempt) { mode = 'cat'; render(); } };
byId('markMode').onclick = () => { if (attempt) { mode = 'mark'; render(); } };
byId('hint').onclick = () => {
  if (!attempt || attempt.complete || attempt.hinted.length >= 2) return;
  const remaining = cats.filter(cell => !attempt.found.includes(cell));
  const cell = remaining[Math.floor(Math.random() * remaining.length)];
  attempt.hinted.push(cell);
  reveal(cell, '提示已幫你找到一隻貓咪。');
};
window.addEventListener('storage', event => {
  if (event.key !== storageKey) return;
  if (byId('gameScreen').hidden) {
    showHome();
    return;
  }
  syncSave();
  const updated = attempt.kind === 'daily' ? save.daily[attempt.day] : save.free;
  if (updated?.id !== attempt.id) return;
  attempt = updated;
  render(undefined, false);
  tick();
});
setInterval(tick, 250);
showHome();
