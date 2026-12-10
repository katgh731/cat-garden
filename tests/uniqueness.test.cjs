const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { solve } = require('../puzzles');

const filename = process.env.CAT_GARDEN_LEVELS || join(__dirname, '../levels.js');
const levels = runInNewContext(readFileSync(filename, 'utf8') + '\nlevels');

function legalRowAndColumnLayouts(size) {
  const columns = Array.from({ length: size }, (_, column) => column);
  const layouts = [];
  function permute(row) {
    if (row === size) {
      if (columns.every((column, index) => index === 0 || Math.abs(column - columns[index - 1]) > 1)) {
        layouts.push(columns.map((column, index) => index * size + column));
      }
      return;
    }
    for (let next = row; next < size; next++) {
      [columns[row], columns[next]] = [columns[next], columns[row]];
      permute(row + 1);
      [columns[row], columns[next]] = [columns[next], columns[row]];
    }
  }
  permute(0);
  return layouts;
}

for (const [tier, size] of [5, 7, 9].entries()) {
  test(size + '×' + size + ' boards each have exactly one solution before clues', () => {
    const layouts = legalRowAndColumnLayouts(size);
    assert.equal(levels[tier].length, 30);
    for (const [index, board] of levels[tier].entries()) {
      const level = 'Level ' + (tier * 30 + index + 1);
      const regions = Array.from(board, Number);
      assert.equal(regions.length, size ** 2, level);
      assert(regions.every(region => Number.isInteger(region) && region >= 0 && region < size), level);
      assert.equal(new Set(regions).size, size, level);
      for (let region = 0; region < size; region++) {
        const visited = new Set([regions.indexOf(region)]);
        for (const cell of visited) {
          const neighbors = [cell - size, cell + size];
          if (cell % size > 0) neighbors.push(cell - 1);
          if (cell % size < size - 1) neighbors.push(cell + 1);
          for (const next of neighbors) {
            if (regions[next] === region) visited.add(next);
          }
        }
        assert.equal(visited.size, regions.filter(value => value === region).length, level);
      }

      const matches = layouts.filter(layout => new Set(layout.map(cell => regions[cell])).size === size);
      assert.equal(matches.length, 1, level);
      assert.deepEqual(solve(regions, size), matches, level);
    }
  });
}

test('a board that forces diagonal neighbors has no legal solution', () => {
  const regions = Array.from(['02222', '21222', '22322', '22242', '22222'].join(''), Number);
  assert.equal(solve(regions, 5).length, 0);
});
