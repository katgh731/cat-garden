'use strict';

const byId = id => document.getElementById(id);
const board = byId('board');
const palette = ['#e7c9fb','#fbd3db','#c7ebd7','#ffe5a8','#c9ddfa','#fecfb4','#aee5e5','#f8c6ed','#dceaa9'];
const names = ['薰衣草紫','玫瑰粉','薄荷綠','蜂蜜黃','晴空藍','蜜桃橘','湖水青','蘭花粉','嫩芽綠'];
const tiers = ['入門','進階','挑戰'];
const storageKey = 'cat-garden-v1';
let save = { current: [0, 0], puzzles: {} };
try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (stored && Array.isArray(stored.current) && stored.puzzles) save = stored;
} catch {}

let tier, index, size, regions, cats, given, attempt;
let mode = 'cat';
let stroke;
const cellButtons = [];

function store() {
  try { localStorage.setItem(storageKey, JSON.stringify(save)); } catch {}
}

function createAttempt() {
  return { found: [...given], marks: [], lives: 3, hints: 1, complete: false };
}

function load(nextTier, nextIndex, restart = false) {
  const nextSize = 5 + 2 * nextTier;
  const nextRegions = [...levels[nextTier][nextIndex]].map(Number);
  const solutions = solve(nextRegions, nextSize);
  if (solutions.length !== 1) {
    const number = nextTier * levels[0].length + nextIndex + 1;
    byId('status').textContent = '第 ' + number + ' 關沒有唯一解，無法開啟。';
    return;
  }
  tier = nextTier;
  index = nextIndex;
  size = nextSize;
  regions = nextRegions;
  [cats] = solutions;
  given = index === 0 ? [cats[Math.floor(size / 2)]] : [];
  const key = tier + ':' + index;
  if (restart || !save.puzzles[key]) save.puzzles[key] = createAttempt();
  attempt = save.puzzles[key];
  save.current = [tier, index];
  mode = 'cat';
  stroke = undefined;
  byId('difficulty').textContent = tiers[tier] + ' · ' + size + ' × ' + size;
  byId('levelTitle').textContent = '第 ' + (tier * levels[0].length + index + 1) + ' 關';
  board.style.setProperty('--size', size);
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
}

function render(message) {
  cellButtons.forEach((button, cell) => {
    const found = attempt.found.includes(cell);
    const marked = attempt.marks.includes(cell) || (attempt.complete && !found);
    button.lastElementChild.textContent = found ? '🐱' : marked ? '×' : '';
    button.classList.toggle('given', given.includes(cell));
    button.classList.toggle('marked', marked && !found);
    const state = found ? (given.includes(cell) ? '，已提示的貓咪' : '，已找到貓咪') : marked ? '，已標記空格' : '';
    button.setAttribute('aria-label', '第 ' + (Math.floor(cell / size) + 1) + ' 橫列，第 ' + (cell % size + 1) + ' 直欄，' + names[regions[cell]] + state);
  });
  byId('progress').textContent = attempt.found.length + ' / ' + size;
  byId('hearts').innerHTML = '<span aria-hidden="true">' + '♥'.repeat(attempt.lives) + '<span class="lost">' + '♡'.repeat(3-attempt.lives) + '</span></span>';
  byId('hearts').setAttribute('aria-label', '剩餘 ' + attempt.lives + ' 顆愛心');
  byId('hint').disabled = !attempt.hints || !attempt.lives || attempt.complete;
  byId('hint').textContent = '✧ 提示 (' + attempt.hints + ')';
  byId('catMode').setAttribute('aria-pressed', mode === 'cat');
  byId('markMode').setAttribute('aria-pressed', mode === 'mark');
  board.classList.toggle('marking', mode === 'mark' && attempt.lives > 0 && !attempt.complete);
  byId('status').textContent = message ?? (attempt.complete ? '所有貓咪都找到了！' : !attempt.lives ? '愛心用完了，可以重玩這一關。' : mode === 'cat' ? '點選格子，找出藏起來的貓咪。' : '按住並拖曳可標記多格，從 × 開始拖曳可連續取消。');
  store();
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
  render(attempt.complete ? undefined : message);
  if (attempt.complete) showResult(true);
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
  if (attempt.complete || !attempt.lives || attempt.found.includes(cell)) return;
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
  attempt.lives--;
  const button = cellButtons[cell];
  button.classList.add('mistake');
  setTimeout(() => button.classList.remove('mistake'), 450);
  const reason = describeMistake(cell);
  render(reason + '扣掉一顆愛心。');
  if (!attempt.lives) showResult(false, reason);
}

function showResult(won, reason) {
  const last = tier === levels.length - 1 && index === levels[tier].length - 1;
  byId('resultTitle').textContent = won ? '找到所有貓咪了！' : '再試一次？';
  byId('resultText').textContent = won ? '這一關已完成。' : reason + '愛心用完了，重玩會恢復三顆愛心。';
  byId('resultAction').textContent = won ? (last ? '選擇關卡' : '下一關') : '重玩本關';
  byId('resultAction').onclick = () => {
    byId('resultDialog').close();
    if (!won) load(tier, index, true);
    else if (last) openLevels();
    else if (index + 1 < levels[tier].length) load(tier, index + 1);
    else load(tier + 1, 0);
  };
  byId('resultDialog').showModal();
}

function openLevels() {
  const list = byId('levelList');
  list.replaceChildren();
  levels.forEach((group, groupIndex) => {
    const title = document.createElement('h3');
    title.textContent = tiers[groupIndex] + ' · ' + (5 + groupIndex * 2) + ' × ' + (5 + groupIndex * 2);
    const buttons = document.createElement('div');
    buttons.className = 'level-buttons';
    group.forEach((_, levelIndex) => {
      const button = document.createElement('button');
      const number = groupIndex * levels[0].length + levelIndex + 1;
      const completed = save.puzzles[groupIndex + ':' + levelIndex]?.complete;
      button.className = groupIndex === tier && levelIndex === index ? 'primary' : 'outline';
      button.textContent = number + (completed ? ' ✓' : '');
      button.addEventListener('click', () => {
        byId('levelsDialog').close();
        load(groupIndex, levelIndex);
      });
      buttons.append(button);
    });
    list.append(title, buttons);
  });
  byId('levelsDialog').showModal();
}

byId('openLevels').onclick = openLevels;
byId('reset').onclick = () => { if (attempt) load(tier, index, true); };
byId('catMode').onclick = () => { if (attempt) { mode = 'cat'; render(); } };
byId('markMode').onclick = () => { if (attempt) { mode = 'mark'; render(); } };
byId('hint').onclick = () => {
  if (!attempt || attempt.complete || !attempt.lives || !attempt.hints) return;
  attempt.hints--;
  reveal(cats.find(cell => !attempt.found.includes(cell)), '提示已幫你找到一隻貓咪。');
};
const [savedTier, savedIndex] = save.current;
if (levels[savedTier]?.[savedIndex]) load(savedTier, savedIndex);
else load(0, 0);
