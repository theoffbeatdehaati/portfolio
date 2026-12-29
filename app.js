(() => {
  const S = { cover: '', coverX: 50, intro: '', tile: 100, tilePhone: 0, big: true, order: [], title: 100, tab: 100, form: true, motion: true, watermark: true, watermarkAll: false, reels: null, ...window.SITE }, $ = (q, el = document) => el.querySelector(q);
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
  // The intro may use "# heading" and "**strong words**". Everything stays plain text, never HTML.
  function writeIntro(text) {
    const box = $('.intro'), curl = t => t.replace(/(\p{L})'(\p{L})/gu, '$1’$2');
    const strong = t => curl(t).split(/\*\*(.+?)\*\*/s).map((x, i) => i % 2 ? el('strong', { textContent: x }) : x);
    const parts = String(text || '').replace(/^(#.*)$/gm, '\n$1\n').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
    const heads = [], body = [];
    parts.forEach(t => {
      const h = /^#+\s*(.+)$/s.exec(t), said = /^\*\*([^*]+)\*\*$/s.exec(t);
      if (h) (body.length ? body : heads).push(el('h2', {}, ...curl(h[1].replace(/\*\*/g, '')).split(/([^.!?]+[.!?]+\s*)/).filter(Boolean).map(t => el('span', { textContent: t }))));
      else body.push(said ? el('p', { className: 'say', textContent: curl(said[1]) }) : el('p', {}, ...strong(t)));
    });
    box.hidden = !parts.length;
    box.replaceChildren(el('div', { className: 'intro-head' }, ...heads), el('div', { className: 'intro-body' }, ...body));
    document.querySelectorAll('a[href="#about"]').forEach(a => { a.hidden = !parts.length; });
  }
  function apply(site) {
    for (const k in site) if (k in S && k !== 'api') S[k] = site[k];
    $('h1').textContent = $('.foot-name').textContent = $('.mark').textContent = S.name;
    document.title = `${S.name}, photographer`;
    $('.role').textContent = S.role;
    $('.to-top').textContent = S.name;
    writeIntro(S.intro);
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
    const wa = String(S.whatsapp).replace(/\D/g, ''), ig = S.instagram.split(',').map(h => h.trim().replace('@', '')).filter(Boolean);
    $('#links').replaceChildren(...[
      wa && ['WhatsApp', `https://wa.me/${wa}`],
      S.email && ['Email', `mailto:${S.email}`]
    ].filter(Boolean).map(([t, href], i) => el('a', { className: 'button' + (i ? ' quiet' : ''), href, target: '_blank', rel: 'noopener', textContent: t })));
    $('#insta').hidden = !ig.length;
    $('#insta').replaceChildren(...ig.map(h => el('li', {}, el('a', { href: `https://www.instagram.com/${encodeURIComponent(h)}/`, target: '_blank', rel: 'noopener', 'aria-label': `Instagram: ${h}` }, el('span', { textContent: 'Instagram' }), `@${h}`))));
    document.querySelectorAll('[data-reels]').forEach(a => { a.hidden = !S.reels; });
    layoutAll();
    $('#ask').hidden = !(S.form && S.api);
    $('#ask-wa').hidden = !wa;
    document.querySelectorAll('a[href="#contact"]').forEach(a => { a.hidden = !(wa || ig.length || S.email || (S.form && S.api)); });
  }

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
  const findTab = s => s === 'reels' ? S.reels && { name: 'Reels', slug: 'reels', photos: [] } : folders.find(f => f.slug === s);

  const lights = 'IntersectionObserver' in window && new IntersectionObserver(seen => seen.forEach(({ isIntersecting, target: img }) => {
    if (!isIntersecting) return;
    lights.unobserve(img);
    const on = () => img.classList.add('lit');
    img.complete ? on() : img.addEventListener('load', on, { once: true });
  }), { threshold: .12 });

  // Photographs are never cropped: each row takes as many as reach its height, then fills the width.
  function rows(photos, base, eager, plan) {
    const box = el('div', { className: 'rows' });
    box.plan = plan;
    box.tiles = photos.map((p, i) => {
      const r = Math.min(Math.max(p.w / p.h, .4), 3);
      const img = el('img', { alt: '', decoding: 'async', draggable: false, loading: eager && i < 4 ? 'eager' : 'lazy', referrerPolicy: 'no-referrer' });
      img.photo = p;
      img.onerror = () => {
        if (img.dataset.retry || p.id.includes('/')) { a.remove(); box.tiles = box.tiles.filter(t => t !== a); box.at = ''; layout(box); return; }
        img.dataset.retry = 1; img.removeAttribute('srcset');
        img.src = `https://drive.google.com/thumbnail?id=${p.id}&sz=w1000`;
      };
      const a = el('a', { href: `#/${base}/${encodeURIComponent(p.id)}`, 'aria-label': `Open photograph ${i + 1}` }, img);
      a.r = r;
      a.style.setProperty('--r', r.toFixed(4));
      a.onclick = () => { openedHere = true; };
      if (lights) lights.observe(img); else img.classList.add('lit');
      return a;
    });
    return box;
  }
  function layout(box) {
    const W = box.clientWidth, phone = innerWidth < 800, size = (phone && S.tilePhone || S.tile) / 100, at = `${W} ${size} ${S.big} ${innerHeight > 700}`;
    if (!W || box.at === at) return;
    box.at = at;
    const gap = parseFloat(getComputedStyle(box).rowGap) || 0;
    const small = (phone ? 210 : Math.min(Math.max(W * .235, 230), 420)) * size;
    const large = phone ? (size < .7 ? small * 1.4 : W * 1.6) : Math.min(W * .5, Math.max(innerHeight * .82, 420)) * Math.max(size, .7);
    const lines = [], left = [...box.tiles];
    while (left.length) {
      const plan = box.plan, big = S.big && (plan ? plan[lines.length] : lines.length % (phone ? 3 : 4) === 0);
      if (plan && lines.length === plan.length) break;
      const want = big ? large : small, line = [];
      let sum = 0;
      while (left.length && (!line.length || (W - gap * (line.length - 1)) / sum > want * 1.12)) { const a = left.shift(); line.push(a); sum += a.r; }
      const high = (W - gap * (line.length - 1)) / sum, row = el('div', { className: 'row' });
      if (high > want * 1.35) { row.style.maxWidth = `${Math.round(want * sum + gap * (line.length - 1))}px`; } // a short last row keeps its size
      line.forEach(a => {
        const img = a.firstChild, p = img.photo;
        img.sizes = `${Math.ceil(a.r * Math.min(high, want * 1.35))}px`;
        if (!img.src) {
          if (!p.id.includes('/')) img.srcset = [400, 800, 1200, 1600].map(w => `${src(p, w)} ${w}w`).join(', ');
          img.src = src(p, 800);
        }
        row.append(a);
      });
      lines.push(row);
    }
    box.replaceChildren(...lines);
  }
  // The page must not shrink while rows are rebuilt, or the browser moves the visitor up.
  const hold = () => { const g = $('#gallery'); if (!g.style.minHeight) g.style.minHeight = `${g.offsetHeight}px`; };
  function layoutAll() { hold(); document.querySelectorAll('.rows').forEach(layout); $('#gallery').style.minHeight = ''; }
  if ('ResizeObserver' in window) new ResizeObserver(layoutAll).observe($('#gallery')); else addEventListener('resize', layoutAll);

  // Neighbouring frames are often nearly the same, so the home page takes some from all through the folder.
  function mixed(photos, n) {
    const best = photos.filter(p => p.star).slice(0, n), rest = photos.filter(p => !p.star), need = Math.min(n - best.length, rest.length);
    return best.concat(Array.from({ length: need }, (_, i) => rest[Math.floor(i * rest.length / need)]));
  }

  function section(title, extra, body) {
    return el('section', {}, el('div', { className: 'head' }, el('h2', {}, title), extra), body);
  }

  // The order chosen on the admin page; anything new follows, in the order it came.
  const tabs = () => {
    const place = t => { const i = S.order.indexOf(t.name); return i < 0 ? S.order.length : i; };
    return [...folders, ...(S.reels ? [findTab('reels')] : [])].sort((a, b) => place(a) - place(b));
  };

  let lineAt = '';
  apply({});
  document.fonts?.ready.then(() => { lineAt = ''; if (ready) drawTabs(drawn || ''); });
  function drawTabs(active) {
    const row = $('.tabs-row'), left = row.scrollLeft;
    row.replaceChildren(...[['', 'All'], ...tabs().map(t => [t.slug, t.name])].map(([s, name]) => {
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
    hold();
    if (!folders.length && !S.reels) { g.replaceChildren(el('p', { className: 'note', textContent: 'No galleries are shared yet. New work will appear here soon.' })); return layoutAll(); }
    if (!tab) {
      g.replaceChildren(...tabs().map((f, i) => {
        if (f.slug === 'reels') return section(el('a', { href: '#/reels', textContent: 'Reels' }), '', reels());
        const more = el('a', { className: 'link', href: `#/${f.slug}`, textContent: `See ${f.photos.length === 1 ? 'the photograph' : `all ${f.photos.length}`}` });
        return section(el('a', { href: `#/${f.slug}`, textContent: f.name }), more, rows(mixed(f.photos, 14), f.slug, !i, i % 2 ? [false, true] : [true, false]));
      }));
    } else if (tab === 'reels') {
      g.replaceChildren(section('Reels', el('button', { className: 'link', type: 'button', 'data-share': 'folder', textContent: 'Share these reels' }), reels()));
    } else {
      const f = findTab(tab);
      g.replaceChildren(section(f.name, el('button', { className: 'link', type: 'button', 'data-share': 'folder', textContent: 'Share this gallery' }), rows(f.photos, tab, true)));
    }
    layoutAll();
  }

  /* ---------- reels ---------- */
  let clips = null, code = ''; // clips: what the passcode opened
  try { code = sessionStorage.getItem('reels') || ''; } catch {}
  async function unlock(typed) {
    const got = await (await fetch(S.api, { method: 'POST', body: JSON.stringify({ reels: 1, code: typed }) })).json();
    if (got.items) { clips = got.items; code = typed; try { sessionStorage.setItem('reels', typed); } catch {} }
    else if (got.error === 'wrong') { code = ''; try { sessionStorage.removeItem('reels'); } catch {} }
    return got.items ? '' : got.error || 'failed';
  }
  function reels() {
    const box = el('div', { className: 'reels' }), open = S.reels.locked ? clips : S.reels.items;
    if (open) { box.append(...open.map(reel)); return box; }
    const input = el('input', { type: 'password', name: 'passcode', autocomplete: 'off', autocapitalize: 'off', maxLength: 40, required: true });
    const button = el('button', { className: 'button', type: 'submit', textContent: 'Open reels' }), note = el('p', { className: 'result', role: 'status' });
    const ask = el('form', { className: 'locked', noValidate: true }, el('p', { textContent: 'These reels are private. Enter the passcode you were given.' }), el('label', {}, 'Passcode ', input), button, note);
    const attempt = async typed => {
      button.disabled = true; note.textContent = 'Opening…';
      let bad;
      try { bad = await unlock(typed); } catch (err) { console.error(err); bad = 'failed'; }
      button.disabled = false;
      if (!bad) { box.replaceChildren(...clips.map(reel)); return; }
      note.textContent = { wrong: 'That passcode is not right. Check it and try again.', busy: 'Too many wrong tries. Try again in an hour.', closed: 'The reels are closed right now.' }[bad] || 'The reels did not open. Check your connection, then try again.';
    };
    ask.onsubmit = e => { e.preventDefault(); if (input.value.trim()) attempt(input.value.trim()); else { note.textContent = 'Type the passcode first.'; input.focus(); } };
    box.append(ask);
    if (code) attempt(code);
    return box;
  }
  const plays = {
    drive: c => `https://drive.google.com/file/d/${c.id}/preview`,
    youtube: c => `https://www.youtube-nocookie.com/embed/${c.id}?autoplay=1&rel=0&playsinline=1`,
    instagram: c => `https://www.instagram.com/reel/${c.id}/embed/`
  };
  const poster = c => c.from === 'drive' ? `https://lh3.googleusercontent.com/d/${c.id}=w800` : c.from === 'youtube' ? `https://i.ytimg.com/vi/${c.id}/hqdefault.jpg` : '';
  function reel(c, i) {
    const r = Math.min(Math.max(c.w / c.h || 9 / 16, .5), 1.8), name = c.title || `Reel ${i + 1}`;
    const b = el('button', { className: 'reel', type: 'button', 'aria-label': `Play ${name}` }, el('span', { className: 'play' }));
    if (poster(c)) { const img = el('img', { alt: '', loading: 'lazy', draggable: false, referrerPolicy: 'no-referrer', src: poster(c) }); img.onerror = () => img.remove(); b.prepend(img); }
    else b.append(el('span', { className: 'on', textContent: 'Watch from Instagram' }));
    if (c.title) b.append(el('span', { className: 'title', textContent: c.title }));
    b.style.setProperty('--r', r.toFixed(4));
    b.onclick = () => play(c, r, name);
    return b;
  }
  const player = $('#player');
  function play(c, r, name) {
    const insta = c.from === 'instagram', screen = $('.screen');
    screen.className = `screen${insta ? ' insta' : ''}`;
    screen.style.setProperty('--r', r.toFixed(4));
    screen.replaceChildren(el('iframe', { src: plays[c.from](c), title: name, allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' }));
    $('.where', player).textContent = c.title || '';
    player.showModal();
  }
  player.addEventListener('close', () => $('.screen').replaceChildren()); // stops the sound
  player.addEventListener('click', e => { if (e.target === player || e.target.classList.contains('screen') || e.target.dataset.do === 'close') player.close(); });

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
    const a = e.target.closest('a[href="#work"], a[href="#contact"], a[href="#about"], a[href="#top"]');
    if (a) { e.preventDefault(); const to = $(a.getAttribute('href')); to.scrollIntoView(); if (to.id !== 'top') to.focus({ preventScroll: true }); }
  });

  // Makes saving a photo harder. It cannot stop screenshots.
  ['contextmenu', 'dragstart'].forEach(t => document.addEventListener(t, e => { if (e.target.closest('.rows, .stage, .hero-photo, .reel')) e.preventDefault(); }));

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
    const used = new Set(['reels']);
    S.reels = data.site?.reels || null;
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
    const was = String(S.order);
    apply(site);
    lineAt = '';
    if (ready) { if (String(S.order) !== was) draw(drawn || ''); else drawTabs(drawn || ''); }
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
