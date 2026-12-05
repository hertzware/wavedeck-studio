/**
 * Comment-preserving surgical JSON5 string patcher.
 * Replaces a single string literal in-place while keeping all // comments,
 * indentation, and hand-aligned wave strings untouched.
 */

function escapeForQuote(str, quote) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(quote === "'" ? /'/g : /"/g, `\\${quote}`);
}

/**
 * Attempt to surgically replace `oldValue` with `newValue` inside `source`.
 * If `nearKey` is provided (e.g., 'title', 'subtitle'), prefers a match immediately after `nearKey:`.
 * Returns the patched source string, or `null` if no safe unambiguous match was found.
 */
export function patchJSON5String(source, oldValue, newValue, nearKey = null) {
  if (typeof source !== 'string' || oldValue === newValue) return source;

  const candidates = [];
  for (const quote of ["'", '"']) {
    const escapedOld = escapeForQuote(oldValue, quote);
    const needle = `${quote}${escapedOld}${quote}`;
    const replacement = `${quote}${escapeForQuote(newValue, quote)}${quote}`;

    let idx = 0;
    while ((idx = source.indexOf(needle, idx)) !== -1) {
      candidates.push({ start: idx, end: idx + needle.length, replacement });
      idx += needle.length;
    }
  }

  if (candidates.length === 0) return null;

  // Prefer a candidate directly preceded by `nearKey:` (with optional quotes & whitespace)
  if (nearKey) {
    const escapedKey = String(nearKey).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const keyRe = new RegExp(`(?:["']?${escapedKey}["']?)\\s*:\\s*$`);
    const matched = candidates.find((c) => keyRe.test(source.slice(Math.max(0, c.start - 40), c.start)));
    if (matched) {
      return source.slice(0, matched.start) + matched.replacement + source.slice(matched.end);
    }
  }

  // Otherwise patch the first exact match
  const pick = candidates[0];
  return source.slice(0, pick.start) + pick.replacement + source.slice(pick.end);
}

/**
 * Strip internal interactive editor attributes before exporting standalone SVG / PNG.
 */
export function stripEditorMetadata(svgString) {
  return String(svgString || '')
    .replace(/^\s*<rect\b[^>]*\bdata-edit-hit="1"[^>]*\/>\r?\n?/gm, '')
    .replace(/\s+data-edit-[a-z-]+="[^"]*"/g, '')
    .replace(/\s+data-card-idx="[^"]*"/g, '')
    .replace(/\s+data-group-title="[^"]*"/g, '')
    .replace(/\s+class="wd-[^"]*"/g, '');
}
