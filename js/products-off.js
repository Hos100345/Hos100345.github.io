/* W-83: מוצר כבוי נעלם מהאתר.
   הרשימה בטבלה site_products (enabled=false = כבוי), מנוהלת ב-manage.html ← "מוצרים".
   הדף מסתיר כל קישור ל-studio/?p=<מוצר כבוי> — ואם הקישור בתוך כרטיס (.offer-card / [data-product-card]) את כל הכרטיס.
   מהר: הרשימה האחרונה שמורה ב-localStorage ומוחלת מיד; אחר כך נטענת מהשרת ומוחלת שוב.
   מנהל מחובר (המייל של הושעיה) רואה הכול — מוצר כבוי מסומן ולא מוסתר.
   תקלת רשת = לא מסתירים כלום חדש (fail-open). נטען כסקריפט רגיל בסוף ה-body, לפני סקריפטים עם defer. */
(function () {
  var KEY = 'site_products_off', C = window.SUPABASE_CONFIG || { url: 'https://sccivxenkyzxolpraexf.supabase.co', anonKey: 'sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz' };
  function isAdmin() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var s = JSON.parse(localStorage.getItem(k) || '{}'), u = s && (s.user || (s.currentSession && s.currentSession.user)); if (u && String(u.email || '').toLowerCase() === 'hoshaya@gmail.com') return true; } } } catch (e) {}
    return false;
  }
  function cached() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function prodOf(href) {
    try { var u = new URL(href, location.href); if (!/\/studio\/?$/.test(u.pathname.replace(/index\.html$/, ''))) return null; if (u.searchParams.has('cart')) return null; return u.searchParams.get('p'); } catch (e) { return null; }
  }
  var admin = isAdmin();
  function apply(off) {
    var set = {}; off.forEach(function (k) { set[k] = 1; });
    window.SITE_PRODUCTS_OFF = off.slice();
    document.querySelectorAll('a[href*="studio/"]').forEach(function (a) {
      var p = prodOf(a.getAttribute('href')); if (!p) return;
      var box = a.closest('.offer-card,[data-product-card]') || a, is = !!set[p];
      if (admin) { box.style.opacity = is ? '.45' : ''; box.title = is ? 'כבוי — רק מנהל רואה (manage.html ← מוצרים)' : ''; return; }
      if (is) { box.style.display = 'none'; box.setAttribute('data-off', ''); }
      else if (box.hasAttribute('data-off')) { box.style.display = ''; box.removeAttribute('data-off'); }
    });
    if (admin) return;
    // במות תלת־ממד בחנות: data-items / data-names / data-links — מוציאים מוצר כבוי (לפני ש-showcase-3d.js קורא אותן)
    document.querySelectorAll('[data-links]').forEach(function (st) {
      var it = (st.getAttribute('data-items') || '').split(','), nm = (st.getAttribute('data-names') || '').split(','), lk = (st.getAttribute('data-links') || '').split(',');
      var keep = lk.map(function (l) { return !set[prodOf(l)]; });
      if (keep.every(Boolean)) return;
      var f = function (arr) { return arr.filter(function (_, i) { return keep[i] !== false; }).join(','); };
      st.setAttribute('data-items', f(it)); st.setAttribute('data-names', f(nm)); st.setAttribute('data-links', f(lk));
    });
  }
  apply(cached());
  var done; window.SITE_PRODUCTS_READY = new Promise(function (r) { done = r; setTimeout(r, 2500); });
  var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
  fetch(C.url + '/rest/v1/site_products?select=key&enabled=eq.false', { headers: { apikey: C.anonKey, Authorization: 'Bearer ' + C.anonKey }, signal: ctl ? ctl.signal : undefined })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (rows) { clearTimeout(t); var off = (rows || []).map(function (r) { return r.key; }); try { localStorage.setItem(KEY, JSON.stringify(off)); } catch (e) {} apply(off); done(); })
    .catch(function () { clearTimeout(t); done(); });
})();
