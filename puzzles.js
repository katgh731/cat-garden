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
      // One cat per row and column already excludes edge neighbors.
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
  const regions = cells.map(() => -1);
  const cats = new Set();
  const layers = [];
  let top = 0;
  let bottom = size - 1;
  let left = 0;
  let right = size - 1;

  // Remove a corner and its row and column. On the remaining square,
  // each layer's corner will be the only eligible cell of its color.
  for (let region = 0; region < size; region++) {
    const row = pick(2) ? top++ : bottom--;
    const column = pick(2) ? left++ : right--;
    const cat = row * size + column;
    regions[cat] = region;
    cats.add(cat);
    const strip = [];
    for (let col = left; col <= right; col++) strip.push(row * size + col);
    for (let r = top; r <= bottom; r++) strip.push(r * size + column);
    layers.push({ region, strip });
  }

  // Grow regions outward through the removed rows and columns.
  for (const { region, strip } of layers.reverse()) {
    while (strip.length) {
      const index = pick(strip.length);
      const cell = strip[index];
      const choices = neighbors[cell].filter(next => regions[next] > region);
      regions[cell] = regions[choices[pick(choices.length)]];
      strip.splice(index, 1);
    }
  }

  function isConnected(region) {
    const visited = new Set([regions.indexOf(region)]);
    for (const cell of visited) {
      for (const next of neighbors[cell]) {
        if (regions[next] === region) visited.add(next);
      }
    }
    return visited.size === regions.filter(value => value === region).length;
  }

  // Vary the shapes while retaining connectivity and the sole solution.
  for (let attempt = 0; attempt < cells.length * 8; attempt++) {
    const cell = pick(cells.length);
    if (cats.has(cell)) continue;
    const previous = regions[cell];
    const nearby = neighbors[cell];
    const replacement = regions[nearby[pick(nearby.length)]];
    if (replacement === previous) continue;
    regions[cell] = replacement;
    if (!isConnected(previous) || solve(regions, size).length !== 1) regions[cell] = previous;
  }
  return { regions, cats: solve(regions, size)[0] };
}

if (typeof module !== 'undefined') module.exports = { solve, makePuzzle };
