/**
 * Lightweight JSON5 syntax highlighter with special visual tinting for WaveDrom `wave` strings.
 * Renders escaped HTML safe to place inside a synchronized <pre> overlay beneath a <textarea>.
 */

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Highlight a JSON5 source string into styled <span> tokens.
 * Optional errorLine (1-based) wraps that line in a subtle red highlight band.
 */
export function highlightJSON5(source, errorLine = null) {
  const len = source.length;
  let i = 0;
  let out = '';
  let lastKey = '';

  while (i < len) {
    const ch = source[i];

    // 1. Line comment
    if (ch === '/' && source[i + 1] === '/') {
      let j = i + 2;
      while (j < len && source[j] !== '\n') j++;
      out += `<span class="tok-comment">${escHtml(source.slice(i, j))}</span>`;
      i = j;
      continue;
    }

    // 2. Block comment
    if (ch === '/' && source[i + 1] === '*') {
      let j = i + 2;
      while (j < len && !(source[j] === '*' && source[j + 1] === '/')) j++;
      j = Math.min(len, j + 2);
      out += `<span class="tok-comment">${escHtml(source.slice(i, j))}</span>`;
      i = j;
      continue;
    }

    // 3. String literal (single or double quoted)
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (source[j] === '\\') {
          j += 2;
          continue;
        }
        if (source[j] === quote) {
          j++;
          break;
        }
        if (source[j] === '\n') break;
        j++;
      }
      const raw = source.slice(i, j);
      // Peek ahead past whitespace to see if this string is a property key
      let k = j;
      while (k < len && (source[k] === ' ' || source[k] === '\t')) k++;
      if (source[k] === ':') {
        lastKey = raw.slice(1, -1);
        out += `<span class="tok-key">${escHtml(raw)}</span>`;
      } else if (lastKey === 'wave') {
        out += `<span class="tok-wave">${escHtml(raw)}</span>`;
        lastKey = '';
      } else {
        out += `<span class="tok-string">${escHtml(raw)}</span>`;
        lastKey = '';
      }
      i = j;
      continue;
    }

    // 4. Numbers (including hex 0x..., floats, negative)
    if (
      (ch >= '0' && ch <= '9') ||
      (ch === '-' && source[i + 1] >= '0' && source[i + 1] <= '9')
    ) {
      let j = i;
      if (source[j] === '-') j++;
      if (source[j] === '0' && (source[j + 1] === 'x' || source[j + 1] === 'X')) {
        j += 2;
        while (j < len && /[0-9a-fA-F]/.test(source[j])) j++;
      } else {
        while (j < len && /[0-9.eE+-]/.test(source[j])) j++;
      }
      // Check if numeric object key (e.g. `1: 'blue'`)
      let k = j;
      while (k < len && (source[k] === ' ' || source[k] === '\t')) k++;
      const cls = source[k] === ':' ? 'tok-key' : 'tok-number';
      out += `<span class="${cls}">${escHtml(source.slice(i, j))}</span>`;
      if (source[k] !== ':') lastKey = '';
      i = j;
      continue;
    }

    // 5. Identifiers (unquoted keys, true, false, null)
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[A-Za-z0-9_$-]/.test(source[j])) j++;
      const word = source.slice(i, j);
      let k = j;
      while (k < len && (source[k] === ' ' || source[k] === '\t')) k++;
      if (source[k] === ':') {
        lastKey = word;
        out += `<span class="tok-key">${escHtml(word)}</span>`;
      } else if (word === 'true' || word === 'false' || word === 'null') {
        out += `<span class="tok-bool">${word}</span>`;
        lastKey = '';
      } else {
        out += escHtml(word);
      }
      i = j;
      continue;
    }

    // 6. Punctuation
    if (ch === '{' || ch === '}' || ch === '[' || ch === ']' || ch === ':' || ch === ',') {
      if (ch === ',' || ch === '}' || ch === ']') lastKey = '';
      out += `<span class="tok-punct">${ch}</span>`;
      i++;
      continue;
    }

    out += escHtml(ch);
    i++;
  }

  // Wrap error line if requested
  if (errorLine && errorLine > 0) {
    const lines = out.split('\n');
    if (errorLine <= lines.length) {
      lines[errorLine - 1] = `<span class="tok-err-line">${lines[errorLine - 1] || ' '}</span>`;
      out = lines.join('\n');
    }
  }

  // Trailing newline ensures <pre> height matches <textarea> when ending with \n
  return out + '\n';
}
