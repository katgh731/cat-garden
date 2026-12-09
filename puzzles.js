'use strict';

function solve(regions, size, limit = 2) {
  const solutions = [];
  const columns = new Array(size);
  function search(row, usedColumns, usedRegions) {
    if (row === size) {
      solutions.push(columns.map((column, index) => index * size + column));
      return;
    }
    for (let column = 0; column < size && solutions.length < limit; column++) {
      const columnBit = 1 << column;
      const regionBit = 1 << regions[row * size + column];
      if ((usedColumns & columnBit) || (usedRegions & regionBit)) continue;
      if (row > 0 && Math.abs(columns[row - 1] - column) <= 1) continue;
      columns[row] = column;
      search(row + 1, usedColumns | columnBit, usedRegions | regionBit);
    }
  }
  search(0, 0, 0);
  return solutions;
}

function makePuzzle(size, seed) {
  let state = seed >>> 0;
  function pick(length) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * length);
  }
  const cells = Array.from({ length: size * size }, (_, index) => index);
  const neighbors = cells.map(index => [
    index >= size ? index - size : -1,
    index < size * (size - 1) ? index + size : -1,
    index % size > 0 ? index - 1 : -1,
    index % size < size - 1 ? index + 1 : -1
  ].filter(next => next >= 0));
  for (;;) {
    const columns = cells.slice(0, size);
    for (let index = size - 1; index > 0; index--) {
      const other = pick(index + 1);
      [columns[index], columns[other]] = [columns[other], columns[index]];
    }
    if (columns.some((column, row) => row && Math.abs(column - columns[row - 1]) <= 1)) continue;

    const regions = cells.map(() => -1);
    const frontier = [];
    function claim(index, region) {
      regions[index] = region;
      for (const next of neighbors[index]) {
        if (regions[next] === -1) frontier.push([next, region]);
      }
    }
    columns.forEach((column, row) => claim(row * size + column, row));
    while (frontier.length) {
      const index = pick(frontier.length);
      const [cell, region] = frontier[index];
      const last = frontier.pop();
      if (index < frontier.length) frontier[index] = last;
      if (regions[cell] === -1) claim(cell, region);
    }
    const solutions = solve(regions, size);
    if (solutions.length === 1) return { regions, cats: solutions[0] };
  }
}

if (typeof module !== 'undefined') module.exports = { solve, makePuzzle };
