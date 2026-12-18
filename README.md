# Trie-Interned Dotted Columns, Adaptive Parts-Join

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/hioraeriska/nested-json-v2/rank.svg)](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/hioraeriska/nested-json-v2/reward.svg)](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Entry for the make.fun bounty "Fastest Nested JSON Flattener to Dotted CSV"
by bryanphan.

## Approach

- One `JSON.parse`, then a recursive walk over a trie of key paths. Each
  distinct path is interned once, so its dotted column name is built once
  per path rather than once per cell. A literal dotted key and the
  equivalent nested path resolve to the same column through a null-prototype
  name map (safe for `__proto__` / `constructor` keys).
- Cells are collected sparsely as `[columnIndex, text]` pairs per row.
  Column names are sorted with JavaScript's default string order and the
  sparse indices are remapped to final positions.
- Output is assembled as a parts array joined once. Dense rows fill a reused
  row buffer; sparse rows emit comma runs between existing cells. The choice
  is made from the measured average cells per row.
- CSV quoting only where a field holds a comma, quote, LF or CR; LF line
  ends, including after the last line; byte-exact UTF-8.

`main.ts` is plain JavaScript run by Node 22 as `node main.ts`. It reads
`/input/<id>.in` and writes `/output/<id>.out` (overridable with
`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`), and falls back to stdin/stdout
when no input files are present.
