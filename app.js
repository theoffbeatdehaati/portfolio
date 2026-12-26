(() => {
  const S = window.SITE, $ = (q, el = document) => el.querySelector(q);
  const KEY = 'gallery-v1', reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let folders = [], ready = false, drawn = null, openedHere = false;

  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]);
    n.append(...kids);
    return n;
  };
  const slug = s => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'gallery';
  const src = (p, w) => p.id.includes('/') ? p.id : `https://lh3.googleusercontent.com/d/${p.id}=w${w}`;
  const count = n => `${n} photograph${n === 1 ? '' : 's'}`;

  /* ---------- text and contact ---------- */
  $('h1').textContent = $('.foot-name').textContent = S.name;
  $('.role').textContent = S.role;
  const contacts = [
    S.whatsapp && ['WhatsApp', `https://wa.me/${S.whatsapp.replace(/\D/g, '')}`],
    S.instagram && ['Instagram', `https://www.instagram.com/${encodeURIComponent(S.instagram.replace('@', ''))}/`],
    S.email && ['Email', `mailto:${S.email}`]
  ].filter(Boolean);
  $('#contact').append(...contacts.map(([t, href], i) =>
    el('a', { className: 'button' + (i ? ' quiet' : ''), href, target: '_blank', rel: 'noopener', textContent: t })),
    el('button', { className: 'button quiet', type: 'button', 'data-share': 'site', textContent: 'Share this portfolio' }));

  /* ---------- the lamp ---------- */
  const hero = $('.hero'), lamp = $('.lamp');
  const setLamp = on => { hero.classList.toggle('lamp-off', !on); lamp.setAttribute('aria-pressed', on); };
  if (!reduced && !location.hash) {
    setLamp(false);
    const img = $('.hero-photo img');
    (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => setTimeout(() => setLamp(true), 450));
  }
  lamp.onclick = () => setLamp(hero.classList.contains('lamp-off'));

  /* ---------- galleries ---------- */
  const findTab = s => s === 'journey' ? journey() : folders.find(f => f.slug === s);

  // Every photograph once, newest year first.
  function journey() {
    const seen = new Set(), all = [];
    folders.forEach(f => f.photos.forEach(p => { if (p.date && !seen.has(p.id)) { seen.add(p.id); all.push(p); } }));
    all.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    return { name: 'Journey', slug: 'journey', photos: all };
  }

  function rows(photos, base, eager) {
    const box = el('div', { className: 'rows' });
    photos.forEach((p, i) => {
      const r = Math.min(Math.max(p.w / p.h, .4), 3);
      const img = el('img', {
        alt: '', decoding: 'async', loading: eager && i < 4 ? 'eager' : 'lazy', referrerPolicy: 'no-referrer',
        sizes: `(max-width: 799px) ${r > 1 ? 95 : 60}vw, ${Math.round(r * 32)}vw`
      });
      if (!p.id.includes('/')) img.srcset = [400, 800, 1200, 1600].map(w => `${src(p, w)} ${w}w`).join(', ');
      img.onerror = () => {
        if (img.dataset.retry || p.id.includes('/')) { a.remove(); return; }
        img.dataset.retry = 1; img.removeAttribute('srcset');
        img.src = `https://drive.google.com/thumbnail?id=${p.id}&sz=w1000`;
      };
      img.src = src(p, 800);
      const a = el('a', { href: `#/${base}/${encodeURIComponent(p.id)}`, 'aria-label': `Open photograph ${i + 1}` }, img);
      a.style.setProperty('--r', r.toFixed(4));
      a.onclick = () => { openedHere = true; };
      box.append(a);
    });
    return box;
  }

  function section(title, extra, body) {
    return el('section', {}, el('div', { className: 'head' }, el('h2', {}, title), extra), body);
  }

  function drawTabs(active) {
    const tabs = [['', 'All'], ...folders.map(f => [f.slug, f.name])];
    if (new Set(journey().photos.map(p => p.date.slice(0, 4))).size > 1) tabs.push(['journey', 'Journey']);
    const row = $('.tabs-row'), left = row.scrollLeft;
    row.replaceChildren(...tabs.map(([s, name]) => {
      const a = el('a', { href: `#/${s}`, textContent: name });
      if (s === active) a.setAttribute('aria-current', 'page');
      return a;
    }));
    row.scrollLeft = left;
    const cur = $('[aria-current]', row);
    if (cur) row.scrollTo({ left: cur.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
  }

  function draw(tab) {
    drawTabs(tab);
    const g = $('#gallery');
    if (!folders.length) return g.replaceChildren(el('p', { className: 'note', textContent: 'No galleries are shared yet. New work will appear here soon.' }));
    if (!tab) {
      g.replaceChildren(...folders.map((f, i) => {
        const pick = f.photos.slice(0, innerWidth < 800 ? 4 : 6);
        const more = el('a', { className: 'link', href: `#/${f.slug}`, textContent: `See ${f.photos.length === 1 ? 'the photograph' : `all ${f.photos.length}`}` });
        return section(el('a', { href: `#/${f.slug}`, textContent: f.name }), more, rows(pick, f.slug, !i));
      }));
    } else if (tab === 'journey') {
      const years = Object.groupBy ? Object.groupBy(journey().photos, p => p.date.slice(0, 4))
        : journey().photos.reduce((o, p) => ((o[p.date.slice(0, 4)] ||= []).push(p), o), {});
      g.replaceChildren(...Object.keys(years).sort().reverse().map((y, i) =>
        section(y, el('span', { textContent: count(years[y].length) }), rows(years[y], 'journey', !i))));
    } else {
      const f = findTab(tab);
      g.replaceChildren(section(f.name, el('button', { className: 'link', type: 'button', 'data-share': 'folder', textContent: 'Share this gallery' }), rows(f.photos, tab, true)));
    }
  }

  /* ---------- one photograph ---------- */
  const viewer = $('#viewer'), stage = $('.stage'), big = $('.stage img');
  let view = null; // { tab, photos, i }
  const width = () => Math.min(2400, Math.ceil(Math.max(innerWidth, 800) * Math.min(devicePixelRatio || 1, 2) / 400) * 400);

  function show(tab, id) {
    const f = findTab(tab), i = f.photos.findIndex(p => p.id === id);
    if (i < 0) return false;
    view = { tab, photos: f.photos, i };
    const p = f.photos[i];
    stage.classList.add('loading');
    big.referrerPolicy = 'no-referrer';
    big.width = p.w; big.height = p.h; big.style.width = 'auto'; big.style.height = 'auto';
    big.style.aspectRatio = `${p.w} / ${p.h}`;
    big.src = src(p, 800);
    const full = new Image();
    full.referrerPolicy = 'no-referrer';
    full.onload = () => { if (view && view.photos[view.i] === p) { big.src = full.src; stage.classList.remove('loading'); } };
    full.onerror = () => stage.classList.remove('loading');
    full.src = src(p, width());
    big.alt = `${f.name}, photograph ${i + 1} of ${f.photos.length}`;
    $('.where').textContent = `${i + 1} of ${f.photos.length}`;
    $('[data-do=prev]').disabled = i === 0;
    $('[data-do=next]').disabled = i === f.photos.length - 1;
    [i + 1, i - 1].forEach(n => { if (f.photos[n]) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = src(f.photos[n], width()); } });
    if (!viewer.open) viewer.showModal();
    return true;
  }
  function step(d) {
    const p = view && view.photos[view.i + d];
    if (p) { history.replaceState(null, '', `#/${view.tab}/${encodeURIComponent(p.id)}`); route(); }
  }
  function close() {
    if (!view) return;
    if (openedHere) { openedHere = false; history.back(); }
    else location.replace(`#/${view.tab}`);
  }
  viewer.addEventListener('cancel', e => { e.preventDefault(); close(); });
  viewer.addEventListener('click', e => {
    const d = e.target.dataset.do;
    if (d === 'close') close(); else if (d) step(d === 'next' ? 1 : -1);
  });
  addEventListener('keydown', e => {
    if (!view) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  let touch = null;
  stage.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!touch || (window.visualViewport && visualViewport.scale > 1.05)) return;
    const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
    touch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    else if (dy > 90) close();
  }, { passive: true });

  /* ---------- addresses: #/wedding and #/wedding/<photo> ---------- */
  function route(redraw) {
    if (!ready) return;
    if (location.hash && !location.hash.startsWith('#/')) return; // plain in-page links
    let [tab = '', id = ''] = location.hash.slice(2).split(/\/(.*)/s).map(s => { try { return decodeURIComponent(s); } catch { return ''; } });
    if (tab && !findTab(tab)) { tab = ''; id = ''; }
    const first = drawn === null;
    if (redraw === true || drawn !== tab) {
      const moved = drawn !== tab;
      drawn = tab;
      draw(tab);
      if (moved && (!first || tab)) $('#work').scrollIntoView({ behavior: 'instant' });
    }
    if (!(id && show(tab, id)) && viewer.open) { viewer.close(); view = null; }
  }
  addEventListener('hashchange', route);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href="#work"]');
    if (a) { e.preventDefault(); $('#work').scrollIntoView(); $('#work').focus({ preventScroll: true }); }
  });

  /* ---------- sharing ---------- */
  function toast(t) { const n = $('#toast'); (viewer.open ? viewer : document.body).append(n); n.textContent = t; n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('on'), 2600); }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-share]');
    if (!b) return;
    const home = location.href.split('#')[0], kind = b.dataset.share;
    const url = kind === 'site' ? home : home + location.hash;
    const title = kind === 'folder' ? `${findTab(drawn).name} by ${S.name}` : `Photographs by ${S.name}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title, url }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { prompt('Copy this link', url); }
  });

  /* ---------- data ---------- */
  function use(data, redraw) {
    const used = new Set(['journey']);
    folders = data.folders.map(f => {
      let s = slug(f.name), n = 2;
      while (used.has(s)) s = `${slug(f.name)}-${n++}`;
      used.add(s);
      return { ...f, slug: s };
    });
    ready = true;
    route(redraw);
  }
  async function start() {
    const api = S.api || 'demo/gallery.json';
    let old = null;
    try { const c = JSON.parse(localStorage.getItem(KEY)); if (c && c.api === api) old = c.data; } catch {}
    if (old) use(old);
    else $('#gallery').replaceChildren(el('p', { className: 'note', textContent: 'Opening the galleries…' }));
    try {
      const res = await fetch(api), data = await res.json();
      if (!Array.isArray(data.folders)) throw new Error(data.error || 'bad data');
      try { localStorage.setItem(KEY, JSON.stringify({ api, data })); } catch {}
      if (!old) use(data);
      else if (JSON.stringify(old.folders) !== JSON.stringify(data.folders)) use(data, true);
    } catch (err) {
      console.error(err);
      if (old) return; // the last copy is already on screen
      const again = el('button', { className: 'button', type: 'button', textContent: 'Try again', onclick: start });
      $('#gallery').replaceChildren(el('div', { className: 'note' }, el('p', { textContent: 'The galleries did not load. Check your connection, then try again.' }), again));
    }
  }
  start();

  /* ---------- app install ---------- */
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
  const install = $('#install');
  let ask = null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; install.hidden = false; });
  addEventListener('appinstalled', () => { install.hidden = true; });
  if (!standalone && /iPhone|iPad/.test(navigator.userAgent)) install.hidden = false;
  install.onclick = async () => {
    if (ask) { ask.prompt(); await ask.userChoice; ask = null; install.hidden = true; }
    else toast('Tap Share in Safari, then Add to Home Screen');
  };
})();
