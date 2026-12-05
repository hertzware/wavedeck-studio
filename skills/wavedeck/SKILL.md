---
name: wavedeck
description: Create, validate, inspect, and render WaveDrom-compatible timing waveforms (WaveJSON) and CSR register bitfield diagrams (reg) to standalone SVGs and shareable WaveDeck Studio links using the WaveDeck CLI or MCP server. Use when the user asks to draw a hardware timing diagram, bus handshake (AXI, APB, AHB, SPI, I2C, PCIe, Q/P-Channel, CDC), pipeline diagram, or CSR bitfield layout.
---

# WaveDeck Studio Skill

Generate standalone `.svg` timing waveforms and CSR bitfield diagrams from WaveDrom JSON5, verify signal/cycle alignment via a truth table before rendering, and return a live edit link at `https://wavedeck.hertzware.dev/`.

## Standard Workflow
1. **Start from a template** when the request matches a known protocol (`list_templates` / `get_template`, or `node bin/wavedeck.mjs templates [id]`).
2. **Draft JSON5** using the quick reference below, or query the full live schema on demand via `get_schema({ topic: "studio" | "wavejson" | "csr" | "all" })` / `node bin/wavedeck.mjs schema [topic]`.
3. **Validate & inspect alignment** before rendering:
   - **MCP**: `validate_diagram({ json5 })` returns `{ valid, errors, warnings, table }` where `table` is a cycle-by-cycle truth table (WaveJSON) or MSB-first bit-range map (CSR).
   - **CLI**: `node bin/wavedeck.mjs inspect diagram.json5`
   - Read `table` to confirm every handshake, burst beat, latency cycle, or bit range is aligned, and resolve any warnings (mismatched `data` length, uneven signal lengths, undefined `edge` nodes, out-of-bounds phases/seams, CSR bit-sum mismatch).
4. **Render to SVG**:
   - **MCP**: `render_diagram({ json5, output_path, theme })`
   - **CLI**: `node bin/wavedeck.mjs render diagram.json5 -o diagram.svg --theme studio-light`
5. **Return** the saved `.svg` path and the `share_url` (`https://wavedeck.hertzware.dev/#wd=...`).

## Quick CLI Reference
```bash
node bin/wavedeck.mjs schema [all|wavejson|csr|studio]
node bin/wavedeck.mjs templates [id]
node bin/wavedeck.mjs inspect diagram.json5
node bin/wavedeck.mjs validate diagram.json5
node bin/wavedeck.mjs render diagram.json5 -o diagram.svg --theme studio-light
node bin/wavedeck.mjs link diagram.json5
node bin/wavedeck.mjs strict diagram.json5 -o strict.json
```

## Lightweight Syntax Reference

### WaveJSON (`signal`)
- Clocks: `p` (posedge), `P` (posedge + arrow), `n` (negedge), `N` (negedge + arrow)
- 1-bit levels: `0`, `1`, `l`/`L`, `h`/`H`, `z` (high-Z), `u`/`d` (weak pull)
- Data buses: `x` (unknown/hatched), `=` (default), `2`–`9` (color slots: `2`=amber, `3`=blue, `4`=teal, `5`=violet, `6`=rose, `7`=emerald, `8`=sky, `9`=red)
- Hold / gap: `.` repeats previous state; `|` inserts a break symbol
- Timing: `period` (e.g. `0.5`, `2`), `phase` (e.g. `0.25`, `-0.5`), `config: { hscale: 1.15 }`
- Groups: `['GROUP NAME', { name: 'SIG', wave: '...' }]`
- Edges: single-char anchors in `node: '..a..b'` connected via `edge: ['a~>b Label']`

### CSR BitField (`reg`)
- LSB-first array of `{ bits: N, name?: 'FLD', attr?: 'RW' | ['RW', '0x0'], type?: 0..7, rotate?: -90 }`
- Omit `name` for hatched reserved (`RSVD`) fields.
- `config`: `bits`, `lanes`, `hspace`, `hflip`, `vflip`, `bigendian`, `compact`.

### Optional WaveDeck `studio` Annotations (stripped on strict export)
- `studio.title`, `studio.subtitle`
- `studio.phases`: `[{ start, end, label, color, tintRows?: [r1, r2] }]` (span brackets above the clock)
- `studio.seams`: `[{ cycle, label, color? }]` (vertical transition markers like `0-gap`)
- `studio.cards`: `[{ title, color, lines: ['...'] }]` (auto-wrapping footer note cards)
- Signal extras: `dir: 'M->S' | 'S->M'`, `accent: 'amber' | 'red' | ...`, `fills: { 1: 'blue' }`, `markers: [{ cycle: 2, color: 'blue' }]`
- Named colors: `blue`, `teal`, `amber`, `violet`, `indigo`, `rose`, `green`, `sky`, `red`, `slate`
- Run `get_schema({ topic: "studio" })` or `wavedeck schema studio` for full field descriptions and examples.

## Layout Guardrails
- Keep `data` count equal to the number of `=` / `2`–`9` bus tokens in `wave`.
- Keep all signals in a WaveJSON diagram the same cycle length (use `.` to extend).
- Keep group banner names concise (under ~20 chars) so they stay inside the left label column.
