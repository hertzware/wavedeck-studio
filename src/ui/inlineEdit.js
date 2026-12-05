/**
 * On-canvas double-click inline text editing + hover Info Card quick-action bar.
 * Preserves JSON5 comments via surgical patching whenever possible.
 */

import { patchJSON5String } from '../parser/patcher.js';

const CARD_COLOR_CYCLE = ['blue', 'teal', 'violet', 'amber', 'red'];
const CARD_COLOR_HEX = {
  blue: '#1d4ed8',
  teal: '#0f766e',
  violet: '#7c3aed',
  amber: '#d97706',
  red: '#dc2626',
};

function replaceGroupTitleInSignal(arr, oldTitle, newTitle) {
  if (!Array.isArray(arr)) return false;
  for (const item of arr) {
    if (Array.isArray(item)) {
      if (item[0] === oldTitle) {
        item[0] = newTitle;
        return true;
      }
      if (replaceGroupTitleInSignal(item.slice(1), oldTitle, newTitle)) return true;
    }
  }
  return false;
}

export function attachInlineEditor({ state, svgStage, getSource, setSource, isPanning, renderNow, showToast }) {
  let activeInlineEditor = null;
  let activeEditTarget = null;
  let hoveredCardIdx = null;
  let cardBarHideTimer = null;

  const cardQuickBar = document.createElement('div');
  cardQuickBar.className = 'card-quick-bar';
  const colorBtn = document.createElement('button');
  colorBtn.type = 'button';
  colorBtn.className = 'card-quick-btn';
  colorBtn.dataset.act = 'color';
  colorBtn.title = 'Cycle card accent color';
  const colorDot = document.createElement('span');
  colorDot.className = 'card-color-dot';
  colorBtn.appendChild(colorDot);

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'card-quick-btn del';
  delBtn.dataset.act = 'delete';
  delBtn.title = 'Delete info card';
  delBtn.textContent = '×';

  cardQuickBar.append(colorBtn, delBtn);
  document.body.appendChild(cardQuickBar);

  function hideCardQuickBar() {
    cardQuickBar.classList.remove('visible');
    hoveredCardIdx = null;
  }

  function showCardQuickBarFor(cardGroupEl) {
    if (state.distractionFree || isPanning() || activeInlineEditor) return;
    const idx = Number(cardGroupEl.dataset.cardIdx);
    if (Number.isNaN(idx)) return;
    const rect = cardGroupEl.getBoundingClientRect();
    hoveredCardIdx = idx;
    const card = state.lastValidDoc?.studio?.cards?.[idx];
    const colorKey = card?.color || (idx % 3 === 0 ? 'blue' : idx % 3 === 1 ? 'violet' : 'teal');
    colorDot.style.background = CARD_COLOR_HEX[colorKey] || '#1d4ed8';
    cardQuickBar.style.left = `${Math.round(rect.right - 56)}px`;
    cardQuickBar.style.top = `${Math.round(rect.top + 6)}px`;
    cardQuickBar.classList.add('visible');
  }

  svgStage.addEventListener('mouseover', (e) => {
    if (state.distractionFree) return;
    const cg = e.target.closest?.('.wd-card-group');
    if (cg) {
      clearTimeout(cardBarHideTimer);
      showCardQuickBarFor(cg);
    }
  });

  svgStage.addEventListener('mouseout', (e) => {
    const cg = e.target.closest?.('.wd-card-group');
    if (cg && !cg.contains(e.relatedTarget) && !cardQuickBar.contains(e.relatedTarget)) {
      cardBarHideTimer = setTimeout(hideCardQuickBar, 120);
    }
  });

  cardQuickBar.addEventListener('mouseenter', () => clearTimeout(cardBarHideTimer));
  cardQuickBar.addEventListener('mouseleave', () => {
    cardBarHideTimer = setTimeout(hideCardQuickBar, 120);
  });

  cardQuickBar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || hoveredCardIdx === null || !state.lastValidDoc?.studio?.cards) return;
    const idx = hoveredCardIdx;
    const doc = structuredClone(state.lastValidDoc);
    const cards = doc.studio.cards;
    if (!cards[idx]) return;

    if (btn.dataset.act === 'color') {
      const cur = cards[idx].color || 'blue';
      const next = CARD_COLOR_CYCLE[(CARD_COLOR_CYCLE.indexOf(cur) + 1) % CARD_COLOR_CYCLE.length];
      cards[idx].color = next;
      setSource(JSON.stringify(doc, null, 2));
      renderNow(false);
      showToast(`Card color → ${next}`);
    } else if (btn.dataset.act === 'delete') {
      cards.splice(idx, 1);
      hideCardQuickBar();
      setSource(JSON.stringify(doc, null, 2));
      renderNow(true);
      showToast('Deleted info card');
    }
  });

  function closeInlineEditor() {
    if (activeInlineEditor) {
      activeInlineEditor.remove();
      activeInlineEditor = null;
    }
    if (activeEditTarget) {
      activeEditTarget.style.visibility = '';
      activeEditTarget = null;
    }
  }

  function commitInlineEdit(kind, meta, oldVal, newVal) {
    const trimmed = newVal.trim();
    if (trimmed === oldVal.trim() || !state.lastValidDoc) return;

    if (kind !== 'card-body') {
      const nearKey =
        kind === 'title' || kind === 'card-title'
          ? 'title'
          : kind === 'subtitle'
          ? 'subtitle'
          : null;
      const patched = patchJSON5String(getSource(), oldVal, trimmed, nearKey);
      if (patched !== null) {
        setSource(patched);
        renderNow(false);
        showToast('Updated label (comments preserved)');
        return;
      }
    } else {
      const newLines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
      const oldLines = oldVal.split('\n').map((l) => l.trim()).filter(Boolean);
      if (oldLines.length === 1 && newLines.length === 1) {
        const patched = patchJSON5String(getSource(), oldLines[0], newLines[0], null);
        if (patched !== null) {
          setSource(patched);
          renderNow(false);
          showToast('Updated card body (comments preserved)');
          return;
        }
      }
    }

    const doc = structuredClone(state.lastValidDoc);
    if (kind === 'title') {
      if (doc.studio && 'title' in doc.studio) doc.studio.title = trimmed;
      else {
        doc.head = doc.head || {};
        doc.head.text = trimmed;
      }
    } else if (kind === 'subtitle') {
      if (doc.studio && 'subtitle' in doc.studio) doc.studio.subtitle = trimmed;
      else {
        doc.head = doc.head || {};
        doc.head.subtitle = trimmed;
      }
    } else if (kind === 'group') {
      replaceGroupTitleInSignal(doc.signal, meta.groupTitle, trimmed);
    } else if (kind === 'card-title') {
      if (doc.studio?.cards?.[meta.cardIdx]) doc.studio.cards[meta.cardIdx].title = trimmed;
    } else if (kind === 'card-body') {
      if (doc.studio?.cards?.[meta.cardIdx]) {
        doc.studio.cards[meta.cardIdx].lines = trimmed
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
      }
    }
    setSource(JSON.stringify(doc, null, 2));
    renderNow(false);
    showToast('Updated diagram text');
  }

  svgStage.addEventListener('dblclick', (e) => {
    if (state.distractionFree || !state.lastValidDoc) return;
    const target = e.target.closest?.('.wd-editable');
    if (!target) return;
    e.preventDefault();
    e.stopPropagation();
    closeInlineEditor();
    hideCardQuickBar();

    const kind = target.dataset.editKind;
    const cardIdx = target.dataset.cardIdx !== undefined ? Number(target.dataset.cardIdx) : null;
    const groupTitle = target.dataset.groupTitle || '';
    const doc = state.lastValidDoc;

    let currentText = '';
    let isMultiline = false;
    let fontWeight = '600';
    let baseFontPx = 13;

    if (kind === 'title') {
      currentText = doc.studio?.title ?? (typeof doc.head?.text === 'string' ? doc.head.text : target.textContent);
      fontWeight = '700';
      baseFontPx = 18.5;
    } else if (kind === 'subtitle') {
      currentText = doc.studio?.subtitle ?? (typeof doc.head?.subtitle === 'string' ? doc.head.subtitle : target.textContent);
      fontWeight = '400';
      baseFontPx = 12;
    } else if (kind === 'group') {
      currentText = groupTitle || target.textContent.trim();
      fontWeight = '700';
      baseFontPx = 11;
    } else if (kind === 'card-title') {
      currentText = doc.studio?.cards?.[cardIdx]?.title ?? '';
      fontWeight = '700';
      baseFontPx = 12;
    } else if (kind === 'card-body') {
      const card = doc.studio?.cards?.[cardIdx];
      const lines = Array.isArray(card?.lines) ? card.lines : card?.text ? [card.text] : [];
      currentText = lines.join('\n');
      isMultiline = true;
      fontWeight = '400';
      baseFontPx = 11;
    } else {
      return;
    }

    const rect = target.getBoundingClientRect();
    const el = document.createElement(isMultiline ? 'textarea' : 'input');
    el.className = 'inline-edit-input';
    if (!isMultiline) el.type = 'text';
    el.value = currentText;

    target.style.visibility = 'hidden';
    activeEditTarget = target;

    const scaledFont = Math.max(10.5, baseFontPx * state.zoom);
    const leftPx = Math.max(12, Math.round(rect.left - 6));
    const maxAvailW = Math.max(200, window.innerWidth - leftPx - 20);
    const initW = Math.min(maxAvailW, Math.max(200, Math.round(rect.width + 36)));

    el.style.left = `${leftPx}px`;
    el.style.top = `${Math.max(12, Math.round(rect.top - 4))}px`;
    el.style.width = `${initW}px`;
    el.style.height = isMultiline
      ? `${Math.max(68, Math.round(rect.height + 26))}px`
      : `${Math.max(24, Math.round(rect.height + 8))}px`;
    el.style.fontSize = `${scaledFont.toFixed(1)}px`;
    el.style.fontWeight = fontWeight;

    document.body.appendChild(el);
    activeInlineEditor = el;
    el.focus();
    el.select();

    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      const val = el.value;
      closeInlineEditor();
      if (save) {
        commitInlineEdit(kind, { cardIdx, groupTitle }, currentText, val);
      }
    };

    el.addEventListener('blur', () => finish(true));
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        finish(false);
      } else if (ev.key === 'Enter' && (!isMultiline || ev.metaKey || ev.ctrlKey)) {
        ev.preventDefault();
        finish(true);
      }
    });
  });

  return { closeInlineEditor, hideCardQuickBar };
}
