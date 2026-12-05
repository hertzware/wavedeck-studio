/**
 * 100% WaveDrom BitField (`reg`) CSR -> SVG rendering engine
 * with Studio Light / Studio Dark / Classic WaveDrom skins and optional
 * title, subtitle, legend, and footer info cards.
 */

import { FONT_MONO, FONT_SANS, THEMES, resolveColorSlot } from './themes.js';
import { escXml, layoutInfoCards, renderInfoCardsSVG } from './waveEngine.js';

function pickTheme(doc, overrideThemeId) {
  if (overrideThemeId && THEMES[overrideThemeId]) return THEMES[overrideThemeId];
  const skin = doc?.config?.skin;
  if (skin && THEMES[skin]) return THEMES[skin];
  if (skin === 'default' || skin === 'narrow' || skin === 'lowkey') return THEMES.classic;
  return THEMES['studio-light'];
}

/**
 * Map WaveDrom BitField `type` (0..7 or string) to a theme color slot.
 */
function resolveFieldColor(theme, field) {
  if (field.name === undefined || field.name === null || field.name === '') {
    return null; // Reserved / hatched
  }
  const t = field.type;
  if (t === undefined || t === null) return theme.palette['='];
  // Standard WaveDrom BitField type numbers: 0..7
  const mapNum = {
    0: '=',
    1: '9', // Red
    2: '2', // Amber
    3: '3', // Blue
    4: '4', // Teal
    5: '5', // Violet
    6: '7', // Emerald
    7: '6', // Rose
    8: '8', // Sky
    9: '9',
  };
  if (typeof t === 'number' && mapNum[t] !== undefined) {
    return theme.palette[mapNum[t]] || theme.palette['='];
  }
  return resolveColorSlot(theme, t);
}

/**
 * Render a WaveDrom BitField (`reg`) document to a self-contained SVG string.
 */
export function renderBitFieldSVG(doc, options = {}) {
  const theme = pickTheme(doc, options.theme);
  const reg = Array.isArray(doc?.reg) ? doc.reg : [];
  const cfg = doc?.config && typeof doc.config === 'object' ? doc.config : {};
  const studio = doc?.studio && typeof doc.studio === 'object' ? doc.studio : {};

  // Compute bit ranges (WaveDrom reg array is LSB-first)
  let totalBitsFromFields = 0;
  const fields = [];
  for (const raw of reg.slice(0, 256)) {
    if (!raw || typeof raw !== 'object') continue;
    const width = Math.min(1024, Math.max(1, Math.floor(Number(raw.bits) || 1)));
    const lsb = totalBitsFromFields;
    const msb = lsb + width - 1;
    fields.push({
      lsb,
      msb,
      bits: width,
      name: raw.name !== undefined && raw.name !== null ? String(raw.name) : '',
      attr: raw.attr,
      type: raw.type,
      rotate: typeof raw.rotate === 'number' ? raw.rotate : null,
    });
    totalBitsFromFields += width;
  }

  const rawTotalBits = typeof cfg.bits === 'number' && Number.isFinite(cfg.bits) && cfg.bits > 0 ? Math.floor(cfg.bits) : totalBitsFromFields || 32;
  const totalBits = Math.min(1024, Math.max(1, rawTotalBits));
  const rawLanes = typeof cfg.lanes === 'number' && Number.isFinite(cfg.lanes) && cfg.lanes > 0 ? Math.floor(cfg.lanes) : totalBits > 32 ? 2 : 1;
  const lanes = Math.min(32, Math.max(1, rawLanes));
  const bitsPerLane = Math.ceil(totalBits / lanes);
  const hflip = Boolean(cfg.hflip);
  const vflip = Boolean(cfg.vflip);
  const bigendian = Boolean(cfg.bigendian);
  const compact = Boolean(cfg.compact);

  const PAD_X = 32;
  const laneW =
    typeof cfg.hspace === 'number' && Number.isFinite(cfg.hspace) && cfg.hspace >= 300
      ? Math.min(4096, Math.round(cfg.hspace))
      : Math.max(760, Math.min(1120, bitsPerLane * 34));
  const W = laneW + PAD_X * 2;
  const bitW = laneW / bitsPerLane;

  const boxH = compact ? 38 : 48;
  const attrMaxRows = Math.max(
    1,
    ...fields.map((f) => (Array.isArray(f.attr) ? f.attr.length : f.attr ? 1 : 0))
  );
  const laneStep = (compact ? 68 : 82) + Math.max(0, attrMaxRows - 1) * 16;

  // Header & Footer geometry (clean Title + Subtitle only)
  const titleText = studio.title || (typeof doc?.head?.text === 'string' ? doc.head.text : '');
  const subtitleText = studio.subtitle || (typeof doc?.head?.subtitle === 'string' ? doc.head.subtitle : '');
  const infoCards = Array.isArray(studio.cards) ? studio.cards : [];
  const hasHeader = Boolean(titleText || subtitleText);

  let cursorY = 18;
  const headerTopY = cursorY;
  if (hasHeader) {
    cursorY += subtitleText ? 50 : 34;
  }
  const headerDividerY = hasHeader ? cursorY : null;
  if (hasHeader) cursorY += 16;

  const lanesStartY = cursorY;
  cursorY += lanes * laneStep + 8;

  const cardsY = infoCards.length > 0 ? cursorY + 4 : null;
  const cardsLayout = layoutInfoCards(infoCards, W - 56);
  if (infoCards.length > 0) {
    cursorY = cardsY + cardsLayout.totalHeight + 16;
  }

  const H = Math.max(180, cursorY + 12);
  const uid = `csr_${Math.random().toString(36).slice(2, 8)}`;
  const out = [];

  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escXml(titleText || 'CSR BitField Diagram')}">`
  );

  out.push(`  <defs>
    <pattern id="${uid}_hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="${theme.idleFill}"/>
      <line x1="0" y1="0" x2="0" y2="8" stroke="${theme.idleHatch}" stroke-width="2.2"/>
    </pattern>
    <filter id="${uid}_shadow" x="-2%" y="-5%" width="104%" height="118%">
      <feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-color="#0F172A" flood-opacity="0.07"/>
    </filter>
  </defs>`);

  // Outer canvas
  out.push(
    `  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>`
  );

  // Header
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

  // Render each lane
  for (let laneIdx = 0; laneIdx < lanes; laneIdx++) {
    // By default, WaveDrom puts highest-bit lane at top (MSB lane first), unless vflip is true
    const logicalLane = vflip ? laneIdx : lanes - 1 - laneIdx;
    const laneLsb = logicalLane * bitsPerLane;
    const laneMsb = Math.min(totalBits - 1, laneLsb + bitsPerLane - 1);
    const ly = lanesStartY + laneIdx * laneStep;
    const boxY = ly + 18;

    // Bit index helper: column 0..bitsPerLane-1 from left to right
    const bitToCol = (bitIdx) => {
      const local = bitIdx - laneLsb; // 0 .. bitsPerLane-1
      return hflip ? local : bitsPerLane - 1 - local;
    };

    // Draw bit index ticks & numbers along top of lane
    for (let b = laneLsb; b <= laneMsb; b++) {
      const colIdx = bitToCol(b);
      const bx = PAD_X + colIdx * bitW;
      const dispBit = bigendian ? totalBits - 1 - b : b;
      const showEvery = bitsPerLane > 32 ? 2 : 1;
      if (b === laneLsb || b === laneMsb || b % showEvery === 0) {
        out.push(
          `  <text x="${(bx + bitW / 2).toFixed(1)}" y="${ly + 12}" text-anchor="middle" font-family='${FONT_MONO}' font-size="10" font-weight="500" fill="${theme.textMuted}">${dispBit}</text>`
        );
      }
    }

    // Outer lane background frame
    out.push(
      `  <rect x="${PAD_X}" y="${boxY}" width="${laneW}" height="${boxH}" rx="6" fill="url(#${uid}_hatch)" stroke="${theme.border}" stroke-width="1.2"/>`
    );

    // Subtle internal 1-bit tick marks on top/bottom edges
    for (let c = 1; c < bitsPerLane; c++) {
      const tx = PAD_X + c * bitW;
      out.push(
        `  <line x1="${tx.toFixed(1)}" y1="${boxY}" x2="${tx.toFixed(1)}" y2="${boxY + 5}" stroke="${theme.grid}" stroke-width="1"/>`
      );
      out.push(
        `  <line x1="${tx.toFixed(1)}" y1="${boxY + boxH - 5}" x2="${tx.toFixed(1)}" y2="${boxY + boxH}" stroke="${theme.grid}" stroke-width="1"/>`
      );
    }

    // Draw fields overlapping this lane
    for (const f of fields) {
      const segLsb = Math.max(f.lsb, laneLsb);
      const segMsb = Math.min(f.msb, laneMsb);
      if (segLsb > segMsb) continue;

      const cA = bitToCol(segLsb);
      const cB = bitToCol(segMsb);
      const colLeft = Math.min(cA, cB);
      const colRight = Math.max(cA, cB);
      const fx = PAD_X + colLeft * bitW;
      const fw = (colRight - colLeft + 1) * bitW;
      const colStyle = resolveFieldColor(theme, f);

      const fill = colStyle ? colStyle.fill : `url(#${uid}_hatch)`;
      const stroke = colStyle ? colStyle.stroke : theme.idleStroke;
      const textCol = colStyle ? colStyle.text : theme.textMuted;

      out.push(
        `  <rect x="${(fx + 0.75).toFixed(1)}" y="${boxY}" width="${(fw - 1.5).toFixed(1)}" height="${boxH}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`
      );

      // Field name label
      const label = f.name || (fw >= 44 ? 'RSVD' : '');
      if (label) {
        const cx = fx + fw / 2;
        const cy = boxY + boxH / 2;
        const baseFs = typeof cfg.fontsize === 'number' ? cfg.fontsize : 12;
        const estW = label.length * (baseFs * 0.62);
        const shouldRotate = f.rotate !== null ? f.rotate : estW > fw - 8 && fw < 44 ? -90 : 0;
        const fs = !shouldRotate && estW > fw - 8 ? Math.max(9.5, baseFs * ((fw - 8) / estW)) : baseFs;

        if (shouldRotate) {
          out.push(
            `  <text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="middle" font-family='${FONT_MONO}' font-size="${Math.min(fs, 10.5).toFixed(1)}" font-weight="600" fill="${textCol}" transform="rotate(${shouldRotate} ${cx.toFixed(1)} ${cy.toFixed(1)})">${escXml(label)}</text>`
          );
        } else {
          out.push(
            `  <text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" font-family='${FONT_MONO}' font-size="${fs.toFixed(1)}" font-weight="600" fill="${textCol}">${escXml(label)}</text>`
          );
        }
      }

      // Attributes below the field (e.g., RW, RO, W1C, reset value)
      const attrs = Array.isArray(f.attr) ? f.attr : f.attr !== undefined && f.attr !== '' ? [f.attr] : [];
      attrs.forEach((attrVal, aIdx) => {
        const ax = fx + fw / 2;
        const ay = boxY + boxH + 14 + aIdx * 15;
        const str = String(attrVal);
        out.push(
          `  <text x="${ax.toFixed(1)}" y="${ay}" text-anchor="middle" font-family='${FONT_MONO}' font-size="10" font-weight="600" fill="${colStyle ? colStyle.stroke : theme.textMuted}">${escXml(str)}</text>`
        );
      });
    }
  }

  // Optional Footer Info Cards (auto-wrapping & multi-row)
  if (infoCards.length > 0 && cardsY !== null) {
    out.push(...renderInfoCardsSVG(cardsLayout, cardsY, 28, theme, uid));
  }

  out.push('</svg>');
  return {
    svg: out.join('\n'),
    width: W,
    height: H,
    totalBits,
    fieldCount: fields.length,
  };
}
