import { parseJSON5, toStrictWaveDromJSON } from './parser/json5.js';
import { renderWaveSVG } from './engine/waveEngine.js';
import { renderBitFieldSVG } from './engine/csrEngine.js';
import { TEMPLATES } from './data/templates.js';
import { highlightJSON5 } from './ui/syntax.js';
import { createGalleryController } from './ui/gallery.js';
import { createExporter, decodeShareHash } from './ui/exporter.js';
import { attachInlineEditor } from './ui/inlineEdit.js';
import { runCompatibilityTests } from '../tests/suite.js';

const STORAGE_KEY = 'wavedeck_studio_source_v1';
const LEGACY_STORAGE_KEY = 'wavedrom_studio_source_v2';

// DOM references
const templatesBtn = document.getElementById('templatesBtn');
const templatesModal = document.getElementById('templatesModal');
const closeTemplatesModal = document.getElementById('closeTemplatesModal');
const galleryCats = document.getElementById('galleryCats');
const carouselTrack = document.getElementById('carouselTrack');
const carouselPrev = document.getElementById('carouselPrev');
const carouselNext = document.getElementById('carouselNext');
const modePill = document.getElementById('modePill');
const dfToggleBtn = document.getElementById('dfToggleBtn');
const dfExitPill = document.getElementById('dfExitPill');

const exportBtn = document.getElementById('exportBtn');
const exportMenu = document.getElementById('exportMenu');
const downloadSvgBtn = document.getElementById('downloadSvgBtn');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const copySvgBtn = document.getElementById('copySvgBtn');
const copyStrictBtn = document.getElementById('copyStrictBtn');
const shareBtn = document.getElementById('shareBtn');
const focusExportSvgBtn = document.getElementById('focusExportSvgBtn');
const focusExportPngBtn = document.getElementById('focusExportPngBtn');

const viewBtn = document.getElementById('viewBtn');
const viewMenu = document.getElementById('viewMenu');
const optGrid = document.getElementById('optGrid');
const optTcq = document.getElementById('optTcq');
const optArrows = document.getElementById('optArrows');
const optCrosshair = document.getElementById('optCrosshair');

const editorPane = document.getElementById('editorPane');
const editorFilename = document.getElementById('editorFilename');
const resizer = document.getElementById('resizer');
const codeInput = document.getElementById('codeInput');
const codeHighlight = document.getElementById('codeHighlight');
const lineNumbers = document.getElementById('lineNumbers');
const parseBadge = document.getElementById('parseBadge');
const errorBanner = document.getElementById('errorBanner');
const errorText = document.getElementById('errorText');
const formatBtn = document.getElementById('formatBtn');
const stripExtBtn = document.getElementById('stripExtBtn');

const viewport = document.getElementById('viewport');
const svgStage = document.getElementById('svgStage');
const canvasStatus = document.getElementById('canvasStatus');
const cycleReadout = document.getElementById('cycleReadout');
const idleStatusGroup = document.getElementById('idleStatusGroup');
const runTestsBtn = document.getElementById('runTestsBtn');
const testPillLabel = document.getElementById('testPillLabel');

const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomInBtn = document.getElementById('zoomInBtn');
const zoomFitBtn = document.getElementById('zoomFitBtn');
const zoomResetBtn = document.getElementById('zoomResetBtn');
const zoomReadout = document.getElementById('zoomReadout');

const toastEl = document.getElementById('toast');
const testModal = document.getElementById('testModal');
const testResultsEl = document.getElementById('testResults');
const closeTestModal = document.getElementById('closeTestModal');

// App state
const state = {
  theme: 'studio-light',
  showGrid: true,
  tcqSlope: true,
  showClockArrows: true,
  showCrosshair: true,
  distractionFree: false,
  zoom: 1,
  panX: 0,
  panY: 0,
  lastValidDoc: null,
  lastSvg: '',
  lastWidth: 1200,
  lastHeight: 700,
  lastMode: 'wave',
  lastMeta: null,
  errorLine: null,
  activeTemplateId: 'axi4-b2b-read',
  galleryCategory: 'All',
};

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
}

function closeAllPopovers() {
  exportMenu.classList.remove('open');
  exportBtn.setAttribute('aria-expanded', 'false');
  viewMenu.classList.remove('open');
}

function updateEditorVisuals() {
  const src = codeInput.value;
  codeHighlight.innerHTML = highlightJSON5(src, state.errorLine);

  const count = src.split('\n').length;
  let html = '';
  for (let i = 1; i <= count; i++) {
    html += state.errorLine === i ? `<span class="err-ln">${i}</span>\n` : `${i}\n`;
  }
  lineNumbers.innerHTML = html;
}

function syncScroll() {
  codeHighlight.scrollTop = codeInput.scrollTop;
  codeHighlight.scrollLeft = codeInput.scrollLeft;
  lineNumbers.scrollTop = codeInput.scrollTop;
}

function applyTransform(smooth = false) {
  svgStage.classList.toggle('smooth-zoom', smooth);
  svgStage.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
  zoomReadout.textContent = `${Math.round(state.zoom * 100)}%`;
}

function fitToViewport(smooth = true) {
  const rect = viewport.getBoundingClientRect();
  if (!rect.width || !rect.height || !state.lastWidth || !state.lastHeight) return;
  const padX = 48;
  const padY = state.distractionFree ? 104 : 64;
  const scaleX = (rect.width - padX) / state.lastWidth;
  const scaleY = (rect.height - padY) / state.lastHeight;
  state.zoom = Math.max(0.25, Math.min(1.3, Math.min(scaleX, scaleY)));
  state.panX = 0;
  state.panY = 0;
  applyTransform(smooth);
}

let crosshairBandEl = null;

function renderNow(autoFit = false) {
  const raw = codeInput.value;
  try {
    const doc = parseJSON5(raw);
    if (!doc || typeof doc !== 'object') {
      throw new Error('Root WaveDrom document must be a JSON object.');
    }

    const isCSR = Array.isArray(doc.reg) && !Array.isArray(doc.signal);
    state.lastMode = isCSR ? 'csr' : 'wave';
    state.errorLine = null;
    modePill.textContent = isCSR ? 'CSR BitField' : 'WaveJSON';
    editorFilename.textContent = isCSR ? 'csr.json5' : 'wave.json5';

    const opts = {
      theme: state.theme,
      showGrid: state.showGrid,
      tcqSlope: state.tcqSlope,
      showClockArrows: state.showClockArrows,
    };

    const result = isCSR ? renderBitFieldSVG(doc, opts) : renderWaveSVG(doc, opts);
    state.lastValidDoc = doc;
    state.lastSvg = result.svg;
    state.lastWidth = result.width;
    state.lastHeight = result.height;
    state.lastMeta = result.meta || null;

    svgStage.innerHTML =
      '<span class="frame-tick tick-tl"></span>' +
      '<span class="frame-tick tick-tr"></span>' +
      '<span class="frame-tick tick-bl"></span>' +
      '<span class="frame-tick tick-br"></span>' +
      result.svg +
      '<div class="cycle-crosshair-band"></div>';
    crosshairBandEl = svgStage.querySelector('.cycle-crosshair-band');

    parseBadge.className = 'parse-badge valid';
    parseBadge.innerHTML = '<span class="status-dot"></span>Valid';
    errorBanner.classList.remove('visible');

    canvasStatus.textContent = isCSR
      ? `${result.totalBits}-bit CSR · ${result.fieldCount} fields · ${result.width}×${result.height}`
      : `${result.signalCount} signals · ${result.cycles} cycles · ${result.width}×${result.height}`;

    updateEditorVisuals();

    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch {
      // ignore storage quota errors
    }

    if (autoFit) {
      requestAnimationFrame(() => fitToViewport(true));
    }
  } catch (err) {
    state.errorLine = typeof err.line === 'number' ? err.line : null;
    parseBadge.className = 'parse-badge error';
    parseBadge.innerHTML = '<span class="status-dot"></span>Syntax Error';
    errorText.textContent = err.message || String(err);
    errorBanner.classList.add('visible');
    updateEditorVisuals();
  }
}

function setDistractionFree(enabled) {
  state.distractionFree = enabled;
  document.body.classList.toggle('distraction-free', enabled);
  closeAllPopovers();
  requestAnimationFrame(() => fitToViewport(true));
}

function setTheme(themeId) {
  state.theme = themeId;
  document.body.classList.toggle('ui-dark', themeId === 'studio-dark');
  document.querySelectorAll('.seg-btn[data-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === themeId);
  });
  renderNow(false);
}

// --- Modular UI Controllers ---
const gallery = createGalleryController({
  templates: TEMPLATES,
  state,
  elements: {
    modal: templatesModal,
    catsEl: galleryCats,
    trackEl: carouselTrack,
    prevBtn: carouselPrev,
    nextBtn: carouselNext,
    closeBtn: closeTemplatesModal,
  },
  onClosePopovers: closeAllPopovers,
  onSelectTemplate: (tpl) => {
    codeInput.value = tpl.source;
    renderNow(true);
    showToast(`Loaded: ${tpl.name}`);
  },
});

const exporter = createExporter({
  state,
  getSource: () => codeInput.value,
  onClosePopovers: closeAllPopovers,
  showToast,
});

// Pan & Zoom state
let isPanning = false;
let panStartX = 0;
let panStartY = 0;

attachInlineEditor({
  state,
  svgStage,
  getSource: () => codeInput.value,
  setSource: (val) => {
    codeInput.value = val;
  },
  isPanning: () => isPanning,
  renderNow,
  showToast,
});

// --- Popovers & Exports ---
templatesBtn.addEventListener('click', gallery.open);

exportBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = exportMenu.classList.toggle('open');
  exportBtn.setAttribute('aria-expanded', String(isOpen));
  viewMenu.classList.remove('open');
});

viewBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  viewMenu.classList.toggle('open');
  exportMenu.classList.remove('open');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.popover-wrap')) {
    closeAllPopovers();
  }
});

downloadSvgBtn.addEventListener('click', exporter.downloadSvg);
focusExportSvgBtn.addEventListener('click', exporter.downloadSvg);
downloadPngBtn.addEventListener('click', exporter.downloadPng);
focusExportPngBtn.addEventListener('click', exporter.downloadPng);
copySvgBtn.addEventListener('click', exporter.copySvg);
copyStrictBtn.addEventListener('click', exporter.copyStrictJson);
shareBtn.addEventListener('click', exporter.copyShareUrl);

// --- Quick-Insert Studio Snippets ---
document.querySelectorAll('.chip[data-snippet]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!state.lastValidDoc) {
      showToast('Fix syntax error before inserting snippet');
      return;
    }
    const kind = btn.dataset.snippet;
    const doc = structuredClone(state.lastValidDoc);

    if (kind === 'csrField') {
      if (!Array.isArray(doc.reg)) {
        showToast('Switch to a CSR template to insert a CSR field');
        return;
      }
      doc.reg.push({ bits: 4, name: 'NEW_FLD', attr: 'RW', type: 4 });
    } else if (kind === 'signal') {
      if (!Array.isArray(doc.signal)) doc.signal = [];
      doc.signal.push({ name: 'SIG_NEW', wave: '01..0...' });
    } else if (kind === 'phase') {
      doc.studio = doc.studio || {};
      doc.studio.phases = doc.studio.phases || [];
      doc.studio.phases.push({ start: 1, end: 3, label: 'New Phase', color: 'violet' });
    } else if (kind === 'seam') {
      doc.studio = doc.studio || {};
      doc.studio.seams = doc.studio.seams || [];
      doc.studio.seams.push({ cycle: 4, label: '0-gap' });
    } else if (kind === 'card') {
      doc.studio = doc.studio || {};
      doc.studio.cards = doc.studio.cards || [];
      doc.studio.cards.push({
        title: 'Protocol Note',
        color: 'blue',
        lines: ['Describe key timing constraint or handshake here.'],
      });
    } else if (kind === 'edge') {
      doc.edge = doc.edge || [];
      doc.edge.push('a~>b Latency');
    }

    codeInput.value = JSON.stringify(doc, null, 2);
    renderNow(true);
    showToast(`Inserted ${btn.textContent.trim()}`);
  });
});

// --- Live Hover Cycle Crosshair ---
function hideCrosshair() {
  if (crosshairBandEl) crosshairBandEl.style.display = 'none';
  cycleReadout.classList.add('hidden');
  idleStatusGroup.classList.remove('hidden');
}

viewport.addEventListener('mousemove', (e) => {
  if (isPanning || !state.showCrosshair || state.lastMode !== 'wave' || !state.lastMeta || !crosshairBandEl) {
    return;
  }
  const svgEl = svgStage.querySelector('svg');
  if (!svgEl) return;
  const rect = svgEl.getBoundingClientRect();
  const relX = (e.clientX - rect.left) / rect.width;
  const relY = (e.clientY - rect.top) / rect.height;

  const svgX = relX * state.lastWidth;
  const svgY = relY * state.lastHeight;
  const { x0, cw, cycles, gridTop, gridBot, cycleSnapshots } = state.lastMeta;

  if (svgX >= x0 && svgX <= x0 + cycles * cw && svgY >= gridTop && svgY <= gridBot) {
    const c = Math.min(cycles - 1, Math.max(0, Math.floor((svgX - x0) / cw)));
    crosshairBandEl.style.display = 'block';
    crosshairBandEl.style.left = `${x0 + c * cw}px`;
    crosshairBandEl.style.top = `${gridTop}px`;
    crosshairBandEl.style.width = `${cw}px`;
    crosshairBandEl.style.height = `${gridBot - gridTop}px`;

    const snap = cycleSnapshots[c] || [];
    const active = snap.filter((s) => s.val !== 'X' && s.val !== '↑' && s.val !== '↓' && s.val !== '0');
    const chosen = (active.length > 0 ? active : snap.slice(0, 3)).slice(0, 4);
    const summary = chosen.map((s) => `${s.name}=${s.val}`).join(' · ');

    cycleReadout.textContent = `T${c}${summary ? ' · ' + summary : ' · Idle'}`;
    cycleReadout.classList.remove('hidden');
    idleStatusGroup.classList.add('hidden');
  } else {
    hideCrosshair();
  }
});

viewport.addEventListener('mouseleave', hideCrosshair);

// --- Editor interactions ---
let renderDebounce = null;
codeInput.addEventListener('input', () => {
  updateEditorVisuals();
  clearTimeout(renderDebounce);
  renderDebounce = setTimeout(() => renderNow(false), 55);
});

codeInput.addEventListener('scroll', syncScroll);

codeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const start = codeInput.selectionStart;
    const end = codeInput.selectionEnd;
    const val = codeInput.value;
    codeInput.value = val.slice(0, start) + '  ' + val.slice(end);
    codeInput.selectionStart = codeInput.selectionEnd = start + 2;
    updateEditorVisuals();
    renderNow(false);
  }
});

formatBtn.addEventListener('click', () => {
  if (!state.lastValidDoc) return;
  codeInput.value = JSON.stringify(state.lastValidDoc, null, 2);
  renderNow(false);
  showToast('Formatted JSON');
});

stripExtBtn.addEventListener('click', () => {
  if (!state.lastValidDoc) return;
  codeInput.value = JSON.stringify(toStrictWaveDromJSON(state.lastValidDoc), null, 2);
  renderNow(true);
  showToast('Converted to strict WaveDrom JSON');
});

// --- Toolbar & View Controls ---
document.querySelectorAll('.seg-btn[data-theme]').forEach((btn) => {
  btn.addEventListener('click', () => setTheme(btn.dataset.theme));
});

optGrid.addEventListener('change', () => {
  state.showGrid = optGrid.checked;
  renderNow(false);
});
optTcq.addEventListener('change', () => {
  state.tcqSlope = optTcq.checked;
  renderNow(false);
});
optArrows.addEventListener('change', () => {
  state.showClockArrows = optArrows.checked;
  renderNow(false);
});
optCrosshair.addEventListener('change', () => {
  state.showCrosshair = optCrosshair.checked;
  if (!state.showCrosshair) hideCrosshair();
});

dfToggleBtn.addEventListener('click', () => setDistractionFree(!state.distractionFree));
dfExitPill.addEventListener('click', () => setDistractionFree(false));

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
    e.preventDefault();
    setDistractionFree(!state.distractionFree);
  } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
    e.preventDefault();
    exporter.downloadSvg();
  } else if (e.key === 'Escape') {
    closeAllPopovers();
    if (gallery.isOpen()) {
      gallery.close();
    } else if (testModal.classList.contains('open')) {
      testModal.classList.remove('open');
    } else if (state.distractionFree) {
      setDistractionFree(false);
    }
  } else if (gallery.isOpen() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    gallery.scrollBy(e.key === 'ArrowRight' ? 340 : -340);
  }
});

// --- Pan & Zoom viewport ---
viewport.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  isPanning = true;
  hideCrosshair();
  panStartX = e.clientX - state.panX;
  panStartY = e.clientY - state.panY;
  viewport.classList.add('panning');
});

window.addEventListener('mousemove', (e) => {
  if (!isPanning) return;
  state.panX = e.clientX - panStartX;
  state.panY = e.clientY - panStartY;
  applyTransform(false);
});

window.addEventListener('mouseup', () => {
  if (!isPanning) return;
  isPanning = false;
  viewport.classList.remove('panning');
});

viewport.addEventListener(
  'wheel',
  (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.deltaY === 0) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    state.zoom = Math.max(0.2, Math.min(3.0, state.zoom * factor));
    applyTransform(false);
  },
  { passive: false }
);

zoomInBtn.addEventListener('click', () => {
  state.zoom = Math.min(3.0, state.zoom * 1.15);
  applyTransform(true);
});
zoomOutBtn.addEventListener('click', () => {
  state.zoom = Math.max(0.2, state.zoom / 1.15);
  applyTransform(true);
});
zoomFitBtn.addEventListener('click', () => fitToViewport(true));
zoomResetBtn.addEventListener('click', () => {
  state.zoom = 1;
  state.panX = 0;
  state.panY = 0;
  applyTransform(true);
});

// --- Resizable Split Pane ---
let isResizing = false;
resizer.addEventListener('mousedown', () => {
  isResizing = true;
  resizer.classList.add('dragging');
  document.body.style.userSelect = 'none';
});
window.addEventListener('mousemove', (e) => {
  if (!isResizing) return;
  const pct = Math.max(24, Math.min(66, (e.clientX / window.innerWidth) * 100));
  editorPane.style.width = `${pct}%`;
});
window.addEventListener('mouseup', () => {
  if (!isResizing) return;
  isResizing = false;
  resizer.classList.remove('dragging');
  document.body.style.userSelect = '';
});

// --- Safe DOM-Built Compatibility Test Runner Modal ---
function updateTestPill() {
  const results = runCompatibilityTests();
  const passed = results.filter((r) => r.pass).length;
  testPillLabel.textContent = `${passed}/${results.length} Spec`;
  return results;
}

runTestsBtn.addEventListener('click', () => {
  const results = updateTestPill();
  const passed = results.filter((r) => r.pass).length;
  const byCat = new Map();
  for (const r of results) {
    const c = r.category || 'General';
    if (!byCat.has(c)) byCat.set(c, []);
    byCat.get(c).push(r);
  }

  testResultsEl.textContent = '';
  const summary = document.createElement('div');
  summary.style.cssText = 'margin-bottom: 12px; font-weight: 700; font-size: 13px;';
  summary.textContent = `${passed} / ${results.length} WaveDrom Compatibility Tests Passed`;
  testResultsEl.appendChild(summary);

  for (const [cat, items] of byCat.entries()) {
    const catPass = items.filter((i) => i.pass).length;
    const catRow = document.createElement('div');
    catRow.style.cssText =
      'margin: 10px 0 5px; font-family: var(--font-sans); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); display: flex; justify-content: space-between;';
    const catName = document.createElement('span');
    catName.textContent = cat;
    const catCount = document.createElement('span');
    catCount.textContent = `${catPass}/${items.length}`;
    catRow.append(catName, catCount);
    testResultsEl.appendChild(catRow);

    for (const r of items) {
      const row = document.createElement('div');
      row.className = `test-row ${r.pass ? 'test-pass' : 'test-fail'}`;
      const left = document.createElement('span');
      left.textContent = `${r.pass ? '✓' : '✗'} ${r.name}`;
      const right = document.createElement('span');
      right.textContent = r.pass ? 'PASS' : String(r.error || 'FAIL');
      row.append(left, right);
      testResultsEl.appendChild(row);
    }
  }
  testModal.classList.add('open');
});

closeTestModal.addEventListener('click', () => testModal.classList.remove('open'));
testModal.addEventListener('click', (e) => {
  if (e.target === testModal) testModal.classList.remove('open');
});

// --- Initial Load ---
function loadInitialSource() {
  const fromHash = decodeShareHash(location.hash);
  if (fromHash !== null) return fromHash;
  try {
    const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved && saved.trim().length > 0) return saved;
  } catch {
    // ignore
  }
  return (TEMPLATES.find((t) => t.id === 'axi4-b2b-read') || TEMPLATES[0]).source;
}

codeInput.value = loadInitialSource();
renderNow(true);
updateTestPill();
window.addEventListener('resize', () => fitToViewport(false));
