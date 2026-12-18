// Fastest Nested JSON Flattener to Dotted CSV
// Trie-interned dotted columns, sparse cells, adaptive row-string emit.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function esc(s) {
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r'))
    return '"' + s.replaceAll('"', '""') + '"';
  return s;
}

function flatten(rows) {
  // Trie of key paths: each distinct path is interned once, so the dotted
  // column name is built once per path instead of once per cell. A literal
  // dotted key and the equivalent nested path share one column through the
  // name map, as the rules require.
  function newNode(parent, key) {
    return {
      kids: Object.create(null),
      col: -1,
      name: parent === null ? '' : parent.name ? parent.name + '.' + key : key,
    };
  }
  const root = newNode(null, '');
  const colByName = Object.create(null);
  const colNames = [];
  const sparseRows = new Array(rows.length);
  let totalCells = 0;

  function walk(obj, node, cells) {
    const kids = node.kids;
    for (const k in obj) {
      const v = obj[k];
      let child = kids[k];
      if (child === undefined) {
        child = newNode(node, k);
        kids[k] = child;
      }
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        walk(v, child, cells);
      } else {
        if (child.col < 0) {
          let ci = colByName[child.name];
          if (ci === undefined) {
            ci = colNames.length;
            colByName[child.name] = ci;
            colNames.push(child.name);
          }
          child.col = ci;
        }
        let cell;
        if (v === null) cell = '';
        else if (typeof v === 'string') cell = esc(v);
        else if (Array.isArray(v)) cell = esc(JSON.stringify(v));
        else cell = String(v);
        cells.push(child.col, cell);
      }
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const cells = [];
    walk(rows[i], root, cells);
    sparseRows[i] = cells;
    totalCells += cells.length >> 1;
  }

  // Header order is JavaScript's default string sort (UTF-16 code units).
  const order = colNames
    .map((n, i) => i)
    .sort((a, b) => (colNames[a] < colNames[b] ? -1 : 1));
  const remap = new Int32Array(colNames.length);
  for (let i = 0; i < order.length; i++) remap[order[i]] = i;
  const ncols = colNames.length;

  let header = '';
  for (let i = 0; i < order.length; i++) {
    if (i) header += ',';
    header += esc(colNames[order[i]]);
  }
  const lines = [header + '\n'];

  const avgCells = rows.length ? totalCells / rows.length : 0;
  if (avgCells * 2 >= ncols) {
    // Dense rows: fill a reused row buffer and join it.
    const dense = new Array(ncols);
    for (let r = 0; r < sparseRows.length; r++) {
      const cells = sparseRows[r];
      dense.fill('');
      for (let j = 0; j < cells.length; j += 2) dense[remap[cells[j]]] = cells[j + 1];
      lines.push(dense.join(',') + '\n');
    }
  } else {
    // Sparse rows: sort the few cells in place, then build each line from
    // comma runs between the cells that exist.
    const commas = ','.repeat(Math.max(ncols, 1));
    for (let r = 0; r < sparseRows.length; r++) {
      const cells = sparseRows[r];
      for (let j = 0; j < cells.length; j += 2) cells[j] = remap[cells[j]];
      for (let a = 2; a < cells.length; a += 2) {
        const p = cells[a];
        const c = cells[a + 1];
        let b = a - 2;
        while (b >= 0 && cells[b] > p) {
          cells[b + 2] = cells[b];
          cells[b + 3] = cells[b + 1];
          b -= 2;
        }
        cells[b + 2] = p;
        cells[b + 3] = c;
      }
      let line = '';
      let prev = -1;
      for (let j = 0; j < cells.length; j += 2) {
        const pos = cells[j];
        line += commas.slice(0, prev < 0 ? pos : pos - prev) + cells[j + 1];
        prev = pos;
      }
      line += commas.slice(0, prev < 0 ? Math.max(ncols - 1, 0) : ncols - 1 - prev) + '\n';
      lines.push(line);
    }
  }
  return lines.join('');
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
let files = [];
try {
  if (existsSync(inDir)) files = readdirSync(inDir).filter((f) => f.endsWith('.in'));
} catch {
  files = [];
}
if (files.length) {
  mkdirSync(outDir, { recursive: true });
  for (const f of files) {
    const rows = JSON.parse(readFileSync(join(inDir, f), 'utf8'));
    writeFileSync(join(outDir, f.slice(0, -3) + '.out'), flatten(rows));
  }
} else {
  const rows = JSON.parse(readFileSync(0, 'utf8'));
  process.stdout.write(flatten(rows));
}
