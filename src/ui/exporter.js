/**
 * Diagram export & URL-hash sharing helpers (SVG, 2x PNG, Strict WaveDrom JSON, #wd= share link).
 */

import { toStrictWaveDromJSON } from '../parser/json5.js';
import { stripEditorMetadata } from '../parser/patcher.js';

const MAX_SHARE_HASH_CHARS = 200_000;

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function getExportBaseName(doc) {
  const title = doc?.studio?.title || doc?.head?.text || 'wavedeck-diagram';
  const clean = String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);
  return clean || 'wavedeck_diagram';
}

export function decodeShareHash(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#wd=')) return null;
  if (hash.length > MAX_SHARE_HASH_CHARS) return null;
  try {
    const b64 = hash.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function createExporter({ state, getSource, onClosePopovers, showToast }) {
  function downloadSvg() {
    if (!state.lastSvg) return;
    const cleanSvg = stripEditorMetadata(state.lastSvg);
    const blob = new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' });
    downloadFile(blob, `${getExportBaseName(state.lastValidDoc)}.svg`);
    onClosePopovers();
    showToast('Downloaded SVG');
  }

  function downloadPng() {
    if (!state.lastSvg) return;
    onClosePopovers();
    const scale = 2;
    const cleanSvg = stripEditorMetadata(state.lastSvg);
    const svgBlob = new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = state.lastWidth * scale;
      canvas.height = state.lastHeight * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) {
          downloadFile(pngBlob, `${getExportBaseName(state.lastValidDoc)}@2x.png`);
          showToast('Downloaded 2× PNG');
        }
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showToast('PNG export failed');
    };
    img.src = url;
  }

  async function copySvg() {
    if (!state.lastSvg) return;
    onClosePopovers();
    try {
      await navigator.clipboard.writeText(stripEditorMetadata(state.lastSvg));
      showToast('Copied standalone SVG');
    } catch {
      showToast('Clipboard copy failed');
    }
  }

  async function copyStrictJson() {
    if (!state.lastValidDoc) return;
    onClosePopovers();
    const strict = JSON.stringify(toStrictWaveDromJSON(state.lastValidDoc), null, 2);
    try {
      await navigator.clipboard.writeText(strict);
      showToast('Copied 100% strict WaveDrom JSON');
    } catch {
      showToast('Clipboard copy failed');
    }
  }

  async function copyShareUrl() {
    onClosePopovers();
    try {
      const bytes = new TextEncoder().encode(getSource());
      let bin = '';
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      const encoded = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const shareUrl = `${location.origin}${location.pathname}#wd=${encoded}`;
      history.replaceState(null, '', `#wd=${encoded}`);
      await navigator.clipboard.writeText(shareUrl);
      showToast('Shareable URL copied');
    } catch {
      showToast('Could not copy share URL');
    }
  }

  return { downloadSvg, downloadPng, copySvg, copyStrictJson, copyShareUrl };
}
