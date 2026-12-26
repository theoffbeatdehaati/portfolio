(() => {
  const S = { cover: '', coverX: 50, intro: '', tile: 100, title: 100, tab: 100, form: true, motion: true, watermark: true, watermarkAll: false, ...window.SITE }, $ = (q, el = document) => el.querySelector(q);
  const KEY = 'gallery-v2', reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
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

  const moving = () => S.motion && !reduced;

  /* ---------- the lamp ---------- */
  const hero = $('.hero'), lamp = $('.lamp'), heroImg = $('.hero-photo img');
  const lampCover = { srcset: heroImg.srcset, src: heroImg.getAttribute('src'), alt: heroImg.alt };
  const setLamp = on => { hero.classList.toggle('lamp-off', !on); lamp.setAttribute('aria-pressed', on); };
  const lightUp = !reduced && !location.hash;
  if (lightUp) setLamp(false);
  lamp.onclick = () => setLamp(hero.classList.contains('lamp-off'));
  // Waits for the saved cover, so the lamp never lights the wrong picture.
  let opened = false;
  function openHero() {
    if (opened) return;
    opened = true;
    if (lightUp) (heroImg.decode ? heroImg.decode().catch(() => {}) : Promise.resolve()).then(() => setTimeout(() => setLamp(true), moving() ? 300 : 0));
  }
  setTimeout(openHero, 3500);

  /* ---------- everything the admin page can change ---------- */
  let coverNow = '';
  function apply(site) {
    for (const k in site) if (k in S && k !== 'api') S[k] = site[k];
    $('h1').textContent = $('.foot-name').textContent = $('.mark').textContent = S.name;
    document.title = `${S.name}, photographer`;
    $('.role').textContent = S.role;
    $('.intro p').textContent = S.intro;
    $('.intro').hidden = !S.intro;
    $('.mark').hidden = !S.watermark;
    const root = document.documentElement;
    root.classList.toggle('marked', S.watermarkAll);
    root.style.setProperty('--name', JSON.stringify(S.name));
    ['tile', 'title', 'tab'].forEach(k => root.style.setProperty(`--${k}`, S[k] / 100));
    root.style.setProperty('--cover-x', `${S.coverX}%`);
    root.classList.toggle('motion', moving());
    if (S.cover !== coverNow) {
      coverNow = S.cover;
      const lampBack = () => { coverNow = ''; hero.classList.remove('own-cover'); heroImg.onerror = null; Object.assign(heroImg, lampCover); };
      if (!S.cover) lampBack();
      else {
        hero.classList.add('own-cover');
        heroImg.onerror = lampBack; // the photo was removed from Drive or made private
        heroImg.referrerPolicy = 'no-referrer'; heroImg.alt = `Photograph by ${S.name}`;
        heroImg.srcset = ''; heroImg.src = src({ id: S.cover }, innerWidth < 800 ? 1200 : 1600);
      }
    }
    const wa = String(S.whatsapp).replace(/\D/g, ''), ig = S.instagram.replace('@', '');
    $('#links').replaceChildren(...[
      wa && ['WhatsApp', `https://wa.me/${wa}`],
      ig && [`Instagram @${ig}`, `https://www.instagram.com/${encodeURIComponent(ig)}/`],
      S.email && ['Email', `mailto:${S.email}`]
    ].filter(Boolean).map(([t, href], i) => el('a', { className: 'button' + (i ? ' quiet' : ''), href, target: '_blank', rel: 'noopener', textContent: t })));
    $('#ask').hidden = !(S.form && S.api);
    $('#ask-wa').hidden = !wa;
    document.querySelectorAll('a[href="#contact"]').forEach(a => { a.hidden = !(wa || ig || S.email || (S.form && S.api)); });
  }
  apply({});

  /* ---------- visit counts: what was opened, never who opened it ---------- */
  let own = false, counted = { visit: false, tabs: [], photos: [] }, unsent = { tabs: [], photos: [] };
  try { own = !!localStorage.getItem('owner'); counted = JSON.parse(sessionStorage.getItem('counted')) || counted; } catch {}
  const counting = S.api && !own && window.parent === window && !navigator.webdriver && !/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent);
  const remember = () => { try { sessionStorage.setItem('counted', JSON.stringify(counted)); } catch {} };
  function opening(kind, what) { // each tab and photo once per visit
    if (!counting || counted[kind].includes(what)) return;
    counted[kind].push(what); unsent[kind].push(what); remember();
  }
  function sendCounts() {
    if (!counting || (counted.visit && !unsent.tabs.length && !unsent.photos.length)) return;
    const body = JSON.stringify({ stats: 1, visit: !counted.visit, ...unsent });
    counted.visit = true; unsent = { tabs: [], photos: [] }; remember();
    fetch(S.api, { method: 'POST', body, keepalive: true, mode: 'no-cors', credentials: 'omit' }).catch(() => {});
  }
  setTimeout(sendCounts, 8000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sendCounts(); });
  addEventListener('pagehide', sendCounts);

  /* ---------- galleries ---------- */
  const findTab = s => s === 'journey' ? journey() : folders.find(f => f.slug === s);

  // Every photograph once, newest year first.
  function journey() {
    const seen = new Set(), all = [];
    folders.forEach(f => f.photos.forEach(p => { if (p.date && !seen.has(p.id)) { seen.add(p.id); all.push(p); } }));
    all.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    return { name: 'Journey', slug: 'journey', photos: all };
  }

  const lights = 'IntersectionObserver' in window && new IntersectionObserver(seen => seen.forEach(({ isIntersecting, target: img }) => {
    if (!isIntersecting) return;
    lights.unobserve(img);
    const on = () => img.classList.add('lit');
    img.complete ? on() : img.addEventListener('load', on, { once: true });
  }), { threshold: .12 });

  function rows(photos, base, eager) {
    const box = el('div', { className: 'rows' });
    photos.forEach((p, i) => {
      const r = Math.min(Math.max(p.w / p.h, .4), 3);
      const img = el('img', {
        alt: '', decoding: 'async', draggable: false, loading: eager && i < 4 ? 'eager' : 'lazy', referrerPolicy: 'no-referrer',
        sizes: `(max-width: 799px) ${Math.min(95, Math.round((r > 1 ? 95 : 60) * Math.max(1, S.tile / 100)))}vw, ${Math.min(95, Math.round(r * 32 * S.tile / 100))}vw`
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
      if (lights) lights.observe(img); else img.classList.add('lit');
      box.append(a);
    });
    return box;
  }

  function section(title, extra, body) {
    return el('section', {}, el('div', { className: 'head' }, el('h2', {}, title), extra), body);
  }

  let lineAt = '';
  document.fonts?.ready.then(() => { lineAt = ''; if (ready) drawTabs(drawn || ''); });
  function drawTabs(active) {
    const tabs = [['', 'All'], ...folders.map(f => [f.slug, f.name])];
    if (new Set(journey().photos.map(p => p.date.slice(0, 4))).size > 1) tabs.push(['journey', 'Journey']);
    const row = $('.tabs-row'), left = row.scrollLeft;
    row.replaceChildren(...tabs.map(([s, name]) => {
      const a = el('a', { href: `#/${s}`, textContent: name });
      if (s === active) a.setAttribute('aria-current', 'page');
      return a;
    }));
    const line = el('i', { className: 'line' }), at = c => `translateX(${c.offsetLeft}px) scaleX(${c.offsetWidth / 100})`;
    const cur = $('[aria-current]', row);
    row.append(line);
    line.style.transform = lineAt || at(cur);
    line.offsetWidth; // start from the old tab, then slide
    line.style.transform = lineAt = at(cur);
    row.scrollLeft = left;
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
  const width = () => Math.min(1600, Math.ceil(Math.max(innerWidth, 800) * Math.min(devicePixelRatio || 1, 2) / 400) * 400);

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
    if (!viewer.open) {
      opening('photos', p.id);
      const tile = tileOf(p.id), open = () => { if (tile) tile.style.viewTransitionName = ''; big.style.viewTransitionName = 'photo'; viewer.showModal(); };
      if (tile && moving() && document.startViewTransition) {
        tile.style.viewTransitionName = 'photo';
        document.startViewTransition(open).finished.finally(() => { big.style.viewTransitionName = ''; });
      } else viewer.showModal();
    }
    return true;
  }
  const tileOf = id => {
    const im = [...document.querySelectorAll('.rows a')].find(a => a.hash.endsWith('/' + encodeURIComponent(id)))?.firstChild;
    const b = im?.getBoundingClientRect();
    return b && b.bottom > 0 && b.top < innerHeight ? im : null;
  };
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
    if (tab) opening('tabs', findTab(tab).name);
    const first = drawn === null;
    if (redraw === true || drawn !== tab) {
      const moved = drawn !== tab;
      drawn = tab;
      draw(tab);
      if (moved && (!first || tab)) $('#work').scrollIntoView({ behavior: 'instant' });
    }
    if (!(id && show(tab, id)) && viewer.open) {
      const tile = view && tileOf(view.photos[view.i].id);
      view = null;
      if (tile && moving() && document.startViewTransition) {
        big.style.viewTransitionName = 'photo';
        document.startViewTransition(() => { big.style.viewTransitionName = ''; viewer.close(); tile.style.viewTransitionName = 'photo'; })
          .finished.finally(() => { tile.style.viewTransitionName = ''; });
      } else viewer.close();
    }
  }
  addEventListener('hashchange', route);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href="#work"], a[href="#contact"]');
    if (a) { e.preventDefault(); const to = $(a.getAttribute('href')); to.scrollIntoView(); to.focus({ preventScroll: true }); }
  });

  // Makes saving a photo harder. It cannot stop screenshots.
  ['contextmenu', 'dragstart'].forEach(t => document.addEventListener(t, e => { if (e.target.closest('.rows, .stage, .hero-photo')) e.preventDefault(); }));

  /* ---------- contact form ---------- */
  const form = $('#ask'), result = $('.result');
  const say = (t, focus) => { result.textContent = t; if (focus) focus.focus(); };
  function answers() {
    const f = Object.fromEntries(new FormData(form)), okContact = /\S+@\S+\.\S+/.test(f.contact) || f.contact.replace(/\D/g, '').length >= 8;
    const bad = [[!f.name.trim(), form.elements.name, 'Add your name.'], [!okContact, form.elements.contact, 'Add a phone number or email so I can reply.']];
    bad.forEach(([no, n]) => n.setAttribute('aria-invalid', no));
    const first = bad.find(b => b[0]);
    if (first) { say(first[2], first[1]); return null; }
    say('');
    return f;
  }
  form.onsubmit = async e => {
    e.preventDefault();
    const f = answers(), b = $('[type=submit]', form);
    if (!f) return;
    b.disabled = true; say('Sending…');
    try {
      // Sent as plain text: Google's script server does not answer the check browsers make before JSON.
      const got = await (await fetch(S.api, { method: 'POST', body: JSON.stringify(f) })).json();
      if (!got.ok) throw new Error(got.error);
      form.reset(); say('Message sent. I will get back to you soon.');
    } catch (err) {
      console.error(err);
      say(`The message was not sent, and your text is still here. Try again${S.whatsapp ? ', or use Send on WhatsApp' : ' in a little while'}.`);
    }
    b.disabled = false;
  };
  $('#ask-wa').onclick = () => {
    const f = answers();
    if (!f) return;
    const t = [`Hi ${S.name.split(' ')[0]}, I am ${f.name}.`, f.shoot && `Shoot: ${f.shoot}`, f.date && `Date: ${f.date}`, f.message, `Contact: ${f.contact}`].filter(Boolean).join('\n');
    open(`https://wa.me/${S.whatsapp}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
  };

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
    const kinds = form.elements.shoot, kept = kinds.value;
    kinds.replaceChildren(kinds.options[0], ...folders.map(f => el('option', { textContent: f.name })), el('option', { textContent: 'Something else' }));
    kinds.value = kept;
    ready = true;
    if (!previewing) apply(data.site || {});
    openHero();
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
      else if (JSON.stringify([old.site, old.folders]) !== JSON.stringify([data.site, data.folders])) use(data, true);
    } catch (err) {
      console.error(err);
      openHero();
      if (old) return; // the last copy is already on screen
      const again = el('button', { className: 'button', type: 'button', textContent: 'Try again', onclick: start });
      $('#gallery').replaceChildren(el('div', { className: 'note' }, el('p', { textContent: 'The galleries did not load. Check your connection, then try again.' }), again));
    }
  }

  // The admin page shows this site in a frame and sends unsaved changes to it.
  let previewing = false;
  if (window.parent !== window) addEventListener('message', e => {
    const from = new URL(e.origin === 'null' ? 'x:/' : e.origin).hostname;
    if (!e.data || !e.data.portfolioPreview || !(from.endsWith('.googleusercontent.com') || from === location.hostname)) return;
    previewing = true;
    const { api, ...site } = e.data.portfolioPreview;
    apply(site);
    lineAt = ''; if (ready) drawTabs(drawn || '');
  });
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
