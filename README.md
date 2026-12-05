# WaveDeck Studio

A browser-based timing waveform and CSR bitfield editor compatible with WaveDrom JSON. Runs as static files with no build step or runtime dependencies.

**Live app:** https://wavedeck.hertzware.dev/

![WaveDeck Studio](./docs/screenshot.png)

## What It Supports

- **WaveDrom WaveJSON**: all 24 wave characters (`p`, `P`, `n`, `N`, `0`, `1`, `l`, `L`, `h`, `H`, `x`, `z`, `=`, `2`–`9`, `.`, `|`, `u`, `d`), `data` strings and arrays, `period`, `phase`, nested signal groups, `head`/`foot` (`tick`, `tock`, `every`, JsonML `tspan`), `node`/`edge` arrows and curves, and `config.hscale`.
- **WaveDrom BitField (`reg`)**: single-lane and multi-lane register diagrams with `bits`, `name`, `attr` (string or array), `type`, `rotate`, `hflip`, `vflip`, `bigendian`, `compact`, and reserved fields.
- **Optional annotations**: `studio` fields for titles, subtitles, phase brackets, cycle seams (`0-gap`), handshake dots, `M->S` / `S->M` direction tags, and footer note cards. Use **Strictify** or **Copy Strict WaveDrom** to strip these fields and get standard WaveDrom JSON.
- **Editor and canvas**:
  - JSON5 editor with syntax highlighting, error line markers, and quick-insert buttons.
  - Double-click titles, subtitles, group headers, or note cards on the canvas to edit them directly without losing JSON5 comments.
  - Hover over a waveform to inspect signal values at a given cycle.
  - Focus mode hides the editor and top bar so the diagram fills the viewport.
  - Light, Dark, and Classic WaveDrom color themes.
  - Built-in templates for AXI4, APB4, AHB-Lite, ARM Q-Channel, ARM P-Channel, RISC-V 3-stage pipeline, RISC-V PLIC, PCIe Gen4 split reads, CDC pulse drop, SPI Mode 0, and 32/64-bit CSRs.
- **Export**: SVG, 2x PNG, clipboard SVG, strict WaveDrom JSON, and `#wd=` URL hashes.

## Run Locally

Serve the directory with any static HTTP server:

```bash
python3 -m http.server 8088
```

Then open `http://localhost:8088/`.

## Optional `studio` Fields

Everything under `studio` (plus `dir`, `fills`, `markers`, and `accent` on individual signals) is optional and removed on strict export:

```json5
{
  head: { tick: 'T0' },
  studio: {
    title: 'AXI4 Back-to-Back Read Transactions',
    subtitle: 'Two pipelined 4-beat INCR read bursts',
    phases: [
      { start: 1, end: 2, label: 'Tx 1 AR', color: 'blue', tintRows: [1, 6] },
    ],
    seams: [
      { cycle: 2, label: '0-gap' },
    ],
    cards: [
      { title: '1. Back-to-Back AR', color: 'blue', lines: ['0-cycle gap at T2.'] },
    ],
  },
  signal: [
    { name: 'ACLK', wave: 'P....' },
    { name: 'ARVALID', dir: 'M->S', wave: '01.0.', fills: { 1: 'blue', 2: 'teal' }, markers: [{ cycle: 2, color: 'blue' }] },
  ],
}
```

## Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl / Cmd + \` | Toggle Focus mode |
| `Ctrl / Cmd + E` | Download `.svg` |
| `Esc` | Close open modal/menu or exit Focus mode |
| `←` / `→` | Scroll templates when the gallery is open |
| Double-click label | Edit title, subtitle, group name, or card text on canvas |

## Files

```text
├── index.html                 # Page layout and modals
├── styles.css                 # Light, dark, and canvas styles
├── favicon.svg                # App icon
├── src/
│   ├── app.js                 # App entry point and state wiring
│   ├── parser/
│   │   ├── json5.js           # JSON5 parser and strict WaveDrom serializer
│   │   └── patcher.js         # In-place JSON5 string patcher and SVG export cleanup
│   ├── engine/
│   │   ├── themes.js          # Light, Dark, and Classic palettes
│   │   ├── waveEngine.js      # WaveJSON to SVG renderer
│   │   └── csrEngine.js       # BitField (reg) to SVG renderer
│   ├── ui/
│   │   ├── syntax.js          # JSON5 syntax highlighter
│   │   ├── gallery.js         # Template carousel
│   │   ├── exporter.js        # SVG, PNG, strict JSON, and URL share exports
│   │   └── inlineEdit.js      # Canvas text editing and card controls
│   └── data/
│       └── templates.js       # Built-in waveform and CSR templates
└── tests/
    ├── suite.js               # WaveDrom compatibility and regression tests
    └── run-cli.mjs            # Node.js test runner for CI
```

## Tests

- **Browser**: click the `Spec` status pill in the bottom-left corner.
- **CLI (Node 20+)**:
  ```bash
  node tests/run-cli.mjs
  ```

## License

[MIT](./LICENSE)
