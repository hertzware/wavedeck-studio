/**
 * 100% WaveDrom WaveJSON -> SVG rendering engine with Studio publication-grade styling
 * and optional visual extensions (title, subtitle, legend, phase pills, transition seams,
 * handshake markers, direction badges, and footer info cards).
 */

import { FONT_MONO, FONT_SANS, THEMES, resolveColorSlot } from './themes.js';

export function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Word-wrap a text string to fit within `maxPx` at `fontSize` (conservative sans-serif estimate).
 */
export function wrapText(text, maxPx, fontSize = 10.5) {
  const str = String(text ?? '').trim();
  if (!str) return [];
  const avgCharW = fontSize * 0.57;
  const maxChars = Math.max(12, Math.floor(maxPx / avgCharW));
  const words = str.split(/\s+/);
  const lines = [];
  let current = '';

  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Lay out and render footer info cards with automatic word-wrapping and multi-row grid support
 * so text never overflows card bounds regardless of card count or diagram width.
 */
export function layoutInfoCards(infoCards, totalW) {
  if (!Array.isArray(infoCards) || infoCards.length === 0) {
    return { rows: [], totalHeight: 0 };
  }
  const gap = 14;
  // Choose columns cleanly: up to 3 per row (2x2 for 4 cards looks super balanced)
  const maxColsByWidth = Math.max(1, Math.floor((totalW + gap) / 280));
  let cols = Math.min(infoCards.length, Math.min(3, maxColsByWidth));
  if (infoCards.length === 4 && maxColsByWidth >= 2) cols = 2;

  const rows = [];
  for (let i = 0; i < infoCards.length; i += cols) {
    const slice = infoCards.slice(i, i + cols);
    const cardW = (totalW - gap * (slice.length - 1)) / slice.length;
    const innerW = Math.max(100, cardW - 26);

    const prepared = slice.map((card, localIdx) => {
      const titleLines = wrapText(card.title || '', innerW, 11.5);
      const rawLines = Array.isArray(card.lines) ? card.lines : card.text ? [card.text] : [];
      const bodyLines = rawLines.flatMap((l) => wrapText(l, innerW, 10.5));
      const height = 22 + titleLines.length * 16 + (bodyLines.length > 0 ? 4 + bodyLines.length * 15 : 0) + 8;
      return { card, globalIdx: i + localIdx, cardW, titleLines, bodyLines, height };
    });

    const rowH = Math.max(...prepared.map((p) => p.height));
    rows.push({ items: prepared, rowH, gap });
  }

  const totalHeight = rows.reduce((acc, r) => acc + r.rowH, 0) + gap * (rows.length - 1);
  return { rows, totalHeight };
}

export function renderInfoCardsSVG(layout, startY, startX, theme, uid) {
  const out = [];
  let y = startY;
  for (const row of layout.rows) {
    let x = startX;
    for (const item of row.items) {
      const { card, globalIdx, cardW, titleLines, bodyLines } = item;
      const accentSlot = resolveColorSlot(theme, card.color || (globalIdx % 3 === 0 ? '3' : globalIdx % 3 === 1 ? '5' : '4'));
      const clipId = `${uid}_card_${globalIdx}`;
      out.push(
        `  <clipPath id="${clipId}"><rect x="${x.toFixed(1)}" y="${y}" width="${cardW.toFixed(1)}" height="${row.rowH}" rx="8"/></clipPath>`
      );
      out.push(`  <g class="wd-card-group" data-card-idx="${globalIdx}">`);
      out.push(
        `    <rect x="${x.toFixed(1)}" y="${y}" width="${cardW.toFixed(1)}" height="${row.rowH}" rx="8" fill="${theme.panelBg}" stroke="${theme.panelBorder}" stroke-width="1" filter="url(#${uid}_shadow)"/>`
      );
      out.push(
        `    <rect x="${x.toFixed(1)}" y="${y}" width="4" height="${row.rowH}" rx="2" fill="${accentSlot.stroke}"/>`
      );
      out.push(`    <g clip-path="url(#${clipId})">`);
      const titleH = Math.max(18, titleLines.length * 16 + 4);
      out.push(`      <g class="wd-editable" data-edit-kind="card-title" data-card-idx="${globalIdx}">`);
      out.push(`        <rect data-edit-hit="1" x="${(x + 10).toFixed(1)}" y="${y + 6}" width="${Math.max(40, cardW - 20).toFixed(1)}" height="${titleH}" rx="4" fill="transparent"/>`);
      let ty = y + 20;
      for (const tl of titleLines) {
        out.push(
          `        <text x="${(x + 14).toFixed(1)}" y="${ty}" font-family='${FONT_SANS}' font-size="11.5" font-weight="700" fill="${theme.text}">${escXml(tl)}</text>`
        );
        ty += 16;
      }
      out.push('      </g>');
      const bodyStartY = ty - 10;
      const bodyH = Math.max(20, row.rowH - (bodyStartY - y) - 4);
      out.push(`      <g class="wd-editable" data-edit-kind="card-body" data-card-idx="${globalIdx}">`);
      out.push(`        <rect data-edit-hit="1" x="${(x + 10).toFixed(1)}" y="${bodyStartY}" width="${Math.max(40, cardW - 20).toFixed(1)}" height="${bodyH}" rx="4" fill="transparent"/>`);
      if (bodyLines.length > 0) ty += 3;
      for (const bl of bodyLines) {
        out.push(
          `        <text x="${(x + 14).toFixed(1)}" y="${ty}" font-family='${FONT_SANS}' font-size="10.5" fill="${theme.textSec}">${escXml(bl)}</text>`
        );
        ty += 15;
      }
      out.push('      </g>');
      out.push('    </g>');
      out.push('  </g>');
      x += cardW + row.gap;
    }
    y += row.rowH + row.gap;
  }
  return out;
}

/** Extract plain text from either a string or WaveDrom JsonML ['tspan', ...] */
function extractJsonMLText(val) {
  if (val == null) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (Array.isArray(val)) {
    return val
      .slice(1)
      .map((child) => (child && typeof child === 'object' && !Array.isArray(child) ? '' : extractJsonMLText(child)))
      .join('');
  }
  return '';
}

const DATA_CHARS = new Set(['=', '2', '3', '4', '5', '6', '7', '8', '9']);
const CLK_CHARS = new Set(['p', 'P', 'n', 'N']);
const BIT_CHARS = new Set(['0', '1', 'l', 'L', 'h', 'H', 'u', 'd']);

/**
 * Flatten nested WaveDrom `signal` arrays into an ordered list of render rows:
 * { kind: 'banner' | 'signal' | 'spacer', ... }
 */
function flattenSignals(signals, depth = 0, groupIndex = { count: 0 }) {
  const rows = [];
  if (!Array.isArray(signals)) return rows;

  for (const item of signals) {
    if (Array.isArray(item)) {
      const [groupName, ...children] = item;
      const idx = groupIndex.count++;
      if (typeof groupName === 'string' && groupName.trim().length > 0) {
        rows.push({ kind: 'banner', title: groupName, depth, bannerIdx: idx });
      }
      rows.push(...flattenSignals(children, depth + 1, groupIndex));
    } else if (item && typeof item === 'object') {
      if (Object.keys(item).length === 0 || (!item.name && !item.wave && !item.node)) {
        rows.push({ kind: 'spacer' });
      } else {
        rows.push({ kind: 'signal', sig: item, depth });
      }
    }
  }
  return rows;
}

/**
 * Tokenize a WaveDrom `wave` string into merged segments, respecting `.` and `|` repeats,
 * `data` consumption, `period`, and `phase`.
 */
function tokenizeWave(sig) {
  const rawWave = typeof sig.wave === 'string' ? sig.wave : '';
  const wave = rawWave.length > 512 ? rawWave.slice(0, 512) : rawWave;
  const rawPeriod = typeof sig.period === 'number' && Number.isFinite(sig.period) && sig.period > 0 ? sig.period : 1;
  const period = Math.max(0.125, Math.min(16, rawPeriod));
  const rawPhase = typeof sig.phase === 'number' && Number.isFinite(sig.phase) ? sig.phase : 0;
  const phase = Math.max(-64, Math.min(64, rawPhase));

  let dataList = [];
  if (Array.isArray(sig.data)) {
    dataList = sig.data.map((d) => String(d));
  } else if (typeof sig.data === 'string' && sig.data.trim().length > 0) {
    dataList = sig.data.trim().split(/\s+/);
  }

  const segments = [];
  const gaps = []; // cycle positions where '|' gap markers appear
  let dataIdx = 0;

  for (let i = 0; i < wave.length; i++) {
    const ch = wave[i];
    const cStart = i * period - phase;
    const cEnd = (i + 1) * period - phase;

    if (ch === '.' || ch === '|') {
      if (ch === '|') gaps.push((cStart + cEnd) / 2);
      if (segments.length > 0) {
        const prev = segments[segments.length - 1];
        if (CLK_CHARS.has(prev.type)) {
          // Extending a clock adds another clock cycle of the same type
          segments.push({ type: prev.type, start: cStart, end: cEnd, period, label: '' });
        } else {
          prev.end = cEnd;
        }
      } else {
        segments.push({ type: 'x', start: cStart, end: cEnd, period, label: '' });
      }
      continue;
    }

    let label = '';
    if (DATA_CHARS.has(ch)) {
      label = dataIdx < dataList.length ? dataList[dataIdx++] : '';
    }
    segments.push({ type: ch, start: cStart, end: cEnd, period, label });
  }

  const totalCycles = wave.length > 0 ? Math.max(1, Math.ceil(wave.length * period - phase)) : 0;
  return { segments, gaps, totalCycles, period, phase };
}

/**
 * Parse a WaveDrom edge specification string like "a~>b Tx 1 AR → R" or "c-|d label".
 */
function parseEdgeSpec(raw) {
  const str = String(raw || '').trim();
  const match = str.match(/^(\S)([~<>|-]+|\+)(\S)(?:\s+(.*))?$/);
  if (!match) return null;
  const [, from, op, to, label = ''] = match;
  return { from, op, to, label: label.trim() };
}

/**
 * Resolve WaveDrom skin name to our theme object.
 */
function pickTheme(doc, overrideThemeId) {
  if (overrideThemeId && THEMES[overrideThemeId]) return THEMES[overrideThemeId];
  const skin = doc?.config?.skin;
  if (skin && THEMES[skin]) return THEMES[skin];
  if (skin === 'default' || skin === 'narrow' || skin === 'lowkey') return THEMES.classic;
  return THEMES['studio-light'];
}

/**
 * Render a complete WaveDrom WaveJSON document to a self-contained SVG string.
 */
export function renderWaveSVG(doc, options = {}) {
  const theme = pickTheme(doc, options.theme);
  const showClockArrows = options.showClockArrows !== false;
  const showGrid = options.showGrid !== false;
  const useTcq = options.tcqSlope !== false && theme.id !== 'classic';

  const studio = doc?.studio && typeof doc.studio === 'object' ? doc.studio : {};
  const head = doc?.head && typeof doc.head === 'object' ? doc.head : {};
  const foot = doc?.foot && typeof doc.foot === 'object' ? doc.foot : {};
  const config = doc?.config && typeof doc.config === 'object' ? doc.config : {};

  const rawHscale = typeof config.hscale === 'number' && Number.isFinite(config.hscale) && config.hscale > 0 ? config.hscale : 1;
  const hscale = Math.max(0.25, Math.min(4, rawHscale));
  const CW = Math.round(64 * hscale * (options.scaleMultiplier || 1));
  const TCQ = useTcq ? 2.5 : 0;
  const ROW_H = 22;
  const ROW_STEP = 36;
  const BANNER_H = 28;
  const SPACER_H = 18;

  const rows = flattenSignals(doc?.signal || []).slice(0, 200);
  const tokenized = rows.map((r) => (r.kind === 'signal' ? tokenizeWave(r.sig) : null));

  let maxCycles = 0;
  for (const t of tokenized) {
    if (t && t.totalCycles > maxCycles) maxCycles = t.totalCycles;
  }
  // Account for phases or seams extending cycles (clamped to prevent client-side DoS)
  if (Array.isArray(studio.phases)) {
    for (const p of studio.phases) {
      if (typeof p.end === 'number' && Number.isFinite(p.end) && p.end > maxCycles) {
        maxCycles = Math.ceil(p.end);
      }
    }
  }
  if (maxCycles === 0) maxCycles = 8;
  maxCycles = Math.min(256, Math.max(1, maxCycles));

  // Compute left label width dynamically from longest signal name + optional direction badges
  const hasAnyDir = rows.some((r) => r.kind === 'signal' && r.sig.dir);
  let maxNameLen = 8;
  for (const r of rows) {
    if (r.kind === 'signal' && r.sig.name) {
      maxNameLen = Math.max(maxNameLen, String(r.sig.name).length);
    }
  }
  const labelRightX = Math.max(hasAnyDir ? 186 : 136, (hasAnyDir ? 88 : 38) + maxNameLen * 7.8);
  const X0 = Math.round(labelRightX + 18);
  const X_END = X0 + maxCycles * CW;
  const RIGHT_PAD = 42;
  const W = Math.max(760, X_END + RIGHT_PAD);

  // Header & top section geometry (clean Title + Subtitle only, zero legend clutter)
  const titleText = studio.title ?? extractJsonMLText(head.text);
  const subtitleText = studio.subtitle ?? (typeof head.subtitle === 'string' ? head.subtitle : '');
  const hasHeader = Boolean(titleText || subtitleText);

  const phases = Array.isArray(studio.phases) ? studio.phases : [];
  const seams = Array.isArray(studio.seams) ? studio.seams : [];
  const hasTopTicks = head.tick !== undefined || head.tock !== undefined || Boolean(studio.showCycleLabels);
  const hasFootTicks = foot.tick !== undefined || foot.tock !== undefined;
  const footText = extractJsonMLText(foot.text);
  const infoCards = Array.isArray(studio.cards) ? studio.cards : [];

  let cursorY = 18;
  const headerTopY = cursorY;
  if (hasHeader) {
    cursorY += subtitleText ? 50 : 34;
  }
  const headerDividerY = hasHeader ? cursorY : null;
  if (hasHeader) cursorY += 10;

  const phaseY = phases.length > 0 ? cursorY : null;
  if (phases.length > 0) cursorY += 28;

  const seamPillY = seams.length > 0 ? cursorY : null;
  if (seams.length > 0) cursorY += 18;

  const tickLabelY = hasTopTicks ? cursorY + 12 : null;
  if (hasTopTicks) cursorY += 18;

  const GRID_TOP = cursorY;
  cursorY += 8;

  // Lay out rows and record y coordinates
  const rowLayout = [];
  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    if (r.kind === 'banner') {
      if (idx > 0) cursorY += 6;
      rowLayout.push({ ...r, y: cursorY });
      cursorY += BANNER_H;
    } else if (r.kind === 'spacer') {
      rowLayout.push({ ...r, y: cursorY });
      cursorY += SPACER_H;
    } else {
      rowLayout.push({ ...r, y: cursorY, tok: tokenized[idx] });
      cursorY += ROW_STEP;
    }
  }

  const GRID_BOT = Math.max(GRID_TOP + 40, cursorY - 6);
  let afterGridY = GRID_BOT + 8;

  const footTickY = hasFootTicks ? afterGridY + 11 : null;
  if (hasFootTicks) afterGridY += 20;

  const footTextY = footText ? afterGridY + 12 : null;
  if (footText) afterGridY += 22;

  const cardsY = infoCards.length > 0 ? afterGridY + 6 : null;
  const cardsLayout = layoutInfoCards(infoCards, W - 56);
  if (infoCards.length > 0) {
    afterGridY = cardsY + cardsLayout.totalHeight + 16;
  }

  const H = Math.max(180, afterGridY + 10);
  const xc = (cycle) => X0 + cycle * CW;

  // Collect named `node` coordinates across all signal rows
  const nodeMap = new Map();
  for (const item of rowLayout) {
    if (item.kind !== 'signal' || typeof item.sig.node !== 'string') continue;
    const nodeStr = item.sig.node;
    const { period, phase } = item.tok;
    for (let i = 0; i < nodeStr.length; i++) {
      const ch = nodeStr[i];
      if (ch === '.' || ch === ' ') continue;
      // In WaveDrom, node characters align at the start of each tick slot (with optional TCQ)
      const nx = xc(i * period - phase);
      const ny = item.y + ROW_H / 2;
      nodeMap.set(ch, { x: nx, y: ny, yTop: item.y, yBot: item.y + ROW_H });
    }
  }

  const uid = `wd_${Math.random().toString(36).slice(2, 8)}`;
  const out = [];

  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escXml(titleText || 'WaveDrom Timing Diagram')}">`
  );

  // Defs: hatch pattern, clip path, arrowheads, shadow
  out.push(`  <defs>
    <pattern id="${uid}_hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="${theme.idleFill}"/>
      <line x1="0" y1="0" x2="0" y2="8" stroke="${theme.idleHatch}" stroke-width="2.2"/>
    </pattern>
    <clipPath id="${uid}_waveClip">
      <rect x="${X0}" y="${GRID_TOP - 4}" width="${X_END - X0 + 2}" height="${GRID_BOT - GRID_TOP + 12}"/>
    </clipPath>
    <marker id="${uid}_arrowEnd" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="context-stroke"/>
    </marker>
    <marker id="${uid}_arrowStart" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M 9 1.5 L 1.5 5 L 9 8.5 z" fill="context-stroke"/>
    </marker>
    <filter id="${uid}_shadow" x="-2%" y="-5%" width="104%" height="118%">
      <feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-color="#0F172A" flood-opacity="0.07"/>
    </filter>
  </defs>`);

  // Outer canvas frame
  out.push(
    `  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>`
  );

  // --- HEADER (Clean Editorial Title & Subtitle) ---
  if (hasHeader) {
    if (titleText) {
      out.push(
        `  <text class="wd-editable" data-edit-kind="title" x="28" y="${headerTopY + 18}" font-family='${FONT_SANS}' font-size="18.5" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>`
      );
    }
    if (subtitleText) {
      out.push(
        `  <text class="wd-editable" data-edit-kind="subtitle" x="28" y="${headerTopY + 37}" font-family='${FONT_SANS}' font-size="12" fill="${theme.textSec}">${escXml(subtitleText)}</text>`
      );
    }

    out.push(
      `  <line x1="24" y1="${headerDividerY}" x2="${W - 24}" y2="${headerDividerY}" stroke="${theme.divider}" stroke-width="1"/>`
    );
  }

  // --- OPTIONAL PHASE TINT BANDS (behind waveforms) ---
  if (phases.length > 0) {
    const signalRows = rowLayout.filter((r) => r.kind === 'signal');
    for (const p of phases) {
      if (p.tintRows && Array.isArray(p.tintRows) && p.tintRows.length === 2) {
        const [rStart, rEnd] = p.tintRows;
        const first = signalRows[rStart];
        const last = signalRows[rEnd];
        if (first && last) {
          const col = resolveColorSlot(theme, p.color || '3');
          const x1 = xc(p.start);
          const w = Math.max(4, (p.end - p.start) * CW);
          out.push(
            `  <rect x="${x1.toFixed(1)}" y="${first.y - 6}" width="${w.toFixed(1)}" height="${last.y + ROW_H + 6 - (first.y - 6)}" fill="${col.tint}" opacity="0.72"/>`
          );
        }
      }
    }
  }

  // --- CRISP MINIMAL PHASE SPAN BRACKETS ---
  if (phases.length > 0 && phaseY !== null) {
    for (const p of phases) {
      const col = resolveColorSlot(theme, p.color || '3');
      const x1 = xc(p.start) + 2.5;
      const x2 = Math.max(x1 + 16, xc(p.end) - 2.5);
      const w = x2 - x1;
      const yRule = phaseY + 20;
      const lbl = String(p.label || '');
      const fs = lbl.length * 6.2 > w - 4 ? 9.8 : 10.8;

      // Subtle architectural end-tick bracket + 2px accent rule
      out.push(
        `  <path d="M ${x1.toFixed(1)} ${yRule - 4} L ${x1.toFixed(1)} ${yRule} L ${x2.toFixed(1)} ${yRule} L ${x2.toFixed(1)} ${yRule - 4}" fill="none" stroke="${col.stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
      );
      out.push(
        `  <text x="${((x1 + x2) / 2).toFixed(1)}" y="${yRule - 6.5}" text-anchor="middle" font-family='${FONT_SANS}' font-size="${fs}" font-weight="600" letter-spacing="0.015em" fill="${col.text}">${escXml(lbl)}</text>`
      );
    }
  }

  // --- TRANSITION SEAM MARKERS (e.g. 0-gap vertical lines & pills) ---
  const seamCycles = new Set();
  for (const s of seams) {
    seamCycles.add(s.cycle);
    const sx = xc(s.cycle);
    const sStroke = s.color ? resolveColorSlot(theme, s.color).stroke : theme.seamStroke;
    out.push(
      `  <line x1="${sx.toFixed(1)}" y1="${GRID_TOP}" x2="${sx.toFixed(1)}" y2="${GRID_BOT}" stroke="${sStroke}" stroke-width="1.35" stroke-dasharray="4 3" opacity="0.75"/>`
    );
    if (s.label && seamPillY !== null) {
      const pw = Math.max(42, String(s.label).length * 6.5 + 14);
      out.push(
        `  <rect x="${(sx - pw / 2).toFixed(1)}" y="${seamPillY}" width="${pw.toFixed(1)}" height="15" rx="4" fill="${theme.seamBg}" stroke="${theme.seamBorder}" stroke-width="0.9"/>`
      );
      out.push(
        `  <text x="${sx.toFixed(1)}" y="${seamPillY + 11}" text-anchor="middle" font-family='${FONT_SANS}' font-size="10" font-weight="700" fill="${theme.seamText}">${escXml(s.label)}</text>`
      );
    }
  }

  // --- VERTICAL CYCLE GRID & HEAD/FOOT TICKS ---
  for (let i = 0; i <= maxCycles; i++) {
    const x = xc(i);
    if (showGrid && !seamCycles.has(i)) {
      out.push(
        `  <line x1="${x.toFixed(1)}" y1="${GRID_TOP}" x2="${x.toFixed(1)}" y2="${GRID_BOT}" stroke="${theme.grid}" stroke-width="1" stroke-dasharray="3 4"/>`
      );
    }
  }

  const renderTickRow = (cfg, yBase, fallbackPrefix) => {
    if (yBase === null) return;
    const every = typeof cfg.every === 'number' && cfg.every > 0 ? cfg.every : 1;
    if (cfg.tick !== undefined || fallbackPrefix) {
      const startVal = typeof cfg.tick === 'number' ? cfg.tick : 0;
      const prefix = typeof cfg.tick === 'string' ? cfg.tick : fallbackPrefix || '';
      const isPrefixNum = typeof cfg.tick === 'string' && /^\D*\d+$/.test(cfg.tick);
      let baseNum = startVal;
      let labelPrefix = prefix;
      if (isPrefixNum) {
        const m = cfg.tick.match(/^(\D*)(\d+)$/);
        labelPrefix = m[1];
        baseNum = parseInt(m[2], 10);
      }
      for (let i = 0; i <= maxCycles; i += every) {
        const lbl = `${labelPrefix}${baseNum + i}`;
        out.push(
          `  <text x="${xc(i).toFixed(1)}" y="${yBase}" text-anchor="middle" font-family='${FONT_MONO}' font-size="11" font-weight="500" fill="${theme.textMuted}">${escXml(lbl)}</text>`
        );
      }
    } else if (cfg.tock !== undefined) {
      const startVal = typeof cfg.tock === 'number' ? cfg.tock : 0;
      for (let i = 0; i < maxCycles; i += every) {
        const lbl = `${startVal + i}`;
        out.push(
          `  <text x="${(xc(i) + CW / 2).toFixed(1)}" y="${yBase}" text-anchor="middle" font-family='${FONT_MONO}' font-size="11" font-weight="500" fill="${theme.textMuted}">${escXml(lbl)}</text>`
        );
      }
    }
  };

  if (hasTopTicks) {
    renderTickRow(head, tickLabelY, head.tick === undefined && head.tock === undefined ? 'T' : '');
  }
  if (hasFootTicks) {
    renderTickRow(foot, footTickY, '');
  }

  // --- CHANNEL BANNERS & SIGNAL ROWS ---
  const bannerAccents = ['3', '4', '5', '2', '7', '6'];
  const allMarkers = [];

  for (const item of rowLayout) {
    if (item.kind === 'banner') {
      const accentSlot = resolveColorSlot(theme, bannerAccents[item.bannerIdx % bannerAccents.length]);
      const bx = 24 + item.depth * 10;
      const bw = Math.max(110, labelRightX - bx + 2);
      out.push(`  <g class="wd-editable" data-edit-kind="group" data-group-title="${escXml(item.title)}">`);
      out.push(`    <rect x="${bx}" y="${item.y}" width="${bw}" height="20" rx="4" fill="${theme.bannerBg}"/>`);
      out.push(`    <rect x="${bx}" y="${item.y}" width="4" height="20" rx="2" fill="${accentSlot.stroke}"/>`);
      out.push(
        `    <text x="${bx + 12}" y="${item.y + 13.5}" font-family='${FONT_SANS}' font-size="10.5" font-weight="700" letter-spacing="0.45" fill="${theme.textSec}">${escXml(item.title)}</text>`
      );
      out.push('  </g>');
      out.push(
        `  <line x1="${X0 - 6}" y1="${item.y + 10}" x2="${X_END}" y2="${item.y + 10}" stroke="${theme.divider}" stroke-width="1"/>`
      );
      continue;
    }
    if (item.kind === 'spacer') continue;

    const { sig, y, tok } = item;
    const yb = y + ROW_H;
    const ym = y + ROW_H / 2;

    // Row label & optional direction badge
    const accentColor = sig.accent ? resolveColorSlot(theme, sig.accent).stroke : theme.text;
    if (sig.name) {
      out.push(
        `  <text x="${labelRightX}" y="${(ym + 4).toFixed(1)}" text-anchor="end" font-family='${FONT_MONO}' font-size="12" font-weight="600" fill="${accentColor}">${escXml(sig.name)}</text>`
      );
    }
    if (sig.dir) {
      const isMS = String(sig.dir).toUpperCase().startsWith('M');
      const dStyle = isMS ? theme.dirMS : theme.dirSM;
      const dLabel = isMS ? 'M→S' : 'S→M';
      out.push(
        `  <rect x="28" y="${(y + 2.5).toFixed(1)}" width="36" height="17" rx="4" fill="${dStyle.bg}" stroke="${dStyle.border}" stroke-width="1"/>`
      );
      out.push(
        `  <text x="46" y="${(y + 14.5).toFixed(1)}" text-anchor="middle" font-family='${FONT_SANS}' font-size="10" font-weight="600" fill="${dStyle.text}">${dLabel}</text>`
      );
    }

    // Render waveform segments inside clipPath
    out.push(`  <g clip-path="url(#${uid}_waveClip)">`);
    const segs = tok.segments;
    const slope = useTcq ? 4 : 1.5;

    for (let sIdx = 0; sIdx < segs.length; sIdx++) {
      const seg = segs[sIdx];
      const prev = sIdx > 0 ? segs[sIdx - 1] : null;
      const next = sIdx + 1 < segs.length ? segs[sIdx + 1] : null;
      const x1 = xc(seg.start);
      const x2 = xc(seg.end);

      // 1. Clock tokens (p, P, n, N)
      if (CLK_CHARS.has(seg.type)) {
        const isPos = seg.type === 'p' || seg.type === 'P';
        const hasArrow = showClockArrows && (seg.type === 'P' || seg.type === 'N');
        const xm = (x1 + x2) / 2;
        const yFirst = isPos ? y : yb;
        const ySecond = isPos ? yb : y;
        const yStart = isPos ? yb : y;
        const pathD = `M ${x1.toFixed(1)} ${yStart.toFixed(1)} L ${x1.toFixed(1)} ${yFirst.toFixed(1)} L ${xm.toFixed(1)} ${yFirst.toFixed(1)} L ${xm.toFixed(1)} ${ySecond.toFixed(1)} L ${x2.toFixed(1)} ${ySecond.toFixed(1)}`;
        out.push(`    <path d="${pathD}" fill="none" stroke="${theme.clk}" stroke-width="1.8" stroke-linejoin="miter"/>`);
        if (hasArrow) {
          if (isPos) {
            out.push(
              `    <polygon points="${x1.toFixed(1)},${(ym - 4).toFixed(1)} ${(x1 - 3.5).toFixed(1)},${(ym + 2.5).toFixed(1)} ${(x1 + 3.5).toFixed(1)},${(ym + 2.5).toFixed(1)}" fill="${theme.clk}"/>`
            );
          } else {
            out.push(
              `    <polygon points="${x1.toFixed(1)},${(ym + 4).toFixed(1)} ${(x1 - 3.5).toFixed(1)},${(ym - 2.5).toFixed(1)} ${(x1 + 3.5).toFixed(1)},${(ym - 2.5).toFixed(1)}" fill="${theme.clk}"/>`
            );
          }
        }
        continue;
      }

      // 2. Data bus & unknown 'x'
      if (DATA_CHARS.has(seg.type) || seg.type === 'x') {
        const isX = seg.type === 'x';
        const col = isX
          ? { fill: `url(#${uid}_hatch)`, stroke: theme.idleStroke, text: theme.textMuted }
          : resolveColorSlot(theme, seg.type);
        const flatL = sIdx === 0 && seg.start <= 0;
        const flatR = sIdx === segs.length - 1 && seg.end >= maxCycles;
        const bx1 = flatL ? x1 : x1 + TCQ;
        const bx2 = flatR ? x2 : x2 + TCQ;
        const bev = Math.min(4.5, (bx2 - bx1) / 3);
        let pts;
        if (flatL && flatR) {
          pts = `${bx1.toFixed(1)},${y} ${bx2.toFixed(1)},${y} ${bx2.toFixed(1)},${yb} ${bx1.toFixed(1)},${yb}`;
        } else if (flatL) {
          pts = `${bx1.toFixed(1)},${y} ${(bx2 - bev).toFixed(1)},${y} ${bx2.toFixed(1)},${ym} ${(bx2 - bev).toFixed(1)},${yb} ${bx1.toFixed(1)},${yb}`;
        } else if (flatR) {
          pts = `${bx1.toFixed(1)},${ym} ${(bx1 + bev).toFixed(1)},${y} ${bx2.toFixed(1)},${y} ${bx2.toFixed(1)},${yb} ${(bx1 + bev).toFixed(1)},${yb}`;
        } else {
          pts = `${bx1.toFixed(1)},${ym} ${(bx1 + bev).toFixed(1)},${y} ${(bx2 - bev).toFixed(1)},${y} ${bx2.toFixed(1)},${ym} ${(bx2 - bev).toFixed(1)},${yb} ${(bx1 + bev).toFixed(1)},${yb}`;
        }
        out.push(
          `    <polygon points="${pts}" fill="${col.fill}" stroke="${col.stroke}" stroke-width="1.5" stroke-linejoin="round"/>`
        );
        if (seg.label) {
          const cx = (bx1 + bx2) / 2;
          const availW = bx2 - bx1 - 10;
          const fs = seg.label.length * 6.8 > availW ? 9.5 : 11;
          out.push(
            `    <text x="${cx.toFixed(1)}" y="${(ym + 4).toFixed(1)}" text-anchor="middle" font-family='${FONT_MONO}' font-size="${fs}" font-weight="600" fill="${col.text}">${escXml(seg.label)}</text>`
          );
        }
        continue;
      }

      // 3. High-Z ('z')
      if (seg.type === 'z') {
        const zx1 = sIdx === 0 ? x1 : x1 + TCQ;
        const zx2 = sIdx === segs.length - 1 ? x2 : x2 + TCQ;
        out.push(
          `    <line x1="${zx1.toFixed(1)}" y1="${ym.toFixed(1)}" x2="${zx2.toFixed(1)}" y2="${ym.toFixed(1)}" stroke="${theme.zStroke}" stroke-width="1.6" stroke-dasharray="5 3"/>`
        );
        continue;
      }

      // 4. 1-bit signals (0, 1, l, L, h, H, u, d)
      if (BIT_CHARS.has(seg.type)) {
        const isHigh = seg.type === '1' || seg.type === 'h' || seg.type === 'H' || seg.type === 'u';
        const isWeak = seg.type === 'u' || seg.type === 'd';
        const yLvl = isHigh ? y : yb;
        const prevBit = prev && BIT_CHARS.has(prev.type);
        const prevHigh = prevBit && (prev.type === '1' || prev.type === 'h' || prev.type === 'H' || prev.type === 'u');
        const nextBit = next && BIT_CHARS.has(next.type);
        const nextHigh = nextBit && (next.type === '1' || next.type === 'h' || next.type === 'H' || next.type === 'u');

        const strokeCol = sig.accent
          ? resolveColorSlot(theme, sig.accent).stroke
          : sig.dir === 'S->M' && String(sig.name || '').includes('READY')
          ? theme.readyStroke
          : theme.signalStroke;

        const hasRise = prevBit && !prevHigh && isHigh;
        const hasFall = prevBit && prevHigh && !isHigh;
        const nextFall = nextBit && isHigh && !nextHigh;

        const sx1 = sIdx === 0 ? x1 : x1 + TCQ;
        const sx2 = sIdx === segs.length - 1 ? x2 : x2 + TCQ;

        // Optional shading under HIGH pulse
        if (isHigh && !isWeak && theme.id !== 'classic') {
          const cycleStartInt = Math.floor(seg.start);
          const cycleEndInt = Math.ceil(seg.end);
          for (let cyc = cycleStartInt; cyc < cycleEndInt; cyc++) {
            const cL = Math.max(seg.start, cyc);
            const cR = Math.min(seg.end, cyc + 1);
            let fillCol = theme.highFill;
            if (sig.fills && typeof sig.fills === 'object' && sig.fills[cyc] !== undefined) {
              fillCol = resolveColorSlot(theme, sig.fills[cyc]).fill;
            } else if (sig.accent) {
              fillCol = resolveColorSlot(theme, sig.accent).fill;
            }
            if (fillCol && fillCol !== 'transparent') {
              const pL = cL === seg.start ? sx1 : xc(cL) + TCQ;
              const pR = cR === seg.end ? sx2 : xc(cR) + TCQ;
              const lBot = cL === seg.start && hasRise ? pL - slope / 2 : pL;
              const lTop = cL === seg.start && hasRise ? pL + slope / 2 : pL;
              const rTop = cR === seg.end && nextFall ? pR - slope / 2 : pR;
              const rBot = cR === seg.end && nextFall ? pR + slope / 2 : pR;
              out.push(
                `    <polygon points="${lBot.toFixed(1)},${yb} ${lTop.toFixed(1)},${y} ${rTop.toFixed(1)},${y} ${rBot.toFixed(1)},${yb}" fill="${fillCol}" stroke="none"/>`
              );
            }
          }
        }

        // Build trace path
        let d = '';
        if (hasRise) {
          d = `M ${(sx1 - slope / 2).toFixed(1)} ${yb} L ${(sx1 + slope / 2).toFixed(1)} ${y} L ${(nextFall ? sx2 - slope / 2 : sx2).toFixed(1)} ${y}`;
        } else if (hasFall) {
          d = `M ${(sx1 - slope / 2).toFixed(1)} ${y} L ${(sx1 + slope / 2).toFixed(1)} ${yb} L ${(nextBit && !isHigh && nextHigh ? sx2 - slope / 2 : sx2).toFixed(1)} ${yb}`;
        } else {
          const endX = nextBit && isHigh !== nextHigh ? sx2 - slope / 2 : sx2;
          d = `M ${sx1.toFixed(1)} ${yLvl} L ${endX.toFixed(1)} ${yLvl}`;
        }
        const dashAttr = isWeak ? ' stroke-dasharray="4 3"' : '';
        out.push(
          `    <path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`
        );

        // H / L edge arrows
        if (seg.type === 'H') {
          out.push(
            `    <polygon points="${sx1.toFixed(1)},${(ym - 4).toFixed(1)} ${(sx1 - 3.5).toFixed(1)},${(ym + 2.5).toFixed(1)} ${(sx1 + 3.5).toFixed(1)},${(ym + 2.5).toFixed(1)}" fill="${strokeCol}"/>`
          );
        } else if (seg.type === 'L') {
          out.push(
            `    <polygon points="${sx1.toFixed(1)},${(ym + 4).toFixed(1)} ${(sx1 - 3.5).toFixed(1)},${(ym - 2.5).toFixed(1)} ${(sx1 + 3.5).toFixed(1)},${(ym - 2.5).toFixed(1)}" fill="${strokeCol}"/>`
          );
        }
      }
    }

    // Gap break symbols ('|')
    for (const gCycle of tok.gaps) {
      const gx = xc(gCycle);
      const d1 = `M ${(gx - 3).toFixed(1)} ${y - 2} C ${(gx - 6).toFixed(1)} ${ym - 3}, ${gx.toFixed(1)} ${ym + 3}, ${(gx - 3).toFixed(1)} ${yb + 2}`;
      const d2 = `M ${(gx + 3).toFixed(1)} ${y - 2} C ${gx.toFixed(1)} ${ym - 3}, ${(gx + 6).toFixed(1)} ${ym + 3}, ${(gx + 3).toFixed(1)} ${yb + 2}`;
      out.push(`    <path d="${d1} L ${(gx + 3).toFixed(1)} ${yb + 2} C ${(gx + 6).toFixed(1)} ${ym + 3}, ${gx.toFixed(1)} ${ym - 3}, ${(gx + 3).toFixed(1)} ${y - 2} Z" fill="${theme.bg}" stroke="none"/>`);
      out.push(`    <path d="${d1}" fill="none" stroke="${theme.signalStroke}" stroke-width="1.3"/>`);
      out.push(`    <path d="${d2}" fill="none" stroke="${theme.signalStroke}" stroke-width="1.3"/>`);
    }

    out.push('  </g>');

    // Collect optional handshake/transition dot markers on this signal
    if (Array.isArray(sig.markers)) {
      for (const m of sig.markers) {
        const mCycle = typeof m === 'number' ? m : m.cycle;
        const mCol = typeof m === 'object' && m.color ? resolveColorSlot(theme, m.color).stroke : resolveColorSlot(theme, sig.accent || '3').stroke;
        allMarkers.push({ x: xc(mCycle), y: y, color: mCol });
      }
    }
  }

  // --- HANDSHAKE / TRANSITION DOTS ---
  for (const m of allMarkers) {
    out.push(
      `  <circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="4.2" fill="${m.color}" stroke="${theme.dotHalo}" stroke-width="1.6"/>`
    );
  }

  // --- WAVEDROM EDGES (node-to-node arrows, curves, orthogonal paths & labels) ---
  if (Array.isArray(doc?.edge)) {
    const edgeColors = ['3', '4', '5', '2', '6'];
    doc.edge.forEach((rawEdge, idx) => {
      const parsed = parseEdgeSpec(rawEdge);
      if (!parsed) return;
      const a = nodeMap.get(parsed.from);
      const b = nodeMap.get(parsed.to);
      if (!a || !b) return;

      const op = parsed.op;
      const hasStartArrow = op.startsWith('<');
      const hasEndArrow = op.endsWith('>');
      const isCurved = op.includes('~');
      const isOrthoVH = op.includes('|-');
      const isOrthoHV = op.includes('-|');
      const isDoubleOrtho = op.includes('-|-');

      const colSlot = resolveColorSlot(theme, edgeColors[idx % edgeColors.length]);
      const strokeCol = theme.id === 'classic' ? theme.edgeStroke : colSlot.stroke;

      let d = '';
      let lx = (a.x + b.x) / 2;
      let ly = (a.y + b.y) / 2;
      const isSameRow = Math.abs(a.y - b.y) < 4;

      if (isSameRow) {
        // Route same-row edges as a sleek arch cleanly inside the 14px inter-row gutter
        const yEdge = a.yTop - 1;
        const archLift = 11;
        d = `M ${a.x.toFixed(1)} ${yEdge.toFixed(1)} Q ${lx.toFixed(1)} ${(yEdge - archLift).toFixed(1)}, ${b.x.toFixed(1)} ${yEdge.toFixed(1)}`;
        ly = a.yTop - 7;
      } else if (isDoubleOrtho) {
        const mx = (a.x + b.x) / 2;
        d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${mx.toFixed(1)} ${a.y.toFixed(1)} L ${mx.toFixed(1)} ${b.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
        lx = mx;
        ly = (a.y + b.y) / 2;
      } else if (isOrthoVH) {
        d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${a.x.toFixed(1)} ${b.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
        lx = (a.x + b.x) / 2;
        ly = b.yTop - 7;
      } else if (isOrthoHV) {
        d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
        lx = (a.x + b.x) / 2;
        ly = a.yTop - 7;
      } else if (isCurved) {
        // Anchor on bottom/top edge of source row so curves never slash through source bus text
        const goingDown = b.y > a.y;
        const sy = goingDown ? a.yBot : a.yTop;
        const ty = b.y;
        const dx = b.x - a.x;
        const c1x = a.x + dx * 0.42;
        const c2x = b.x - dx * 0.42;
        d = `M ${a.x.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${sy.toFixed(1)}, ${c2x.toFixed(1)} ${ty.toFixed(1)}, ${b.x.toFixed(1)} ${ty.toFixed(1)}`;
        lx = (a.x + b.x) / 2;
        ly = (sy + ty) / 2;
      } else {
        d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      }

      // For cross-row labels, nudge out of any signal row band into the nearest inter-row gutter
      let inGutter = isSameRow;
      if (!isSameRow && parsed.label) {
        for (const row of rowLayout) {
          if (row.kind !== 'signal') continue;
          if (ly >= row.y - 2 && ly <= row.y + ROW_H + 2) {
            const distTop = Math.abs(ly - row.y);
            const distBot = Math.abs(ly - (row.y + ROW_H));
            ly = distTop <= distBot ? row.y - 7 : row.y + ROW_H + 7;
            inGutter = true;
            break;
          }
        }
      }

      const mStart = hasStartArrow ? ` marker-start="url(#${uid}_arrowStart)"` : '';
      const mEnd = hasEndArrow ? ` marker-end="url(#${uid}_arrowEnd)"` : '';
      const dash = op.includes('+') ? '' : ' stroke-dasharray="4 3"';
      out.push(
        `  <path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="1.5"${dash}${mStart}${mEnd}/>`
      );

      if (parsed.label) {
        const fs = inGutter ? 9 : 10;
        const ph = inGutter ? 13 : 16;
        const pw = Math.max(40, parsed.label.length * (fs * 0.62) + 14);
        out.push(
          `  <rect x="${(lx - pw / 2).toFixed(1)}" y="${(ly - ph / 2).toFixed(1)}" width="${pw.toFixed(1)}" height="${ph}" rx="3.5" fill="${theme.edgeLabelBg}" stroke="${strokeCol}" stroke-width="0.95"/>`
        );
        out.push(
          `  <text x="${lx.toFixed(1)}" y="${(ly + (inGutter ? 2.8 : 3.2)).toFixed(1)}" text-anchor="middle" font-family='${FONT_SANS}' font-size="${fs}" font-weight="700" fill="${colSlot.text}">${escXml(parsed.label)}</text>`
        );
      }
    });
  }

  // --- OPTIONAL FOOT TEXT ---
  if (footText && footTextY !== null) {
    out.push(
      `  <text x="${(W / 2).toFixed(1)}" y="${footTextY}" text-anchor="middle" font-family='${FONT_SANS}' font-size="12" font-weight="500" fill="${theme.textSec}">${escXml(footText)}</text>`
    );
  }

  // --- OPTIONAL FOOTER INFO CARDS (auto-wrapping & multi-row) ---
  if (infoCards.length > 0 && cardsY !== null) {
    out.push(...renderInfoCardsSVG(cardsLayout, cardsY, 28, theme, uid));
  }

  // Build per-cycle logic-analyzer snapshot for interactive hover crosshair
  const cycleSnapshots = [];
  for (let c = 0; c < maxCycles; c++) {
    const entries = [];
    for (const item of rowLayout) {
      if (item.kind !== 'signal' || !item.sig.name) continue;
      const seg = item.tok.segments.find((s) => c + 0.01 >= s.start && c + 0.01 < s.end);
      if (!seg) continue;
      let val = seg.label || seg.type;
      if (seg.type === 'p' || seg.type === 'P') val = '↑';
      else if (seg.type === 'n' || seg.type === 'N') val = '↓';
      else if (seg.type === 'x') val = 'X';
      else if (seg.type === 'z') val = 'Z';
      entries.push({ name: item.sig.name, val, type: seg.type });
    }
    cycleSnapshots.push(entries);
  }

  out.push('</svg>');
  return {
    svg: out.join('\n'),
    width: W,
    height: H,
    cycles: maxCycles,
    signalCount: rows.filter((r) => r.kind === 'signal').length,
    meta: {
      x0: X0,
      cw: CW,
      cycles: maxCycles,
      gridTop: GRID_TOP,
      gridBot: GRID_BOT,
      cycleSnapshots,
    },
  };
}
