---
name: wavedeck
description: Create, validate, and render WaveDrom-compatible timing waveforms (WaveJSON) and CSR register bitfield diagrams (reg) to standalone SVGs and shareable WaveDeck Studio links using the WaveDeck CLI or MCP server. Use when the user asks to draw a hardware timing diagram, bus handshake (AXI, APB, AHB, SPI, I2C, PCIe, Q/P-Channel, CDC), pipeline diagram, or CSR bitfield layout.
---

# WaveDeck Studio Skill

Use WaveDeck to generate clean, standalone `.svg` timing waveforms and CSR bitfield diagrams from WaveDrom JSON5, plus a live interactive edit link at `https://wavedeck.hertzware.dev/`.

## Available Interfaces

### 1. MCP Server (preferred when configured)
- `list_templates` / `get_template`: inspect and start from 13 verified hardware templates (`axi4-b2b-read`, `apb4-write-wait`, `ahb-pipelined-burst`, `arm-q-channel`, `arm-p-channel`, `riscv-3stage-pipeline`, `riscv-plic-arbitration`, `pcie-tlp-split-read`, `cdc-audio-frame-drop`, `spi-mode0`, `wavedrom-showcase`, `csr-ctrl-32`, `csr-64-lanes`).
- `validate_diagram`: check JSON5 syntax, bus token vs `data` counts, undefined `edge` nodes, and CSR bit totals.
- `render_diagram`: render JSON5 to a standalone `.svg` file (`output_path`) and return `{ width, height, warnings, share_url }`.
- `to_strict_wavedrom`: strip optional `studio` extensions to 100% standard WaveDrom JSON.

### 2. CLI (works in any terminal with Node 20+)
```bash
node bin/wavedeck.mjs templates
node bin/wavedeck.mjs validate diagram.json5
node bin/wavedeck.mjs render diagram.json5 -o diagram.svg --theme studio-light
node bin/wavedeck.mjs link diagram.json5
node bin/wavedeck.mjs strict diagram.json5 -o strict.json
```
*(Or `npx wavedeck ...` when installed via npm.)*

## Workflow
1. If the request matches a standard protocol (AXI4, APB4, AHB, Q/P-Channel, RISC-V, PCIe, CDC, SPI, CSR), fetch the closest template with `get_template` or `wavedeck templates <id>` and adapt it.
2. Draft the WaveDrom JSON5 document.
3. Run `validate_diagram` (or `wavedeck validate`) and resolve any errors or warnings (such as mismatched `data` counts or undefined `edge` nodes).
4. Run `render_diagram` (or `wavedeck render`) to save the `.svg` file.
5. Return the saved `.svg` path and the `share_url` (`https://wavedeck.hertzware.dev/#wd=...`) so the user can open and edit it directly in the browser.

## WaveDrom Quick Reference

### WaveJSON (`signal`)
- Clocks: `p` (posedge), `P` (posedge + arrow), `n` (negedge), `N` (negedge + arrow)
- 1-bit levels: `0`, `1`, `l`/`L`, `h`/`H`, `z` (high-Z), `u`/`d` (weak pull)
- Data buses: `x` (unknown/hatched), `=` (default), `2`–`9` (color slots: `2`=amber, `3`=blue, `4`=teal, `5`=violet, `6`=rose, `7`=emerald, `8`=sky, `9`=red)
- Hold / gap: `.` repeats previous state; `|` inserts a break symbol
- Timing: `period` (e.g. `0.5`, `2`), `phase` (e.g. `0.25`, `-0.5`), `config: { hscale: 1.15 }`
- Groups: `['GROUP NAME', { name: 'SIG', wave: '...' }]`
- Edges: put single-char anchors in `node: '..a..b'` and connect in `edge: ['a~>b Label']`

### CSR BitField (`reg`)
- LSB-first array of `{ bits: N, name?: 'FLD', attr?: 'RW' | ['RW', '0x0'], type?: 0..7, rotate?: -90 }`
- Omit `name` for hatched reserved fields.
- Options in `config`: `bits`, `lanes`, `hspace`, `hflip`, `vflip`, `bigendian`, `compact`.

### Optional WaveDeck `studio` Annotations (stripped on strict export)
- `studio.title`, `studio.subtitle`
- `studio.phases`: `[{ start, end, label, color, tintRows?: [r1, r2] }]`
- `studio.seams`: `[{ cycle, label, color? }]` (vertical markers like `0-gap`)
- `studio.cards`: `[{ title, color, lines: ['...'] }]` (auto-wrapping footer note cards)
- Signal extras: `dir: 'M->S' | 'S->M'`, `accent: 'amber' | 'red' | ...`, `fills: { 1: 'blue' }`, `markers: [{ cycle: 2, color: 'blue' }]`

## Layout Guardrails
- Keep `data` array length equal to the exact count of `=` / `2`–`9` bus tokens in `wave`.
- Keep group banner names concise (under ~20 chars) so they stay inside the left label column.
- Always double-check protocol timing rules (e.g. AXI4 `RVALID` after `AR` handshake; APB4 `PENABLE` one cycle after `PSEL`).
