/**
 * Semantic validator, cycle truth-table / CSR bit-map inspector, and share-URL generator
 * for WaveDrom WaveJSON & BitField (reg) documents.
 * Shared across the CLI (bin/wavedeck.mjs), MCP server (mcp/server.mjs), and test suite.
 */

import { parseJSON5, toStrictWaveDromJSON } from './json5.js';
import { stripEditorMetadata } from './patcher.js';
import { renderWaveSVG } from '../engine/waveEngine.js';
import { renderBitFieldSVG } from '../engine/csrEngine.js';

const DATA_TOKENS = new Set(['=', '2', '3', '4', '5', '6', '7', '8', '9']);
const LIVE_BASE_URL = 'https://wavedeck.hertzware.dev/';

function flattenSignalObjects(arr, out = []) {
  if (!Array.isArray(arr)) return out;
  for (const item of arr) {
    if (Array.isArray(item)) flattenSignalObjects(item.slice(1), out);
    else if (item && typeof item === 'object') out.push(item);
  }
  return out;
}

/**
 * Encode a JSON5 string into a clickable WaveDeck Studio `#wd=` share URL.
 */
export function buildShareUrl(source, baseUrl = LIVE_BASE_URL) {
  const bytes = new TextEncoder().encode(String(source || ''));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof Buffer !== 'undefined'
    ? Buffer.from(bytes).toString('base64')
    : btoa(bin);
  const urlSafe = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${baseUrl}#wd=${urlSafe}`;
}

/**
 * Build a compact ASCII/Markdown verification table:
 * - WaveJSON: Cycle-by-cycle truth table (Signal | T0 | T1 | ...)
 * - CSR BitField: Bit-range table (Bits | Width | Field | Attr)
 */
export function formatInspectTable(doc, mode, renderedMeta = null) {
  if (mode === 'csr') {
    const reg = Array.isArray(doc?.reg) ? doc.reg : [];
    const rows = [];
    let lsb = 0;
    for (const f of reg) {
      if (!f || typeof f !== 'object') continue;
      const width = Math.max(1, Math.floor(Number(f.bits) || 1));
      const msb = lsb + width - 1;
      const bitRange = width === 1 ? `[${lsb}]` : `[${msb}:${lsb}]`;
      const name = f.name ? String(f.name) : 'RSVD';
      const attr = Array.isArray(f.attr) ? f.attr.join(', ') : f.attr !== undefined ? String(f.attr) : '-';
      rows.push({ bitRange, width: String(width), name, attr });
      lsb += width;
    }
    rows.reverse(); // MSB-first display matches hardware datasheets
    const wBits = Math.max(4, ...rows.map((r) => r.bitRange.length));
    const wName = Math.max(5, ...rows.map((r) => r.name.length));
    const header = `${'Bits'.padEnd(wBits)} | Width | ${'Field'.padEnd(wName)} | Attr`;
    const sep = `${'-'.repeat(wBits)}-+-${'-'.repeat(5)}-+-${'-'.repeat(wName)}-+-----`;
    const body = rows.map(
      (r) => `${r.bitRange.padEnd(wBits)} | ${r.width.padEnd(5)} | ${r.name.padEnd(wName)} | ${r.attr}`
    );
    return [header, sep, ...body].join('\n');
  }

  // WaveJSON: derive cycle snapshots from renderedMeta (or compute quickly via renderWaveSVG)
  const meta = renderedMeta || renderWaveSVG(doc).meta;
  if (!meta || !Array.isArray(meta.cycleSnapshots) || meta.cycleSnapshots.length === 0) {
    return '(no signals)';
  }
  const cycles = meta.cycles;
  const sigNames = [];
  const seen = new Set();
  for (const snap of meta.cycleSnapshots) {
    for (const entry of snap) {
      if (!seen.has(entry.name)) {
        seen.add(entry.name);
        sigNames.push(entry.name);
      }
    }
  }
  if (sigNames.length === 0) return '(no named signals)';

  const matrix = sigNames.map((name) => {
    const vals = [];
    for (let c = 0; c < cycles; c++) {
      const found = (meta.cycleSnapshots[c] || []).find((e) => e.name === name);
      vals.push(found ? String(found.val) : '-');
    }
    return { name, vals };
  });

  const nameW = Math.max(6, ...sigNames.map((n) => n.length));
  const colWidths = [];
  for (let c = 0; c < cycles; c++) {
    let w = `T${c}`.length;
    for (const row of matrix) w = Math.max(w, row.vals[c].length);
    colWidths.push(Math.min(14, w));
  }

  const trunc = (s, w) => (s.length > w ? s.slice(0, w - 1) + '…' : s.padEnd(w));
  const headCols = colWidths.map((w, c) => `T${c}`.padEnd(w)).join(' | ');
  const sepCols = colWidths.map((w) => '-'.repeat(w)).join('-+-');
  const lines = [`${'Signal'.padEnd(nameW)} | ${headCols}`, `${'-'.repeat(nameW)}-+-${sepCols}`];
  for (const row of matrix) {
    const cols = row.vals.map((v, c) => trunc(v, colWidths[c])).join(' | ');
    lines.push(`${row.name.padEnd(nameW)} | ${cols}`);
  }
  return lines.join('\n');
}

/**
 * Validate a WaveDrom JSON5 string (syntax + semantic checks + truth table / CSR bit map).
 */
export function validateDiagram(source) {
  const errors = [];
  const warnings = [];

  let doc;
  try {
    doc = parseJSON5(source);
  } catch (err) {
    return {
      valid: false,
      mode: null,
      errors: [{ message: err.message, line: err.line ?? null, column: err.column ?? null }],
      warnings,
      table: null,
    };
  }

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return {
      valid: false,
      mode: null,
      errors: [{ message: 'Root document must be a JSON object.' }],
      warnings,
      table: null,
    };
  }

  const hasSignal = Array.isArray(doc.signal);
  const hasReg = Array.isArray(doc.reg);
  if (!hasSignal && !hasReg) {
    errors.push({ message: 'Document must contain either a "signal" array (WaveJSON) or a "reg" array (BitField CSR).' });
    return { valid: false, mode: null, errors, warnings, table: null };
  }

  const mode = hasReg && !hasSignal ? 'csr' : 'wave';
  let renderedMeta = null;

  if (mode === 'wave') {
    const sigs = flattenSignalObjects(doc.signal);
    const definedNodes = new Set();
    const waveLengths = [];
    let maxCycles = 0;

    for (const s of sigs) {
      if (typeof s.node === 'string') {
        for (const ch of s.node) {
          if (ch !== '.' && ch !== ' ') definedNodes.add(ch);
        }
      }
      if (typeof s.wave === 'string') {
        const period = typeof s.period === 'number' && s.period > 0 ? s.period : 1;
        const phase = typeof s.phase === 'number' ? s.phase : 0;
        const span = Math.ceil(s.wave.length * period - phase);
        if (span > maxCycles) maxCycles = span;
        if (s.wave.length > 0) waveLengths.push({ name: s.name || '(unnamed)', span });

        let busCount = 0;
        for (const ch of s.wave) {
          if (DATA_TOKENS.has(ch)) busCount++;
        }
        const dataItems = Array.isArray(s.data)
          ? s.data
          : typeof s.data === 'string' && s.data.trim()
          ? s.data.trim().split(/\s+/)
          : [];
        if (busCount > 0 && dataItems.length > 0 && dataItems.length !== busCount) {
          warnings.push(
            `Signal "${s.name || '(unnamed)'}" has ${busCount} bus token(s) but ${dataItems.length} data item(s).`
          );
        }
      }
    }

    // Warn on uneven signal cycle lengths
    const distinctSpans = new Set(waveLengths.map((w) => w.span));
    if (distinctSpans.size > 1) {
      const shorter = waveLengths.filter((w) => w.span < maxCycles).map((w) => `${w.name}(${w.span})`);
      if (shorter.length > 0) {
        warnings.push(`Uneven signal lengths (max ${maxCycles} cycles): shorter signals ${shorter.slice(0, 4).join(', ')}.`);
      }
    }

    // Warn on out-of-bounds studio phases / seams / markers
    if (Array.isArray(doc.studio?.phases)) {
      for (const p of doc.studio.phases) {
        if (typeof p.start === 'number' && typeof p.end === 'number' && p.end <= p.start) {
          warnings.push(`Phase "${p.label || ''}" has end (${p.end}) <= start (${p.start}).`);
        }
        if (typeof p.end === 'number' && maxCycles > 0 && p.end > maxCycles) {
          warnings.push(`Phase "${p.label || ''}" ends at cycle ${p.end}, exceeding diagram length (${maxCycles}).`);
        }
      }
    }
    if (Array.isArray(doc.studio?.seams)) {
      for (const sm of doc.studio.seams) {
        if (typeof sm.cycle === 'number' && maxCycles > 0 && (sm.cycle < 0 || sm.cycle > maxCycles)) {
          warnings.push(`Seam "${sm.label || ''}" at cycle ${sm.cycle} is outside [0, ${maxCycles}].`);
        }
      }
    }

    if (Array.isArray(doc.edge)) {
      for (const raw of doc.edge) {
        const m = String(raw || '').trim().match(/^(\S)([~<>|-]+|\+)(\S)/);
        if (!m) {
          warnings.push(`Edge "${raw}" does not match WaveDrom edge syntax (e.g. "a~>b Label").`);
          continue;
        }
        if (!definedNodes.has(m[1])) warnings.push(`Edge "${raw}" references undefined start node "${m[1]}".`);
        if (!definedNodes.has(m[3])) warnings.push(`Edge "${raw}" references undefined end node "${m[3]}".`);
      }
    }

    renderedMeta = renderWaveSVG(doc).meta;
  } else {
    let sumBits = 0;
    for (const f of doc.reg) {
      if (!f || typeof f !== 'object') continue;
      sumBits += Math.max(1, Math.floor(Number(f.bits) || 1));
    }
    if (typeof doc.config?.bits === 'number' && sumBits !== doc.config.bits) {
      warnings.push(`Sum of reg field bits (${sumBits}) differs from config.bits (${doc.config.bits}).`);
    }
  }

  const table = formatInspectTable(doc, mode, renderedMeta);
  return { valid: errors.length === 0, mode, errors, warnings, table, doc };
}

/**
 * Render a JSON5 WaveDrom document to a clean standalone SVG string + metadata.
 */
export function renderDiagramFromJSON5(source, options = {}) {
  const check = validateDiagram(source);
  if (!check.valid) {
    const first = check.errors[0];
    throw new Error(first ? first.message : 'Invalid WaveDrom document');
  }

  const doc = options.strict ? toStrictWaveDromJSON(check.doc) : check.doc;
  const renderOpts = {
    theme: options.theme || 'studio-light',
    showGrid: options.showGrid !== false,
    tcqSlope: options.tcqSlope !== false,
    showClockArrows: options.showClockArrows !== false,
  };

  const res = check.mode === 'csr' ? renderBitFieldSVG(doc, renderOpts) : renderWaveSVG(doc, renderOpts);
  return {
    mode: check.mode,
    svg: stripEditorMetadata(res.svg),
    width: res.width,
    height: res.height,
    cycles: res.cycles ?? null,
    signalCount: res.signalCount ?? null,
    totalBits: res.totalBits ?? null,
    fieldCount: res.fieldCount ?? null,
    warnings: check.warnings,
    table: check.table,
    shareUrl: buildShareUrl(source),
  };
}
