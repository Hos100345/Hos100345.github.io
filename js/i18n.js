/* i18n.js — the language picker and the translation layer for Itzuvishi pages (W-i18n).
 *
 * ⛔ Load only on Itzuvishi pages. The balloon site and mikdash/ must not load it.
 * Hebrew is the default. In Hebrew this file adds only the picker and changes nothing else:
 * no dictionary is downloaded and no text is touched.
 *
 * In another language (the ?lang=en parameter, or the choice saved in localStorage 'itz.lang'):
 *  1. <html lang/dir> switches to LTR immediately, and the body stays hidden until the first pass (fallback after 2.5s).
 *  2. The dictionary js/i18n/<lang>-<name>.js is loaded for every name in data-dicts on the script tag.
 *  3. The page is translated by its text: text nodes, attributes (placeholder/title/aria-label/alt/data-share-text),
 *     title and meta. A MutationObserver also translates text that JS adds later (toasts, windows, prices).
 *     This keeps the HTML/JS of each page untouched, and parallel sessions do not conflict over data-i18n markup.
 *  4. A string with no translation stays Hebrew (fallback), and is collected in ITZ_I18N.missing for building the dictionary.
 *
 * Dictionary keys = Hebrew text with whitespace collapsed to one space and trimmed.
 * Mixed paragraph (text + inline tags such as <b>/<a>) = one key with placeholders: "מעצבים <0>בטלפון</0>, ו..." →
 *   "Design on your <0>phone</0>, and…". The original elements are kept and moved (attributes and JS references stay valid).
 * {0} in a key = a variable part (number/name): "{0} מוצרים" → "{0} products".
 * Elements with translate="no" / .notranslate / data-i18n-skip are not translated (customer content, the picker).
 *
 * WhatsApp: links and window.open to wa.me get the translated text + a Hebrew line for Hoshaya ("לקוח דובר אנגלית").
 * Adding a language = an entry in LANGS + a dictionary js/i18n/<code>-<name>.js. Nothing else.
 * Until a page has every dictionary in a language, limit it with data-langs (studio: he,en).
 */
(function () {
  'use strict';
  var LANGS = { he: { label: 'עברית', dir: 'rtl', note: '' },
                en: { label: 'English', dir: 'ltr', note: 'לקוח דובר אנגלית' },
                fr: { label: 'Français', dir: 'ltr', note: 'לקוח דובר צרפתית' },
                ru: { label: 'Русский', dir: 'ltr', note: 'לקוח דובר רוסית' } };
  var KEY = 'itz.lang';
  var me = document.currentScript;
  /* data-langs="he,en": a page whose dictionaries exist only for some languages offers only those.
     A saved choice the page lacks (French on a page with no French yet) shows English, and the saved choice is kept for the other pages. */
  var only = me && me.getAttribute('data-langs');
  if (only) { var keep = {}; only.split(/[\s,]+/).forEach(function (c) { if (LANGS[c]) keep[c] = LANGS[c]; }); if (keep.he) LANGS = keep; }
  var base = me ? me.src.replace(/[^\/]*$/, '') : 'js/';
  var ver = me && /[?&]v=([^&]+)/.exec(me.src); ver = ver ? ver[1] : '1';
  var dictNames = ((me && me.getAttribute('data-dicts')) || 'site').split(/[\s,]+/).filter(Boolean);

  function readLang() {
    var q = /[?&]lang=([a-z]{2})/.exec(location.search);
    if (q && LANGS[q[1]]) { try { localStorage.setItem(KEY, q[1]); } catch (e) {} return q[1]; }
    try { var s = localStorage.getItem(KEY); if (s && LANGS[s]) return s; if (s && s !== 'he' && LANGS.en) return 'en'; } catch (e) {}
    return 'he';
  }
  var lang = readLang();
  /* data-page-lang: a page already written in that language (one-match.html) — visiting it saves the choice, no translation.
     data-alt-<lang>: this page has a separate version in that language — go there (matchito-info → one-match).
     data-picker="none": the page already has its own language link. */
  var pageLang = me && me.getAttribute('data-page-lang');
  if (pageLang && LANGS[pageLang] && !/[?&]lang=/.test(location.search)) { lang = pageLang; try { localStorage.setItem(KEY, lang); } catch (e) {} }
  function alt(l) { return me && me.getAttribute('data-alt-' + l); }
  if (lang !== (pageLang || 'he') && alt(lang)) { location.replace(alt(lang) + location.hash); return; }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('[data-set-lang]');
    if (a && LANGS[a.getAttribute('data-set-lang')]) try { localStorage.setItem(KEY, a.getAttribute('data-set-lang')); } catch (x) {}
  }, true);
  var API = window.ITZ_I18N = { lang: lang, langs: LANGS, dict: {}, pats: [], missing: {}, t: tr,
    add: function (l, d) { if (l !== lang) return; for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) addKey(norm(k), d[k]); },
    set: setLang };

  function setLang(l) {
    if (!LANGS[l] || l === lang) return;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    if (alt(l)) { location.href = alt(l); return; }
    /* clean reload: drop ?lang= so the saved choice wins */
    var u = location.pathname + location.search.replace(/([?&])lang=[a-z]{2}(&|$)/, function (m, a, b) { return b ? a : ''; }).replace(/\?$/, '') + location.hash;
    location.replace(u);
  }

  /* ── the picker ── */
  /* Two languages = one short button (the other language); three or more = a list. On a narrow screen only the code (EN) shows. */
  var CSS = '.itz-lang{display:inline-flex;align-items:center;gap:.3rem;color:inherit;font:inherit;font-size:.85rem;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap;' +
      'border:1.5px solid currentColor;border-radius:999px;padding:.3rem .6rem;min-height:36px;min-width:36px;justify-content:center;background:transparent;cursor:pointer}' +
    '.itz-lang:focus-visible,.itz-lang select:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}' +
    '.itz-lang select{font:inherit;color:inherit;background:transparent;border:0;padding:0;cursor:pointer}' +
    '.itz-lang option{color:#111;background:#fff}' +
    '.itz-lang .itz-s{display:none}' +
    '@media(max-width:480px){.itz-lang .itz-f{display:none}.itz-lang .itz-s{display:inline}}' +
    '.itz-lang--float{position:fixed;z-index:9990;bottom:12px;inset-inline-start:12px;background:#fff;color:#1e1b4b;border-color:#c7d2fe;box-shadow:0 2px 10px rgba(0,0,0,.18)}' +
    /* English: the page body becomes LTR even when the page CSS fixes body{direction:rtl} */
    'html[dir=ltr] body{direction:ltr}';
  var SHORT = { he: 'עב', en: 'EN', fr: 'FR', ru: 'RU' };
  function picker() {
    if (me && me.getAttribute('data-picker') === 'none') return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var slots = document.querySelectorAll('[data-lang-picker]');
    var host = slots.length ? null : document.body;
    var codes = Object.keys(LANGS);
    function make(float) {
      var w;
      if (codes.length === 2) {
        var other = codes[0] === lang ? codes[1] : codes[0];
        w = document.createElement('button'); w.type = 'button';
        /* no aria-label: the accessible name = the visible text (English / EN), as axe label-content-name-mismatch requires */
        w.lang = other; w.title = LANGS[other].label;
        w.innerHTML = '<span aria-hidden="true">🌐</span><span class="itz-f">' + LANGS[other].label + '</span><span class="itz-s">' + (SHORT[other] || other.toUpperCase()) + '</span>';
        w.addEventListener('click', function () { setLang(other); });
      } else {
        w = document.createElement('label');
        w.innerHTML = '<span aria-hidden="true">🌐</span>';
        var s = document.createElement('select');
        s.setAttribute('aria-label', 'Language / שפה');
        codes.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = LANGS[c].label; o.lang = c; if (c === lang) o.selected = true; s.appendChild(o); });
        s.addEventListener('change', function () { setLang(s.value); });
        w.appendChild(s);
      }
      w.className = 'itz-lang notranslate' + (float ? ' itz-lang--float' : '');
      w.setAttribute('translate', 'no');
      return w;
    }
    if (host) host.appendChild(make(true));
    else for (var i = 0; i < slots.length; i++) slots[i].appendChild(make(false));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', picker); else picker();

  if (lang === 'he' || lang === pageLang) return;

  /* ═══════════ from here on: a non-Hebrew language only ═══════════ */
  var root = document.documentElement;
  root.lang = lang; root.dir = LANGS[lang].dir;
  var hide = document.createElement('style');
  hide.textContent = 'html.itz-wait body{visibility:hidden}';
  document.head.appendChild(hide); root.classList.add('itz-wait');
  function reveal() { root.classList.remove('itz-wait'); }
  setTimeout(reveal, 2500);

  var HEB = /[֐-׿]/;
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function addKey(k, v) {
    if (k.indexOf('{0}') >= 0) {
      var parts = k.split(/\{(\d)\}/), re = '^', order = [];
      for (var i = 0; i < parts.length; i++) {
        if (i % 2) { re += '(.+?)'; order.push(+parts[i]); } else re += parts[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }
      API.pats.push({ re: new RegExp(re + '$'), v: v, order: order });
    } else API.dict[k] = v;
  }
  function tr(s, record) {
    var k = norm(s);
    if (!k || !HEB.test(k)) return null;
    if (Object.prototype.hasOwnProperty.call(API.dict, k)) return API.dict[k];
    for (var i = 0; i < API.pats.length; i++) {
      var p = API.pats[i], m = p.re.exec(k);
      if (m) {
        var out = p.v;
        for (var j = 0; j < p.order.length; j++) {
          var val = m[j + 1], sub = HEB.test(val) ? (tr(val) || val) : val;
          out = out.split('{' + p.order[j] + '}').join(sub);
        }
        return out;
      }
    }
    /* a summary line built from parts ("Memory · 12 pairs · 24 cards · 2 pages") — translate each part on its own */
    if (k.indexOf(' · ') > 0) {
      var segs = k.split(' · '), ok = true;
      for (var q = 0; q < segs.length && ok; q++) if (HEB.test(segs[q])) { var ts = tr(segs[q], false); if (ts == null) ok = false; else segs[q] = ts; }
      if (ok) return segs.join(' · ');
    }
    if (record !== false) API.missing[k] = (API.missing[k] || 0) + 1;
    return null;
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, TEMPLATE: 1, CODE: 1, PRE: 1 };
  var INLINE = { A: 1, B: 1, I: 1, STRONG: 1, EM: 1, SPAN: 1, SMALL: 1, U: 1, MARK: 1, SUP: 1, SUB: 1, BDI: 1, BDO: 1, ABBR: 1, TIME: 1, Q: 1, S: 1, DEL: 1, INS: 1, BIG: 1, KBD: 1, DFN: 1, CITE: 1 };
  var ATOM = { BR: 1, IMG: 1, svg: 1, SVG: 1, WBR: 1, INPUT: 1, PICTURE: 1, CANVAS: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-share-text', 'aria-description', 'aria-roledescription', 'data-tip', 'data-names'];

  function skipped(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP[e.tagName]) return true;
      if (e.isContentEditable) return true;
      if (e.getAttribute('translate') === 'no' || e.hasAttribute('data-i18n-skip') || (e.classList && e.classList.contains('notranslate'))) return true;
    }
    return false;
  }
  function hasHeb(n) { return HEB.test(n.textContent || ''); }

  /* Is it a mixed "unit" (direct text + inline element with text, and no block children)? */
  function isUnit(el) {
    var directText = false, inlineText = false;
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { if (/\S/.test(c.nodeValue) && /[^\s.,:;!?()\-–—·•|/]/.test(c.nodeValue)) directText = true; }
      else if (c.nodeType === 1) {
        if (INLINE[c.tagName]) { if (!unitOk(c)) return false; if (/\S/.test(c.textContent)) inlineText = true; }
        else if (!ATOM[c.tagName]) return false;
      }
    }
    return directText && inlineText;
  }
  function unitOk(el) {
    for (var c = el.firstChild; c; c = c.nextSibling)
      if (c.nodeType === 1 && !(INLINE[c.tagName] ? unitOk(c) : ATOM[c.tagName])) return false;
    return true;
  }
  function serialize(el, list) {
    var s = '';
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) s += c.nodeValue;
      else if (c.nodeType === 1) {
        var i = list.length; list.push(c);
        s += ATOM[c.tagName] ? '<' + i + '/>' : '<' + i + '>' + serialize(c, list) + '</' + i + '>';
      }
    }
    return s;
  }
  function build(str, list) {
    var frag = document.createDocumentFragment(), stack = [frag], re = /<(\/?)(\d+)(\/?)>/g, last = 0, m;
    while ((m = re.exec(str))) {
      if (m.index > last) stack[stack.length - 1].appendChild(document.createTextNode(str.slice(last, m.index)));
      last = re.lastIndex;
      var el = list[+m[2]];
      if (!el) continue;
      if (m[1]) { if (stack.length > 1) stack.pop(); }
      else if (m[3]) stack[stack.length - 1].appendChild(el);
      else { while (el.firstChild) el.removeChild(el.firstChild); stack[stack.length - 1].appendChild(el); stack.push(el); }
    }
    if (last < str.length) stack[stack.length - 1].appendChild(document.createTextNode(str.slice(last)));
    return frag;
  }

  function doText(n) {
    var v = n.nodeValue; if (!HEB.test(v)) return;
    var t = tr(v);
    if (t == null) {
      /* Hebrew left as-is (customer content, names, learning content) — its own direction, so it isn't scrambled inside an LTR page */
      var p = n.parentNode;
      if (p && p.nodeType === 1 && p.childNodes.length === 1 && !p.hasAttribute('dir') && p !== document.body && p.tagName !== 'TITLE' && p.tagName !== 'OPTION') p.setAttribute('dir', 'auto');
      return;
    }
    var lead = /^\s*/.exec(v)[0], trail = /\s*$/.exec(v)[0];
    n.nodeValue = lead + t + trail;
  }
  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = el.getAttribute(ATTRS[i]);
      if (a && HEB.test(a)) {
        var t;
        if (ATTRS[i] === 'data-names') t = a.split(',').map(function (x) { return tr(x) || x; }).join(',');
        else t = tr(a);
        if (t != null && t !== a) el.setAttribute(ATTRS[i], t);
      }
    }
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) && HEB.test(el.value)) { var tv = tr(el.value); if (tv != null) el.value = tv; }
    if (el.tagName === 'META') { var c = el.getAttribute('content'); if (c && HEB.test(c)) { var tc = tr(c); if (tc != null) el.setAttribute('content', tc); } }
    if (el.tagName === 'A') fixWa(el);
  }
  function walk(node) {
    if (node.nodeType === 3) { if (node.parentNode && !skipped(node.parentNode)) doText(node); return; }
    if (node.nodeType !== 1) return;
    /* a text box: its typed content is the customer's, but its label and placeholder are ours */
    if (node.tagName === 'TEXTAREA' && !(node.parentNode && skipped(node.parentNode)) && !node.closest('[data-i18n-skip],[translate="no"],.notranslate')) { doAttrs(node); return; }
    if (skipped(node)) return;
    doAttrs(node);
    if (!hasHeb(node)) { var q = node.querySelectorAll ? node.querySelectorAll('[placeholder],[title],[aria-label],[alt],[data-share-text],[data-names],a[href*="wa.me"],input[type=button],input[type=submit]') : []; for (var j = 0; j < q.length; j++) if (!skipped(q[j])) doAttrs(q[j]); return; }
    if (isUnit(node)) {
      var list = [], key = serialize(node, list), t = tr(key, true);
      if (t != null) { for (var a = 0; a < list.length; a++) doAttrs(list[a]); node.replaceChildren ? node.replaceChildren(build(t, list)) : (node.textContent = '', node.appendChild(build(t, list))); return; }
      /* no translation for the whole unit → do not record the fragments as well */
      var miss = API.missing; API.missing = {}; walkKids(node); API.missing = miss; return;
    }
    walkKids(node);
  }
  function walkKids(node) { for (var c = node.firstChild; c; c = c.nextSibling) walk(c); }

  /* ── WhatsApp: the customer's text + a Hebrew note for Hoshaya ── */
  function waText(t) {
    var heb = HEB.test(t), en = heb ? tr(t, true) : null, note = LANGS[lang].note;
    if (t.indexOf(note) >= 0) return t;
    /* French/Russian: Hoshaya does not read them — the Hebrew original goes along under the customer's text */
    if (heb && en && lang !== 'en') return en + '\n\n— — —\n' + t + '\n(' + note + ')';
    return (en || t) + '\n\n(' + note + ')';
  }
  function waUrl(u) {
    if (!/^(https?:)?\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//.test(u)) return u;
    try {
      var url = new URL(u, location.href), t = url.searchParams.get('text');
      if (t == null) return u;
      url.searchParams.set('text', waText(t));
      return url.toString();
    } catch (e) { return u; }
  }
  function fixWa(a) {
    var h = a.getAttribute('href');
    if (h && /wa\.me|whatsapp\.com/.test(h) && h.indexOf(encodeURIComponent(LANGS[lang].note)) < 0) {
      var n = waUrl(h); if (n !== h) a.setAttribute('href', n);
    }
  }
  var _open = window.open;
  window.open = function (u) { var a = [].slice.call(arguments); if (typeof u === 'string') a[0] = waUrl(u); return _open.apply(window, a); };
  ['alert', 'confirm', 'prompt'].forEach(function (f) {
    var o = window[f]; if (!o) return;
    window[f] = function (m) { var a = [].slice.call(arguments); if (typeof m === 'string' && HEB.test(m)) { var t = tr(m); if (t != null) a[0] = t; } return o.apply(window, a); };
  });

  /* ── run ── */
  var mo, started = false, loaded = 0;
  function pass() {
    walk(document.documentElement);
    if (mo) mo.takeRecords();
  }
  function start() {
    if (started) return; started = true;
    pass();
    mo = new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.type === 'childList') {
          var tg = r.target;
          if (tg.nodeType === 1 && r.addedNodes.length && hasHeb(tg) && !skipped(tg) && isUnit(tg)) walk(tg);
          else for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
        }
        else if (r.type === 'characterData') { if (r.target.parentNode && !skipped(r.target.parentNode)) { var p = r.target.parentNode; if (isUnit(p)) walk(p); else doText(r.target); } }
        else if (r.type === 'attributes' && !skipped(r.target)) doAttrs(r.target);
      }
      mo.takeRecords();
    });
    mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['href', 'content']) });
    reveal();
  }
  function ready() { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start(); }
  function done() { if (++loaded >= dictNames.length) ready(); }
  dictNames.forEach(function (n) {
    var s = document.createElement('script');
    s.src = base + 'i18n/' + lang + '-' + n + '.js?v=' + ver;
    s.onload = done; s.onerror = done;
    document.head.appendChild(s);
  });
})();
