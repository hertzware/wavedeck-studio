/**
 * Exhaustive WaveDrom WaveJSON & BitField (reg) compatibility, geometry,
 * negative-input, and strict-interop test suite (36 tests across 6 categories).
 */

import { parseJSON5, JSON5SyntaxError, toStrictWaveDromJSON } from '../src/parser/json5.js';
import { patchJSON5String, stripEditorMetadata } from '../src/parser/patcher.js';
import { validateDiagram, renderDiagramFromJSON5, buildShareUrl } from '../src/parser/validate.js';
import { getSchema } from '../src/parser/schema.js';
import { renderWaveSVG, wrapText, layoutInfoCards } from '../src/engine/waveEngine.js';
import { renderBitFieldSVG } from '../src/engine/csrEngine.js';
import { TEMPLATES } from '../src/data/templates.js';
import { decodeShareHash } from '../src/ui/exporter.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertThrows(fn, expectedSubstr) {
  let threw = false;
  try {
    fn();
  } catch (err) {
    threw = true;
    if (expectedSubstr && !String(err.message).includes(expectedSubstr)) {
      throw new Error(`Expected error containing "${expectedSubstr}", got "${err.message}"`);
    }
  }
  if (!threw) throw new Error('Expected function to throw, but it succeeded');
}

function validateSvgXml(svg) {
  assert(typeof svg === 'string' && svg.startsWith('<svg') && svg.endsWith('</svg>'), 'Invalid SVG envelope');
  assert(!svg.includes('NaN'), 'SVG contains NaN coordinate');
  assert(!svg.includes('undefined'), 'SVG contains undefined attribute/text');
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const err = doc.querySelector('parsererror');
    assert(!err, `SVG XML parse error: ${err?.textContent?.slice(0, 80)}`);
  }
}

const getAxi4Template = () => TEMPLATES.find((t) => t.id === 'axi4-b2b-read');

export function runCompatibilityTests() {
  const tests = [
    // =========================================================================
    // 1. JSON5 PARSER (Positive & Negative)
    // =========================================================================
    {
      category: 'JSON5 Parser',
      name: 'Comments (line & block), trailing commas, unquoted & single-quoted keys',
      fn: () => {
        const obj = parseJSON5(`{
          // line comment
          /* multi-line
             block comment */
          signal: [{ name: 'CLK', wave: "p...", },],
        }`);
        assert(obj.signal[0].name === 'CLK' && obj.signal[0].wave === 'p...', 'Parse mismatch');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Numeric keys, hex literals, floats, negative numbers, booleans & null',
      fn: () => {
        const obj = parseJSON5(`{
          fills: { 0: 'blue', 1: 'teal' },
          hex: 0xFF, neg: -0.5, exp: 1.5e2, ok: true, off: false, empty: null,
        }`);
        assert(obj.fills['1'] === 'teal' && obj.hex === 255 && obj.neg === -0.5 && obj.exp === 150, 'Number parse failed');
        assert(obj.ok === true && obj.off === false && obj.empty === null, 'Literal parse failed');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'String escapes (\\n, \\t, \\\', \\", \\uXXXX, \\xXX)',
      fn: () => {
        const obj = parseJSON5(`{ a: 'it\\'s\\tok', b: "\\u2192\\x41" }`);
        assert(obj.a === "it's\tok" && obj.b === '→A', `Escape mismatch: ${obj.a} / ${obj.b}`);
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Negative: unterminated string reports accurate line & column',
      fn: () => {
        let caught = null;
        try {
          parseJSON5("{\n  name: 'unterminated\n}");
        } catch (e) {
          caught = e;
        }
        assert(caught instanceof JSON5SyntaxError, 'Expected JSON5SyntaxError');
        assert(caught.line === 2, `Expected line 2, got ${caught.line}`);
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Negative: unterminated block comment throws cleanly',
      fn: () => assertThrows(() => parseJSON5('{ /* unclosed }'), 'Unterminated block comment'),
    },
    {
      category: 'JSON5 Parser',
      name: 'Negative: invalid hex literal & trailing garbage throw cleanly',
      fn: () => {
        assertThrows(() => parseJSON5('{ a: 0x }'), 'Invalid hexadecimal');
        assertThrows(() => parseJSON5('{ a: 1 } extra'), 'Unexpected trailing');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Security: __proto__ / constructor keys cannot pollute Object.prototype',
      fn: () => {
        const obj = parseJSON5('{ "__proto__": { polluted: true }, constructor: 1, a: 42 }');
        assert(obj.a === 42, 'Normal property missing');
        assert(({}).polluted === undefined, 'Object.prototype was polluted!');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Security: deeply nested input triggers max-depth guard instead of stack overflow',
      fn: () => {
        const deep = '['.repeat(80) + ']'.repeat(80);
        assertThrows(() => parseJSON5(deep), 'Maximum nesting depth');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Patcher: patchJSON5String updates values in-place while preserving // comments',
      fn: () => {
        const src = "{\n  // keep this comment\n  title: 'Old Title',\n  subtitle: \"Old Sub\",\n}";
        const p1 = patchJSON5String(src, 'Old Title', "New 'Quoted' Title", 'title');
        assert(p1 && p1.includes('// keep this comment'), 'Comment lost');
        const parsed = parseJSON5(p1);
        assert(parsed.title === "New 'Quoted' Title", `Unexpected patched title: ${parsed.title}`);
        assert(patchJSON5String(src, 'Missing', 'X', 'title[0]') === null, 'Expected null on miss');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Patcher: stripEditorMetadata removes interactive attributes & hit-target rects cleanly',
      fn: () => {
        const doc = parseJSON5(getAxi4Template().source);
        const rawSvg = renderWaveSVG(doc).svg;
        assert(rawSvg.includes('wd-editable') && rawSvg.includes('data-edit-hit="1"'), 'Expected editor attrs');
        const clean = stripEditorMetadata(rawSvg);
        assert(!clean.includes('wd-editable') && !clean.includes('data-edit-hit') && !clean.includes('data-card-idx'), 'Editor metadata leaked');
        validateSvgXml(clean);
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Share URL: decodeShareHash rejects oversized or malformed #wd= hashes safely',
      fn: () => {
        assert(decodeShareHash('#wd=!!!invalid!!!') === null, 'Expected null on malformed base64');
        assert(decodeShareHash('#wd=' + 'A'.repeat(210000)) === null, 'Expected null on oversized hash');
        assert(decodeShareHash('#other=123') === null, 'Expected null on non-wd hash');
      },
    },
    {
      category: 'JSON5 Parser',
      name: 'Security: extreme numeric parameters (cycles, hscale, period, bits, lanes) clamp safely',
      fn: () => {
        const wRes = renderWaveSVG({
          config: { hscale: 999999 },
          studio: { phases: [{ start: 0, end: 9999999, label: 'Huge' }] },
          signal: [{ name: 'A', wave: '01', period: 999999 }],
        });
        validateSvgXml(wRes.svg);
        assert(wRes.cycles <= 256, `Expected cycles <= 256, got ${wRes.cycles}`);

        const cRes = renderBitFieldSVG({
          reg: [{ bits: 1, name: 'A', type: 3 }],
          config: { bits: 9999999, lanes: 9999, hspace: 999999 },
        });
        validateSvgXml(cRes.svg);
        assert(cRes.totalBits <= 1024 && cRes.width <= 4200, `CSR bounds not clamped: ${cRes.totalBits}, ${cRes.width}`);
      },
    },

    // =========================================================================
    // 2. WAVEJSON SPEC & TOKENS
    // =========================================================================
    {
      category: 'WaveJSON Spec',
      name: 'All 24 wave tokens (pPnNlLhH01xz=23456789.|ud) render valid SVG',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            { name: 'CLK', wave: 'pPnN....' },
            { name: 'BIT', wave: '01lLhHud' },
            { name: 'BUS', wave: 'x.z.=23456789|.', data: 'A B C D E F G H I' },
          ],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('>A<') && res.svg.includes('>I<'), 'Missing bus data labels');
      },
    },
    {
      category: 'WaveJSON Spec',
      name: 'Data array vs space-separated string & mismatched data lengths',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            { name: 'SHORT_DATA', wave: '3333', data: ['ONLY_ONE'] },
            { name: 'EXTRA_DATA', wave: '4.', data: ['USED', 'UNUSED_1', 'UNUSED_2'] },
            { name: 'STR_DATA', wave: '==', data: 'D0 D1' },
          ],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('>ONLY_ONE<') && res.svg.includes('>D1<'), 'Data binding failed');
      },
    },
    {
      category: 'WaveJSON Spec',
      name: 'Gap breaks (|) render cleanly on both 1-bit signals and data buses',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            { name: 'BIT_GAP', wave: '01|10' },
            { name: 'BUS_GAP', wave: '3.|.4', data: ['HEAD', 'TAIL'] },
          ],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('>HEAD<') && res.svg.includes('>TAIL<'), 'Gap break bus labels missing');
      },
    },
    {
      category: 'WaveJSON Spec',
      name: 'Empty document {}, missing wave, and empty spacer rows do not crash',
      fn: () => {
        validateSvgXml(renderWaveSVG({}).svg);
        validateSvgXml(renderWaveSVG({ signal: [{}, { name: 'NO_WAVE' }, { wave: '0101' }] }).svg);
      },
    },
    {
      category: 'WaveJSON Spec',
      name: 'Deeply nested signal groups (3 levels) & spacers',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            ['TOP', ['MID', ['LEAF', { name: 'SIG', wave: '01.0' }]]],
            {},
            ['SIBLING', { name: 'BUS', wave: 'x34x', data: ['A', 'B'] }],
          ],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('TOP') && res.svg.includes('LEAF') && res.svg.includes('SIBLING'), 'Missing nested banners');
      },
    },
    {
      category: 'WaveJSON Spec',
      name: 'XML special characters (<, >, &, quotes) escaped safely in labels',
      fn: () => {
        const res = renderWaveSVG({
          head: { text: 'A < B & C > D' },
          signal: [{ name: 'REQ<0>&1', wave: '3.', data: ['X<Y&Z'] }],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('&lt;') && res.svg.includes('&amp;'), 'XML escaping failed');
      },
    },
    {
      category: 'WaveJSON Spec',
      name: 'head & foot JsonML tspan text + tick, tock, and every step',
      fn: () => {
        const res = renderWaveSVG({
          head: { text: ['tspan', { class: 'h5' }, 'Header Title'], tick: 0, every: 2 },
          foot: { text: ['tspan', 'Footer Caption'], tock: 1, every: 2 },
          signal: [{ name: 'A', wave: '01010101' }],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('Header Title') && res.svg.includes('Footer Caption'), 'JsonML text missing');
      },
    },

    // =========================================================================
    // 3. EDGES, PERIOD, PHASE & SCALING
    // =========================================================================
    {
      category: 'Edges & Timing',
      name: 'Fractional period (0.5, 2) and positive & negative phase (-0.5, +0.25)',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            { name: 'CLK_2X', wave: 'p.......', period: 0.5 },
            { name: 'NEG_PH', wave: '0101', period: 1, phase: -0.5 },
            { name: 'POS_PH', wave: 'P...', period: 2, phase: 0.25 },
          ],
        });
        validateSvgXml(res.svg);
        assert(res.cycles >= 4, 'Cycle calculation wrong for fractional period/phase');
      },
    },
    {
      category: 'Edges & Timing',
      name: 'hscale extremes (0.5, 1, 2, 3) scale width monotonically',
      fn: () => {
        const w05 = renderWaveSVG({ config: { hscale: 0.5 }, signal: [{ name: 'A', wave: '0101010101' }] }).width;
        const w10 = renderWaveSVG({ config: { hscale: 1 }, signal: [{ name: 'A', wave: '0101010101' }] }).width;
        const w20 = renderWaveSVG({ config: { hscale: 2 }, signal: [{ name: 'A', wave: '0101010101' }] }).width;
        assert(w05 <= w10 && w10 < w20, `Expected monotonic width scaling: ${w05}, ${w10}, ${w20}`);
      },
    },
    {
      category: 'Edges & Timing',
      name: 'All WaveDrom edge connectors (-, ->, <-, <->, ~, ~>, <~>, -|, |-, -|-, +)',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            { name: 'A', wave: '01010101', node: '.a.b.c.d' },
            { name: 'B', wave: '10101010', node: '.e.f.g.h' },
          ],
          edge: [
            'a-e L1', 'a->f L2', 'b<-g L3', 'b<->h L4',
            'c~g L5', 'c~>h L6', 'd<~>e L7',
            'a-|f L8', 'b|-g L9', 'c-|-h L10', 'a+b L11',
          ],
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('L1') && res.svg.includes('L11'), 'Missing edge labels');
      },
    },
    {
      category: 'Edges & Timing',
      name: 'Missing/dangling node references in edge array fail safely (no crash)',
      fn: () => {
        const res = renderWaveSVG({
          signal: [{ name: 'A', wave: '0101', node: '.a..' }],
          edge: ['a~>z MissingTarget', 'y->a MissingSource', 'malformed_edge_str'],
        });
        validateSvgXml(res.svg);
      },
    },
    {
      category: 'Edges & Timing',
      name: 'Cycle hover snapshot metadata aligns with active signals',
      fn: () => {
        const res = renderWaveSVG({
          signal: [
            { name: 'CLK', wave: 'P...' },
            { name: 'DATA', wave: 'x34x', data: ['D0', 'D1'] },
          ],
        });
        assert(res.meta && res.meta.cycleSnapshots.length === res.cycles, 'Missing meta snapshots');
        const c1 = res.meta.cycleSnapshots[1].find((s) => s.name === 'DATA');
        const c2 = res.meta.cycleSnapshots[2].find((s) => s.name === 'DATA');
        assert(c1?.val === 'D0' && c2?.val === 'D1', `Unexpected snapshot values: ${c1?.val}, ${c2?.val}`);
      },
    },

    // =========================================================================
    // 4. CSR BITFIELD (`reg`) SPEC
    // =========================================================================
    {
      category: 'CSR BitField',
      name: '32-bit single-lane CSR with reserved fields, attr arrays & types 0–7',
      fn: () => {
        const res = renderBitFieldSVG({
          reg: [
            { bits: 4, name: 'T0', type: 0, attr: 'RO' },
            { bits: 4, name: 'T1', type: 1, attr: ['RW', '0xF'] },
            { bits: 4, name: 'T2', type: 2, attr: 'W1C' },
            { bits: 4, name: 'T3', type: 3 },
            { bits: 4, name: 'T4', type: 4 },
            { bits: 4, name: 'T5', type: 5 },
            { bits: 4, name: 'T6', type: 6 },
            { bits: 4 }, // reserved
          ],
          config: { bits: 32, lanes: 1 },
        });
        validateSvgXml(res.svg);
        assert(res.totalBits === 32 && res.fieldCount === 8, 'CSR count mismatch');
        assert(res.svg.includes('W1C') && res.svg.includes('RSVD'), 'Missing attr or RSVD');
      },
    },
    {
      category: 'CSR BitField',
      name: 'Field splitting across a multi-lane boundary (bits [23:4] across 2 lanes)',
      fn: () => {
        const res = renderBitFieldSVG({
          reg: [
            { bits: 4, name: 'LO', type: 3 },
            { bits: 20, name: 'SPAN_FIELD', type: 4 },
            { bits: 8, name: 'HI', type: 5 },
          ],
          config: { bits: 32, lanes: 2 },
        });
        validateSvgXml(res.svg);
        // SPAN_FIELD should render in both lane 0 ([15:4]) and lane 1 ([23:16])
        const matches = res.svg.match(/SPAN_FIELD/g) || [];
        assert(matches.length === 2, `Expected SPAN_FIELD split into 2 lane segments, got ${matches.length}`);
      },
    },
    {
      category: 'CSR BitField',
      name: '64-bit multi-lane CSR with hflip, vflip, bigendian & compact flags',
      fn: () => {
        const res = renderBitFieldSVG({
          reg: [
            { bits: 16, name: 'LOW', type: 3 },
            { bits: 16, name: 'MID', type: 4 },
            { bits: 32, name: 'HIGH', type: 5 },
          ],
          config: { bits: 64, lanes: 2, hflip: true, vflip: true, bigendian: true, compact: true },
        });
        validateSvgXml(res.svg);
        assert(res.totalBits === 64 && res.svg.includes('HIGH'), '64-bit CSR failed');
      },
    },
    {
      category: 'CSR BitField',
      name: 'Partial register (sum(bits) < config.bits) & explicit label rotation',
      fn: () => {
        const res = renderBitFieldSVG({
          reg: [
            { bits: 1, name: 'ENABLE_BIT', rotate: -90, type: 3, attr: 0 },
            { bits: 7, name: 'MODE', type: 4 },
          ],
          config: { bits: 16, lanes: 1 },
        });
        validateSvgXml(res.svg);
        assert(res.svg.includes('rotate(-90'), 'Explicit rotate not applied');
      },
    },
    {
      category: 'CSR BitField',
      name: 'Empty reg array renders gracefully without NaN or errors',
      fn: () => {
        const res = renderBitFieldSVG({ reg: [], config: { bits: 8 } });
        validateSvgXml(res.svg);
      },
    },

    // =========================================================================
    // 5. LAYOUT & STUDIO EXTENSIONS
    // =========================================================================
    {
      category: 'Layout & Studio',
      name: 'wrapText breaks long lines cleanly within card width budget',
      fn: () => {
        const lines = wrapText('ARVALID stays high across T1–T3 while ARREADY = 1 with zero wait states.', 180, 10.5);
        assert(lines.length >= 2, `Expected wrapping into >=2 lines, got ${lines.length}`);
      },
    },
    {
      category: 'Layout & Studio',
      name: 'Info Cards auto-layout: 1, 2, 3 cards (1 row), 4 cards (2×2), 5 cards (3+2)',
      fn: () => {
        const mk = (n) => Array.from({ length: n }, (_, i) => ({ title: `Card ${i + 1}`, lines: ['Some timing note here.'] }));
        assert(layoutInfoCards(mk(3), 1100).rows.length === 1, '3 cards should be 1 row');
        const l4 = layoutInfoCards(mk(4), 1100);
        assert(l4.rows.length === 2 && l4.rows[0].items.length === 2 && l4.rows[1].items.length === 2, '4 cards should be 2×2');
        const l5 = layoutInfoCards(mk(5), 1100);
        assert(l5.rows.length === 2 && l5.rows[0].items.length === 3 && l5.rows[1].items.length === 2, '5 cards should be 3+2');
      },
    },
    {
      category: 'Layout & Studio',
      name: 'Studio phase span brackets, 0-gap seams, markers & info cards render cleanly',
      fn: () => {
        const doc = parseJSON5(getAxi4Template().source);
        const res = renderWaveSVG(doc);
        validateSvgXml(res.svg);
        assert(res.svg.includes('AXI4 Back-to-Back Read Transactions'), 'Missing title');
        assert(res.svg.includes('0-gap'), 'Missing seam label');
        assert(res.svg.includes('Back-to-Back AR Issue'), 'Missing info card');
      },
    },
    {
      category: 'Layout & Studio',
      name: '4 info cards render with per-card clipPath and valid SVG XML',
      fn: () => {
        const doc = parseJSON5(getAxi4Template().source);
        doc.studio.cards.push({
          title: '4. Extra Verification Note',
          color: 'amber',
          lines: ['Long verification text that must wrap cleanly inside a 2x2 grid card without overflowing.'],
        });
        const res = renderWaveSVG(doc);
        validateSvgXml(res.svg);
        assert(res.svg.includes('_card_3'), 'Missing 4th card clipPath');
      },
    },
    {
      category: 'Layout & Studio',
      name: 'View options (showGrid=false, tcqSlope=false, showClockArrows=false) render cleanly',
      fn: () => {
        const doc = parseJSON5(getAxi4Template().source);
        const res = renderWaveSVG(doc, { showGrid: false, tcqSlope: false, showClockArrows: false });
        validateSvgXml(res.svg);
      },
    },

    // =========================================================================
    // 6. STRICT INTEROP, THEMES & FULL TEMPLATE LIBRARY
    // =========================================================================
    {
      category: 'Strict Interop & Themes',
      name: 'Strict WaveDrom JSON export passes native JSON.parse() with zero Studio keys',
      fn: () => {
        for (const t of TEMPLATES) {
          const doc = parseJSON5(t.source);
          const strict = toStrictWaveDromJSON(doc);
          const roundTrip = JSON.parse(JSON.stringify(strict));
          assert(!('studio' in roundTrip), `Template ${t.id} still has studio key`);
          const isCSR = Array.isArray(roundTrip.reg) && !Array.isArray(roundTrip.signal);
          const res = isCSR ? renderBitFieldSVG(roundTrip) : renderWaveSVG(roundTrip);
          validateSvgXml(res.svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'All 3 themes (Studio Light, Studio Dark, Classic WaveDrom) render WaveJSON & CSR',
      fn: () => {
        const waveDoc = parseJSON5(getAxi4Template().source);
        const csrDoc = parseJSON5(TEMPLATES.find((t) => t.id === 'csr-ctrl-32').source);
        for (const theme of ['studio-light', 'studio-dark', 'classic']) {
          validateSvgXml(renderWaveSVG(waveDoc, { theme }).svg);
          validateSvgXml(renderBitFieldSVG(csrDoc, { theme }).svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'Start Blank template is the very first tile and renders cleanly',
      fn: () => {
        assert(TEMPLATES[0].id === 'blank-waveform' && TEMPLATES[0].isBlank === true, 'Start Blank must be first tile');
        const res = renderWaveSVG(parseJSON5(TEMPLATES[0].source));
        validateSvgXml(res.svg);
        assert(res.signalCount === 2, `Expected 2 starter signals, got ${res.signalCount}`);
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'Classic WaveDrom config.skin aliases (default, narrow, lowkey) resolve cleanly',
      fn: () => {
        for (const skin of ['default', 'narrow', 'lowkey']) {
          const res = renderWaveSVG({ config: { skin }, signal: [{ name: 'CLK', wave: 'p...' }] });
          validateSvgXml(res.svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'All 5 Protocol templates (AXI4, APB4, AHB, Q-Channel, P-Channel) render cleanly',
      fn: () => {
        for (const id of ['axi4-b2b-read', 'apb4-write-wait', 'ahb-pipelined-burst', 'arm-q-channel', 'arm-p-channel']) {
          const tpl = TEMPLATES.find((t) => t.id === id);
          assert(tpl, `Missing template ${id}`);
          validateSvgXml(renderWaveSVG(parseJSON5(tpl.source)).svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'Both RISC-V templates (3-Stage Pipeline & PLIC Arbitration) render cleanly',
      fn: () => {
        for (const id of ['riscv-3stage-pipeline', 'riscv-plic-arbitration']) {
          const tpl = TEMPLATES.find((t) => t.id === id);
          assert(tpl, `Missing template ${id}`);
          validateSvgXml(renderWaveSVG(parseJSON5(tpl.source)).svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'PCIe Gen4 Split Read & CDC Audio Frame Loss templates render cleanly',
      fn: () => {
        for (const id of ['pcie-tlp-split-read', 'cdc-audio-frame-drop']) {
          const tpl = TEMPLATES.find((t) => t.id === id);
          assert(tpl, `Missing template ${id}`);
          validateSvgXml(renderWaveSVG(parseJSON5(tpl.source)).svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'Pure Standard WaveDrom templates (SPI Mode 0 & Full Spec Showcase) render cleanly',
      fn: () => {
        for (const id of ['spi-mode0', 'wavedrom-showcase']) {
          const tpl = TEMPLATES.find((t) => t.id === id);
          assert(tpl, `Missing template ${id}`);
          validateSvgXml(renderWaveSVG(parseJSON5(tpl.source)).svg);
        }
      },
    },
    {
      category: 'Strict Interop & Themes',
      name: 'Both CSR BitField templates (32-bit DMA Ctrl & 64-bit Descriptor) render cleanly',
      fn: () => {
        for (const id of ['csr-ctrl-32', 'csr-64-lanes']) {
          const tpl = TEMPLATES.find((t) => t.id === id);
          assert(tpl, `Missing template ${id}`);
          validateSvgXml(renderBitFieldSVG(parseJSON5(tpl.source)).svg);
        }
      },
    },

    // =========================================================================
    // 7. CLI & MCP SHARED VALIDATOR / RENDERER
    // =========================================================================
    {
      category: 'CLI & MCP Engine',
      name: 'validateDiagram catches syntax errors and missing signal/reg root keys',
      fn: () => {
        const badSyn = validateDiagram('{ signal: [ }');
        assert(!badSyn.valid && badSyn.errors.length === 1, 'Expected syntax error');
        const emptyObj = validateDiagram('{}');
        assert(!emptyObj.valid && emptyObj.errors[0].message.includes('signal'), 'Expected missing signal/reg error');
      },
    },
    {
      category: 'CLI & MCP Engine',
      name: 'validateDiagram warns on bus data length mismatch, dangling edges & CSR bit sum',
      fn: () => {
        const w = validateDiagram(`{
          signal: [{ name: 'BUS', wave: '333', data: ['A'], node: '.a.' }],
          edge: ['a~>z Missing'],
        }`);
        assert(w.valid && w.warnings.length >= 2, `Expected >=2 warnings, got ${w.warnings.length}`);
        const c = validateDiagram(`{ reg: [{ bits: 8, name: 'A' }], config: { bits: 16 } }`);
        assert(c.valid && c.warnings.length === 1, 'Expected CSR bit-sum warning');
      },
    },
    {
      category: 'CLI & MCP Engine',
      name: 'renderDiagramFromJSON5 strips editor metadata and builds valid share URLs',
      fn: () => {
        const res = renderDiagramFromJSON5(TEMPLATES[0].source, { theme: 'studio-light' });
        validateSvgXml(res.svg);
        assert(!res.svg.includes('data-edit-kind') && !res.svg.includes('wd-editable'), 'Editor metadata leaked into CLI/MCP SVG');
        assert(res.shareUrl.startsWith('https://wavedeck.hertzware.dev/#wd='), 'Invalid shareUrl');
        const hash = res.shareUrl.slice(res.shareUrl.indexOf('#wd='));
        const decoded = decodeShareHash(hash);
        assert(decoded === TEMPLATES[0].source, 'Share URL round-trip mismatch');
      },
    },
    {
      category: 'CLI & MCP Engine',
      name: 'renderDiagramFromJSON5 renders CSR BitFields cleanly with strict option',
      fn: () => {
        const csrSrc = TEMPLATES.find((t) => t.id === 'csr-ctrl-32').source;
        const res = renderDiagramFromJSON5(csrSrc, { theme: 'studio-dark', strict: true });
        validateSvgXml(res.svg);
        assert(res.mode === 'csr' && res.totalBits === 32, 'Expected 32-bit CSR mode');
        assert(!res.svg.includes('DMA_CTRL'), 'Strict render should strip studio.title');
      },
    },
    {
      category: 'CLI & MCP Engine',
      name: 'validateDiagram returns cycle truth table (WaveJSON) and MSB-first bit map (CSR)',
      fn: () => {
        const axiSrc = TEMPLATES.find((t) => t.id === 'axi4-b2b-read').source;
        const w = validateDiagram(axiSrc);
        assert(w.valid && w.table && w.table.includes('ARADDR[31:0]') && w.table.includes('0x1000'), 'WaveJSON truth table missing expected cells');
        const c = validateDiagram(TEMPLATES.find((t) => t.id === 'csr-ctrl-32').source);
        assert(c.valid && c.table && c.table.includes('[11:8]') && c.table.includes('BURST_LEN'), 'CSR bit map missing expected rows');
      },
    },
    {
      category: 'CLI & MCP Engine',
      name: 'validateDiagram warns on uneven signal lengths and out-of-bounds phases/seams',
      fn: () => {
        const res = validateDiagram(`{
          studio: { phases: [{ start: 1, end: 9, label: 'OOB' }], seams: [{ cycle: 12, label: 'OOB' }] },
          signal: [{ name: 'A', wave: '0101' }, { name: 'B', wave: '01' }],
        }`);
        assert(res.valid && res.warnings.length >= 3, `Expected >=3 lint warnings, got ${res.warnings.length}`);
      },
    },
    {
      category: 'CLI & MCP Engine',
      name: 'getSchema returns self-describing WaveJSON, CSR & studio schemas and rejects invalid topics',
      fn: () => {
        const all = getSchema('all');
        assert(all.wavejson && all.csr && all.studio && Array.isArray(all.studio.namedColors), 'Missing schema sections');
        const st = getSchema('studio');
        assert(st.studio && !st.wavejson, 'Topic filter failed');
        assertThrows(() => getSchema('unknown_topic'), 'Unknown schema topic');
      },
    },
  ];

  return tests.map((t) => {
    try {
      t.fn();
      return { category: t.category, name: t.name, pass: true };
    } catch (err) {
      return { category: t.category, name: t.name, pass: false, error: err.message || String(err) };
    }
  });
}
