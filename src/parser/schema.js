/**
 * Self-describing schema registry for WaveDeck Studio CLI (`wavedeck schema`)
 * and MCP (`get_schema`). Single source of truth so agents can query exact
 * WaveJSON, CSR BitField, and optional `studio` syntax on demand.
 */

export const WAVEDECK_SCHEMAS = {
  wavejson: {
    description: 'Standard WaveDrom WaveJSON timing diagram schema.',
    rootFields: {
      signal: 'Array of signal objects, empty spacer objects {}, or nested group arrays ["GROUP NAME", ...signals].',
      head: '{ text?: string | JsonML, subtitle?: string, tick?: number | string, tock?: number, every?: number }',
      foot: '{ text?: string | JsonML, tick?: number | string, tock?: number, every?: number }',
      edge: 'Array of node-to-node connectors: "<from><op><to> [label]", e.g. "a~>b Setup", "c-|d Hold", "a<->b Span".',
      config: '{ hscale?: number (default 1), skin?: "studio-light" | "studio-dark" | "classic" | "default" }',
    },
    signalFields: {
      name: 'Signal label shown on the left.',
      wave: 'Wave token string: p/P/n/N (clocks), 0/1/l/L/h/H/u/d (1-bit), z (high-Z), x (unknown/hatched), =/2..9 (data buses), . (hold), | (gap break).',
      data: 'Array of strings or space-separated string consumed sequentially by = and 2..9 bus tokens.',
      period: 'Positive number scaling each wave character width (e.g. 0.5 for 2x fast clock, 2 for half-rate).',
      phase: 'Horizontal shift in cycles (positive shifts left, negative shifts right).',
      node: 'Single-character anchor positions aligned to wave slots (use "." for empty), referenced by `edge`.',
    },
    edgeOperators: ['-', '->', '<-', '<->', '~', '~>', '<~', '<~>', '-|', '-|>', '|-', '|->', '<|-', '<-|', '-|-', '+'],
    colorSlots: {
      '=': 'slate (default)',
      '2': 'amber',
      '3': 'blue',
      '4': 'teal',
      '5': 'violet',
      '6': 'rose',
      '7': 'green',
      '8': 'sky',
      '9': 'red',
    },
  },

  csr: {
    description: 'Standard WaveDrom BitField (`reg`) single-register or multi-lane CSR schema.',
    rootFields: {
      reg: 'LSB-first array of field objects: { bits: number, name?: string, attr?: string | string[], type?: 0..7 | colorName, rotate?: number }.',
      config: '{ bits?: number, lanes?: number, hspace?: number, vspace?: number, compact?: boolean, hflip?: boolean, vflip?: boolean, bigendian?: boolean, fontsize?: number }',
    },
    notes: [
      'Omit `name` to render a hatched reserved (RSVD) field.',
      'Fields automatically split cleanly across lane boundaries when `lanes > 1`.',
      'Narrow 1-bit fields auto-rotate -90deg if needed, or set `rotate` explicitly.',
    ],
  },

  studio: {
    description: 'Optional WaveDeck Studio visual extensions (stripped cleanly by `strict` / `to_strict_wavedrom`).',
    namedColors: ['blue', 'teal', 'amber', 'violet', 'indigo', 'rose', 'green', 'sky', 'red', 'slate'],
    rootStudioObject: {
      title: 'Diagram heading at the top-left.',
      subtitle: 'Secondary description line directly below title.',
      phases: 'Array of { start: number, end: number, label: string, color?: colorName, tintRows?: [firstSignalIdx, lastSignalIdx] }. Renders crisp span brackets above the clock.',
      seams: 'Array of { cycle: number, label?: string, color?: colorName }. Renders dashed vertical transition markers with pill labels (e.g. "0-gap").',
      cards: 'Array of { title: string, color?: colorName, lines: string[] }. Renders auto-wrapping footer note cards (1-row for 1-3 cards, 2x2 for 4 cards, 3+N for 5+).',
    },
    signalExtensions: {
      dir: '"M->S" | "S->M" — renders a compact direction badge on the left of the signal name.',
      accent: 'colorName — tints the signal name and 1-bit trace stroke (e.g. "amber" for RLAST, "red" for error flags).',
      fills: 'Object mapping cycle index (0-based) to colorName to shade under 1-bit HIGH pulses (e.g. { 1: "blue", 2: "teal" }).',
      markers: 'Array of { cycle: number, color?: colorName } (or numbers) rendering handshake dots on rising clock edges.',
    },
    example: {
      head: { tick: 'T0' },
      studio: {
        title: 'APB4 Write',
        subtitle: 'Setup -> Access with 1 wait state',
        phases: [{ start: 1, end: 2, label: 'SETUP', color: 'blue' }],
        seams: [{ cycle: 2, label: '0-gap' }],
        cards: [{ title: '1. Completion', color: 'teal', lines: ['PREADY=1 sampled at T4.'] }],
      },
      signal: [
        { name: 'PCLK', wave: 'P....' },
        { name: 'PSEL', dir: 'M->S', wave: '01..0', fills: { 1: 'blue', 2: 'teal' }, markers: [{ cycle: 4, color: 'teal' }] },
      ],
    },
  },
};

export function getSchema(topic = 'all') {
  const key = String(topic || 'all').toLowerCase();
  if (key === 'all') return WAVEDECK_SCHEMAS;
  if (WAVEDECK_SCHEMAS[key]) return { [key]: WAVEDECK_SCHEMAS[key] };
  throw new Error(`Unknown schema topic "${topic}". Valid topics: all, wavejson, csr, studio`);
}
