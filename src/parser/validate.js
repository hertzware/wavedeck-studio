/**
 * Semantic validator and share-URL generator for WaveDrom WaveJSON & BitField (reg) documents.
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
 * Validate a WaveDrom JSON5 string (syntax + semantic checks + render smoke test).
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
    };
  }

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return {
      valid: false,
      mode: null,
      errors: [{ message: 'Root document must be a JSON object.' }],
      warnings,
    };
  }

  const hasSignal = Array.isArray(doc.signal);
  const hasReg = Array.isArray(doc.reg);
  if (!hasSignal && !hasReg) {
    errors.push({ message: 'Document must contain either a "signal" array (WaveJSON) or a "reg" array (BitField CSR).' });
    return { valid: false, mode: null, errors, warnings };
  }

  const mode = hasReg && !hasSignal ? 'csr' : 'wave';

  if (mode === 'wave') {
    const sigs = flattenSignalObjects(doc.signal);
    const definedNodes = new Set();

    for (const s of sigs) {
      if (typeof s.node === 'string') {
        for (const ch of s.node) {
          if (ch !== '.' && ch !== ' ') definedNodes.add(ch);
        }
      }
      if (typeof s.wave === 'string') {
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

  return { valid: errors.length === 0, mode, errors, warnings, doc };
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
    shareUrl: buildShareUrl(source),
  };
}
