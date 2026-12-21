// A small allowlist sanitizer for rich text. It runs unchanged in Node and in the browser.
// It never passes input markup through: tags are re-serialised from the allowlist and
// everything else is escaped text.
import { esc, safeUrl } from './util.js';

const ALLOWED = new Set(['p', 'br', 'strong', 'em', 'u', 's', 'a', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'span', 'mark', 'code']);
const ALIAS = { b: 'strong', i: 'em', div: 'p', strike: 's', del: 's', font: 'span', pre: 'code' };
// The only formatting kept from the toolbar: alignment on paragraphs and headings, two extra paragraph sizes, and theme colors.
const BLOCK = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'li', 'blockquote']);
const ALIGN = { center: 'ta-c', right: 'ta-r', justify: 'ta-j' };
const COLORS = new Set(['tc-accent', 'tc-accent2', 'tc-muted', 'tc-dark', 'tc-light']);
function classes(tag, attrs) {
  const cl = (/\bclass\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs) || [])[2] ?? (/\bclass\s*=\s*'([^']*)'/i.exec(attrs) || [])[1] ?? '';
  const have = cl.split(/\s+/), out = [];
  if (BLOCK.has(tag)) {
    const st = (/\bstyle\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs) || [])[2] || '', a = /text-align\s*:\s*(center|right|justify)/i.exec(st);
    const al = a ? ALIGN[a[1].toLowerCase()] : have.find((x) => /^ta-[crj]$/.test(x)); if (al) out.push(al);
    if (tag === 'p') { const z = have.find((x) => x === 'p1' || x === 'p3'); if (z) out.push(z); }
  }
  if (tag === 'span') { const t = have.find((x) => COLORS.has(x)); if (t) out.push(t); }
  return out.join(' ');
}
const DROP = /<(script|style|template|noscript|iframe|object|svg|math|title|textarea)\b[^>]*>[\s\S]*?(<\/\1\s*>|$)/gi;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

export function cleanRich(input, max = 20000) {
  let src = String(input ?? '').slice(0, max * 2).replace(/<!--[\s\S]*?(-->|$)/g, '').replace(DROP, '');
  const out = [];
  const stack = [];
  const re = /<(\/?)([a-z][a-z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let at = 0;
  let m;
  const text = (t) => { if (t) out.push(esc(decode(t))); };
  while ((m = re.exec(src))) {
    text(src.slice(at, m.index));
    at = re.lastIndex;
    let tag = m[2].toLowerCase();
    tag = ALIAS[tag] || tag;
    if (!ALLOWED.has(tag)) continue;
    if (tag === 'br') { out.push('<br>'); continue; }
    if (m[1]) {
      const i = stack.lastIndexOf(tag);
      if (i < 0) continue;
      while (stack.length > i) out.push(`</${stack.pop()}>`);
      continue;
    }
    if (tag === 'p' && stack.includes('p')) { while (stack.length) { const t = stack.pop(); out.push(`</${t}>`); if (t === 'p') break; } }
    if (tag === 'a') {
      const h = m[3].match(/\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const raw = decode(h ? h[2] ?? h[3] ?? h[4] ?? '' : '');
      const href = /^page:\w+$/.test(raw) ? raw : safeUrl(raw);
      if (!href || stack.includes('a')) continue;
      out.push(`<a href="${esc(href)}">`);
    } else {
      const k = classes(tag, m[3]);
      if (tag === 'span' && !k) continue; // A span is only kept for a color.
      out.push(k ? `<${tag} class="${k}">` : `<${tag}>`);
    }
    stack.push(tag);
  }
  text(src.slice(at));
  while (stack.length) out.push(`</${stack.pop()}>`);
  return out.join('').replace(/<p>(\s|<br>)*<\/p>/g, '').slice(0, max * 3).trim();
}
export const plain = (html) => decode(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
