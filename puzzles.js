'use strict';

function solve(regions, size, limit = 2, searchBudget = Infinity) {
  let visited = 0;
  const solutions = [];
  const columns = Array(size).fill(-1);
  const allColumns = (1 << size) - 1;
  const regionBits = regions.map(region => 1 << region);

  function search(assignedRows, usedColumns, usedRegions) {
    if (++visited > searchBudget) return;
    if (assignedRows === size) {
      solutions.push(columns.map((column, row) => row * size + column));
      return;
    }
    let bestRow = -1;
    let bestMask = 0;
    let smallest = size + 1;
    for (let row = 0; row < size; row++) {
      if (columns[row] >= 0) continue;
      let available = allColumns & ~usedColumns;
      for (const neighbor of [columns[row - 1], columns[row + 1]]) {
        if (neighbor >= 0) {
          const bit = 1 << neighbor;
          available &= ~(bit | (bit << 1) | (bit >> 1));
        }
      }
      let mask = 0;
      let count = 0;
      while (available) {
        const bit = available & -available;
        available ^= bit;
        const column = 31 - Math.clz32(bit);
        if (usedRegions & regionBits[row * size + column]) continue;
        mask |= bit;
        count++;
      }
      if (!count) return;
      if (count < smallest) {
        bestRow = row;
        bestMask = mask;
        smallest = count;
      }
    }
    while (bestMask && solutions.length < limit && visited <= searchBudget) {
      const bit = bestMask & -bestMask;
      bestMask ^= bit;
      const column = 31 - Math.clz32(bit);
      columns[bestRow] = column;
      search(assignedRows + 1, usedColumns | bit, usedRegions | regionBits[bestRow * size + column]);
    }
    columns[bestRow] = -1;
  }

  search(0, 0, 0);
  return visited > searchBudget ? null : solutions;
}

const startingBoards = [
  "0211122111222112241344443",
  "1100011110112104444344443",
  "0211102113223332223322433",
  "0000000111333323333233344",
  "0011100111302113321133241",
  "0000210002333323333333443",
  "0011101111022112243322443",
  "0000100011002443444433444",
  "2201122211222114333343333",
  "2011122111223332233323334",
  "0000000001342243444434444",
  "0111211122111223334233442",
  "1110211122111221433344433",
  "0112211122332223332233442",
  "0111122111222112221324443",
  "1011111111221132233324433",
  "0011100111221112231122344",
  "0211122113224132243344433",
  "1000010000333203333333344",
  "2210022111233332333324333",
  "0000122211223334233342333",
  "0000011022122223322233224",
  "2000020011200312233344333",
  "0011122111221112233322344",
  "4410044133241132443344443",
  "2001120011221112444324444",
  "2000021111211111133311334",
  "1110011111211111133344333",
  "4200142221423334333343333",
  "0001102111222332223342233"
];

function makePuzzle(size, seed) {
  let state = seed >>> 0;
  function pick(length) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * length);
  }
  const initial = startingBoards[pick(startingBoards.length)];
  let regions = Array.from(initial, Number);
  let cats = solve(regions, 5, 1)[0];

  // A new corner is the only cell of its color. Its row and column are
  // forced, leaving the previous board and its unique solution inside.
  for (let width = 6; width <= size; width++) {
    const previousWidth = width - 1;
    const corners = [[0, 0], [0, width - 1], [width - 1, 0], [width - 1, width - 1]];
    const valid = corners.filter(([row, column]) => {
      const nearestCat = cats[row === 0 ? 0 : previousWidth - 1];
      return Math.abs(nearestCat % previousWidth + Number(column === 0) - column) > 1;
    });
    const [cornerRow, cornerColumn] = valid[pick(valid.length)];
    const rowOffset = Number(cornerRow === 0);
    const columnOffset = Number(cornerColumn === 0);
    const expanded = [];
    for (let row = 0; row < width; row++) {
      const innerRow = Math.min(previousWidth - 1, Math.max(0, row - rowOffset));
      for (let column = 0; column < width; column++) {
        const innerColumn = Math.min(previousWidth - 1, Math.max(0, column - columnOffset));
        expanded.push(row === cornerRow && column === cornerColumn
          ? previousWidth : regions[innerRow * previousWidth + innerColumn]);
      }
    }
    regions = expanded;
    cats = cats.map(cell => (Math.floor(cell / previousWidth) + rowOffset) * width + cell % previousWidth + columnOffset);
    cats.splice(cornerRow, 0, cornerRow * width + cornerColumn);
  }

  const catCells = new Set(cats);
  const neighbors = regions.map((_, cell) => [
    cell >= size ? cell - size : -1,
    cell + size < regions.length ? cell + size : -1,
    cell % size > 0 ? cell - 1 : -1,
    cell % size < size - 1 ? cell + 1 : -1
  ].filter(next => next >= 0));

  function isConnected(region) {
    const start = regions.indexOf(region);
    const visited = new Set([start]);
    for (const cell of visited) {
      for (const next of neighbors[cell]) {
        if (regions[next] === region) visited.add(next);
      }
    }
    return visited.size === regions.filter(value => value === region).length;
  }

  // Move region borders without changing connectivity or introducing a second solution.
  for (let attempt = 0; attempt < regions.length; attempt++) {
    const cell = pick(regions.length);
    if (catCells.has(cell)) continue;
    const previous = regions[cell];
    const adjacent = neighbors[cell];
    const replacement = regions[adjacent[pick(adjacent.length)]];
    if (replacement === previous) continue;
    regions[cell] = replacement;
    if (!isConnected(previous) || solve(regions, size, 2, 2000)?.length !== 1) regions[cell] = previous;
  }
  return { regions, cats };
}

if (typeof module !== 'undefined') module.exports = { solve, makePuzzle };
