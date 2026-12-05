/**
 * Lightweight, spec-compliant JSON5 parser with accurate line/column error reporting,
 * plus helpers for exporting strict standard WaveDrom JSON (stripping optional studio extensions).
 */

export class JSON5SyntaxError extends SyntaxError {
  constructor(message, line, column, index) {
    super(`${message} (line ${line}, col ${column})`);
    this.name = 'JSON5SyntaxError';
    this.line = line;
    this.column = column;
    this.index = index;
  }
}

export function parseJSON5(source) {
  if (typeof source !== 'string') {
    throw new JSON5SyntaxError('Input must be a string', 1, 1, 0);
  }

  let i = 0;
  let line = 1;
  let col = 1;
  let depth = 0;
  const MAX_DEPTH = 64;
  const len = source.length;

  function peek(offset = 0) {
    return source[i + offset];
  }

  function next() {
    const ch = source[i++];
    if (ch === '\n') {
      line++;
      col = 1;
    } else if (ch === '\r') {
      if (source[i] === '\n') i++;
      line++;
      col = 1;
    } else {
      col++;
    }
    return ch;
  }

  function err(msg) {
    throw new JSON5SyntaxError(msg, line, col, i);
  }

  function skipWhitespaceAndComments() {
    while (i < len) {
      const ch = peek();
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\v' || ch === '\f' || ch === '\u00A0' || ch === '\uFEFF') {
        next();
      } else if (ch === '/' && peek(1) === '/') {
        next();
        next();
        while (i < len && peek() !== '\n' && peek() !== '\r') next();
      } else if (ch === '/' && peek(1) === '*') {
        next();
        next();
        let closed = false;
        while (i < len) {
          if (peek() === '*' && peek(1) === '/') {
            next();
            next();
            closed = true;
            break;
          }
          next();
        }
        if (!closed) err('Unterminated block comment');
      } else {
        break;
      }
    }
  }

  function isIdentStart(ch) {
    return ch && /[A-Za-z_$]/.test(ch);
  }

  function isIdentPart(ch) {
    return ch && /[A-Za-z0-9_$]/.test(ch);
  }

  function parseString(quote) {
    next(); // opening quote
    let out = '';
    while (i < len) {
      const ch = peek();
      if (ch === quote) {
        next();
        return out;
      }
      if (ch === '\\') {
        next();
        if (i >= len) err('Unterminated escape sequence');
        const esc = next();
        switch (esc) {
          case 'b': out += '\b'; break;
          case 'f': out += '\f'; break;
          case 'n': out += '\n'; break;
          case 'r': out += '\r'; break;
          case 't': out += '\t'; break;
          case 'v': out += '\v'; break;
          case '0': out += '\0'; break;
          case '\n':
          case '\r':
            // line continuation
            break;
          case 'x': {
            const hex = source.slice(i, i + 2);
            if (!/^[0-9a-fA-F]{2}$/.test(hex)) err('Invalid \\x escape');
            next(); next();
            out += String.fromCharCode(parseInt(hex, 16));
            break;
          }
          case 'u': {
            const hex = source.slice(i, i + 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) err('Invalid \\u escape');
            next(); next(); next(); next();
            out += String.fromCharCode(parseInt(hex, 16));
            break;
          }
          default:
            out += esc;
        }
      } else if (ch === '\n' || ch === '\r') {
        err('Unescaped newline in string');
      } else {
        out += next();
      }
    }
    err('Unterminated string literal');
  }

  function parseNumber() {
    const start = i;
    let sign = 1;
    if (peek() === '+' || peek() === '-') {
      if (next() === '-') sign = -1;
    }

    if (source.startsWith('Infinity', i)) {
      for (let k = 0; k < 8; k++) next();
      return sign * Infinity;
    }
    if (source.startsWith('NaN', i)) {
      for (let k = 0; k < 3; k++) next();
      return NaN;
    }

    if (peek() === '0' && (peek(1) === 'x' || peek(1) === 'X')) {
      next(); next();
      let hex = '';
      while (i < len && /[0-9a-fA-F]/.test(peek())) hex += next();
      if (!hex) err('Invalid hexadecimal number');
      return sign * parseInt(hex, 16);
    }

    let numStr = '';
    while (i < len && /[0-9]/.test(peek())) numStr += next();
    if (peek() === '.') {
      numStr += next();
      while (i < len && /[0-9]/.test(peek())) numStr += next();
    }
    if (peek() === 'e' || peek() === 'E') {
      numStr += next();
      if (peek() === '+' || peek() === '-') numStr += next();
      let expDigits = '';
      while (i < len && /[0-9]/.test(peek())) expDigits += next();
      if (!expDigits) err('Invalid exponent in number');
      numStr += expDigits;
    }
    if (!numStr || numStr === '.') {
      err(`Invalid number near "${source.slice(start, start + 10)}"`);
    }
    const val = Number(numStr);
    return sign * val;
  }

  function parseIdentifier() {
    let id = '';
    while (i < len && isIdentPart(peek())) {
      id += next();
    }
    return id;
  }

  function parseArray() {
    if (++depth > MAX_DEPTH) err('Maximum nesting depth exceeded');
    next(); // '['
    const arr = [];
    skipWhitespaceAndComments();
    if (peek() === ']') {
      next();
      depth--;
      return arr;
    }
    while (i < len) {
      skipWhitespaceAndComments();
      if (peek() === ']') {
        next();
        depth--;
        return arr;
      }
      arr.push(parseValue());
      skipWhitespaceAndComments();
      if (peek() === ',') {
        next();
        skipWhitespaceAndComments();
      } else if (peek() === ']') {
        next();
        depth--;
        return arr;
      } else {
        err(`Expected ',' or ']' in array, got '${peek() || 'EOF'}'`);
      }
    }
    err('Unterminated array');
  }

  function parseObject() {
    if (++depth > MAX_DEPTH) err('Maximum nesting depth exceeded');
    next(); // '{'
    const obj = {};
    skipWhitespaceAndComments();
    if (peek() === '}') {
      next();
      depth--;
      return obj;
    }
    while (i < len) {
      skipWhitespaceAndComments();
      if (peek() === '}') {
        next();
        depth--;
        return obj;
      }
      let key;
      const ch = peek();
      if (ch === '"' || ch === "'") {
        key = parseString(ch);
      } else if (isIdentStart(ch)) {
        key = parseIdentifier();
      } else if (ch >= '0' && ch <= '9') {
        key = String(parseNumber());
      } else {
        err(`Expected property key, got '${ch || 'EOF'}'`);
      }
      skipWhitespaceAndComments();
      if (peek() !== ':') err(`Expected ':' after key "${key}"`);
      next();
      skipWhitespaceAndComments();
      const val = parseValue();
      if (key !== '__proto__' && key !== 'constructor' && key !== 'prototype') {
        Object.defineProperty(obj, key, {
          value: val,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      skipWhitespaceAndComments();
      if (peek() === ',') {
        next();
        skipWhitespaceAndComments();
      } else if (peek() === '}') {
        next();
        depth--;
        return obj;
      } else {
        err(`Expected ',' or '}' in object, got '${peek() || 'EOF'}'`);
      }
    }
    err('Unterminated object');
  }

  function parseValue() {
    skipWhitespaceAndComments();
    if (i >= len) err('Unexpected end of input');
    const ch = peek();
    if (ch === '{') return parseObject();
    if (ch === '[') return parseArray();
    if (ch === '"' || ch === "'") return parseString(ch);
    if (ch === '-' || ch === '+' || ch === '.' || (ch >= '0' && ch <= '9')) return parseNumber();
    if (source.startsWith('true', i) && !isIdentPart(peek(4))) {
      for (let k = 0; k < 4; k++) next();
      return true;
    }
    if (source.startsWith('false', i) && !isIdentPart(peek(5))) {
      for (let k = 0; k < 5; k++) next();
      return false;
    }
    if (source.startsWith('null', i) && !isIdentPart(peek(4))) {
      for (let k = 0; k < 4; k++) next();
      return null;
    }
    if (source.startsWith('Infinity', i) && !isIdentPart(peek(8))) {
      for (let k = 0; k < 8; k++) next();
      return Infinity;
    }
    if (source.startsWith('NaN', i) && !isIdentPart(peek(3))) {
      for (let k = 0; k < 3; k++) next();
      return NaN;
    }
    err(`Unexpected token '${ch}'`);
  }

  const value = parseValue();
  skipWhitespaceAndComments();
  if (i < len) {
    err(`Unexpected trailing character '${peek()}'`);
  }
  return value;
}

/**
 * Strip optional Studio visual extensions so output is 100% strict standard WaveDrom JSON.
 */
export function toStrictWaveDromJSON(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const clone = structuredClone(doc);
  delete clone.studio;

  if (clone.head && typeof clone.head === 'object') {
    delete clone.head.subtitle;
  }

  const cleanSignalList = (arr) => {
    if (!Array.isArray(arr)) return arr;
    return arr.map((item) => {
      if (Array.isArray(item)) {
        return [item[0], ...cleanSignalList(item.slice(1))];
      }
      if (item && typeof item === 'object') {
        const out = { ...item };
        delete out.dir;
        delete out.accent;
        delete out.markers;
        delete out.fills;
        return out;
      }
      return item;
    });
  };

  if (Array.isArray(clone.signal)) {
    clone.signal = cleanSignalList(clone.signal);
  }
  return clone;
}
