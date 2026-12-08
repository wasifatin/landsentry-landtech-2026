/**
 * LandSentry — text sanitiser (defence in depth against HTML/script injection)
 * Removes the characters that are needed to break out of HTML text or attributes: < > " ' `
 * Applied at every entry point (PDF text, manual form, saved data, file names) so nothing
 * hostile can be stored, and in addition to — not instead of — escaping on output.
 */
const BAD_CHARS = /[<>"'`]/g;

export const cleanText = (v) => (typeof v === 'string' ? v.replace(BAD_CHARS, '') : v);

export function deepClean(x, depth = 0) {
  if (depth > 12) return x;
  if (typeof x === 'string') return cleanText(x);
  if (Array.isArray(x)) return x.map(v => deepClean(v, depth + 1));
  if (x && typeof x === 'object') {
    const out = {};
    for (const k of Object.keys(x)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = deepClean(x[k], depth + 1);
    }
    return out;
  }
  return x;
}

