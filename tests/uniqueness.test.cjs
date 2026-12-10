const assert = require('node:assert/strict');
const { test } = require('node:test');
const { solve, makePuzzle } = require('../puzzles');

function countSolutions(regions, size) {
  const columns = new Set();
  const colors = new Set();
  let count = 0;
  function visit(row, previousColumn) {
    if (row === size) {
      count++;
      return;
    }
    for (let column = 0; column < size && count < 2; column++) {
      const color = regions[row * size + column];
      if (columns.has(column) || colors.has(color) || Math.abs(column - previousColumn) <= 1) continue;
      columns.add(column);
      colors.add(color);
      visit(row + 1, column);
      columns.delete(column);
      colors.delete(color);
    }
  }
  visit(0, -2);
  return count;
}

for (let size = 7; size <= 13; size++) {
  test(size + '×' + size + ' generation produces connected boards with exactly one solution', () => {
    const layouts = new Set();
    for (let sample = 0; sample < 12; sample++) {
      const seed = Math.imul(sample + 1, 2654435761) >>> 0;
      const { regions, cats } = makePuzzle(size, seed);
      assert.equal(regions.length, size ** 2);
      assert.equal(countSolutions(regions, size), 1);
      assert.deepEqual(solve(regions, size), [cats]);
      for (let color = 0; color < size; color++) {
        const first = regions.indexOf(color);
        assert(first >= 0);
        const visited = new Set([first]);
        for (const cell of visited) {
          const adjacent = [cell - size, cell + size];
          if (cell % size > 0) adjacent.push(cell - 1);
          if (cell % size < size - 1) adjacent.push(cell + 1);
          for (const next of adjacent) {
            if (regions[next] === color) visited.add(next);
          }
        }
        assert.equal(visited.size, regions.filter(region => region === color).length);
      }
      layouts.add(regions.join(','));
    }
    assert.equal(layouts.size, 12);
  });
}

test('a date seed reproduces the same board and solution', () => {
  assert.deepEqual(makePuzzle(13, 357193), makePuzzle(13, 357193));
});

test('a board that forces diagonal neighbors has no legal solution', () => {
  const regions = Array.from(['02222', '21222', '22322', '22242', '22222'].join(''), Number);
  assert.equal(solve(regions, 5).length, 0);
});
