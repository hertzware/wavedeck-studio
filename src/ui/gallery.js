/**
 * Templates Visual Carousel Gallery controller.
 * Lazily renders and caches live SVG thumbnails in the active theme using safe DOM nodes.
 */

import { parseJSON5 } from '../parser/json5.js';
import { renderWaveSVG } from '../engine/waveEngine.js';
import { renderBitFieldSVG } from '../engine/csrEngine.js';

export function createGalleryController({
  templates,
  state,
  elements: { modal, catsEl, trackEl, prevBtn, nextBtn, closeBtn },
  onSelectTemplate,
  onClosePopovers,
}) {
  const thumbCache = new Map();

  function getTemplateThumbSVG(tpl) {
    const key = `${state.theme}:${tpl.id}`;
    if (thumbCache.has(key)) return thumbCache.get(key);
    try {
      const doc = parseJSON5(tpl.source);
      const isCSR = Array.isArray(doc.reg) && !Array.isArray(doc.signal);
      const res = isCSR
        ? renderBitFieldSVG(doc, { theme: state.theme })
        : renderWaveSVG(doc, { theme: state.theme, showGrid: true, tcqSlope: true });
      thumbCache.set(key, res.svg);
      return res.svg;
    } catch {
      return '';
    }
  }

  function renderCategories() {
    const cats = ['All', ...new Set(templates.map((t) => t.category))];
    catsEl.textContent = '';
    for (const cat of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-pill${cat === state.galleryCategory ? ' active' : ''}`;
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        state.galleryCategory = cat;
        renderCategories();
        renderCards();
        trackEl.scrollTo({ left: 0, behavior: 'smooth' });
      });
      catsEl.appendChild(btn);
    }
  }

  function renderCards() {
    const list =
      state.galleryCategory === 'All'
        ? templates
        : templates.filter((t) => t.category === state.galleryCategory);

    trackEl.textContent = '';
    for (const tpl of list) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `carousel-card${tpl.isBlank ? ' carousel-card-blank' : ''}${tpl.id === state.activeTemplateId ? ' active' : ''}`;

      const preview = document.createElement('div');
      preview.className = `carousel-preview${tpl.isBlank ? ' carousel-preview-blank' : ''}`;
      if (tpl.isBlank) {
        preview.innerHTML =
          '<div class="blank-tile-graphic">' +
            '<div class="blank-plus">+</div>' +
            '<div class="blank-hint">Empty WaveJSON Canvas</div>' +
          '</div>';
      } else {
        preview.innerHTML = getTemplateThumbSVG(tpl);
      }

      const meta = document.createElement('div');
      meta.className = 'carousel-meta';

      const catSpan = document.createElement('span');
      catSpan.className = 'carousel-cat';
      catSpan.textContent = tpl.category || '';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'carousel-name';
      nameSpan.textContent = tpl.name || '';

      const subSpan = document.createElement('span');
      subSpan.className = 'carousel-sub';
      subSpan.textContent = tpl.subtitle || '';

      meta.append(catSpan, nameSpan, subSpan);
      card.append(preview, meta);

      card.addEventListener('click', () => {
        state.activeTemplateId = tpl.id;
        modal.classList.remove('open');
        onSelectTemplate(tpl);
      });
      trackEl.appendChild(card);
    }
  }

  function open() {
    onClosePopovers();
    renderCategories();
    renderCards();
    modal.classList.add('open');
  }

  function close() {
    modal.classList.remove('open');
  }

  function scrollBy(delta) {
    trackEl.scrollBy({ left: delta, behavior: 'smooth' });
  }

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  prevBtn.addEventListener('click', () => scrollBy(-340));
  nextBtn.addEventListener('click', () => scrollBy(340));

  return { open, close, scrollBy, isOpen: () => modal.classList.contains('open') };
}
