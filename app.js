(() => {
  const S = { cover: '', coverX: 50, intro: '', tile: 100, tilePhone: 0, big: true, order: [], title: 100, tab: 100, form: true, motion: true, watermark: true, watermarkAll: false, reels: null, poses: null, clients: null, reviews: null, booking: false, offer: null, season: '', seasonUntil: '', greeting: '', ...window.SITE }, $ = (q, el = document) => el.querySelector(q);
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

  // The shortlist button stays off the cover, where it would hide the text.
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => $('#shortlist').classList.toggle('on-cover', e.intersectionRatio > .35), { threshold: .35 }).observe(hero);

  /* The light follows the mouse or finger, and goes back to the lamp afterwards. */
  const dark = $('.dark'), light = { x: 0, y: 0, toX: 0, toY: 0, run: 0 };
  function aim(e) {
    if (!moving() || hero.classList.contains('lamp-off')) return;
    const b = dark.getBoundingClientRect();
    if (!hero.classList.contains('aimed')) {
      const own = hero.classList.contains('own-cover');
      if (!light.run) { light.x = own ? 60 : 53; light.y = own ? 30 : 20; }
      hero.classList.add('aimed');
    }
    light.toX = (e.clientX - b.left) / b.width * 100; light.toY = (e.clientY - b.top) / b.height * 100;
    if (!light.run) light.run = requestAnimationFrame(glide);
  }
  function rest() {
    if (!hero.classList.contains('aimed')) return;
    hero.classList.remove('aimed');
    const own = hero.classList.contains('own-cover');
    light.toX = own ? 60 : 53; light.toY = own ? 30 : 20;
    if (!light.run) light.run = requestAnimationFrame(glide);
  }
  function glide() {
    light.x += (light.toX - light.x) * .09; light.y += (light.toY - light.y) * .09;
    const there = Math.abs(light.toX - light.x) + Math.abs(light.toY - light.y) < .1;
    dark.style.setProperty('--lx', `${light.x.toFixed(2)}%`); dark.style.setProperty('--ly', `${light.y.toFixed(2)}%`);
    light.run = there ? 0 : requestAnimationFrame(glide);
    if (there && !hero.classList.contains('aimed')) { dark.style.removeProperty('--lx'); dark.style.removeProperty('--ly'); }
  }
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim(e); });
  hero.addEventListener('pointerleave', rest);
  hero.addEventListener('touchmove', e => aim(e.touches[0]), { passive: true });
  ['touchend', 'touchcancel'].forEach(t => hero.addEventListener(t, rest));

  /* ---------- the season: a little gold in the lamp light, or snow ---------- */
  const sky = $('.sky'), skySwitch = $('#sky');
  let bits = [], skyRun = 0, skySeen = true, skyThen = 0, skyKind = '', skyOff = false;
  try { skyOff = localStorage.getItem('season') === 'off'; } catch {}
  function season() {
    const live = S.season && (!S.seasonUntil || new Date().toLocaleDateString('sv') <= S.seasonUntil), can = live && moving();
    const greet = $('.greet');
    greet.textContent = S.greeting; greet.hidden = !(live && S.greeting);
    skySwitch.hidden = !can;
    skySwitch.textContent = `Turn ${S.season === 'snow' ? 'snow' : 'sparkle'} ${skyOff ? 'on' : 'off'}`;
    sky.hidden = !can || skyOff;
    if (skyKind !== S.season) { skyKind = S.season; bits = []; }
    if (!sky.hidden && skySeen && !skyRun) skyRun = requestAnimationFrame(shine);
  }
  skySwitch.onclick = () => { skyOff = !skyOff; try { skyOff ? localStorage.setItem('season', 'off') : localStorage.removeItem('season'); } catch {} season(); };
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { skySeen = e.isIntersecting; season(); }).observe(hero);
  // One soft dot and one star, drawn once and stamped again and again: far cheaper than a glow for each.
  function stamp(rgb, star) {
    const c = el('canvas', { width: 48, height: 48 }), p = c.getContext('2d');
    const glow = (r, a) => { const g = p.createRadialGradient(24, 24, 0, 24, 24, r); g.addColorStop(0, `rgb(${rgb} / ${a})`); g.addColorStop(1, `rgb(${rgb} / 0)`); p.fillStyle = g; };
    glow(star ? 9 : 24, 1); p.fillRect(0, 0, 48, 48);
    if (star) { glow(24, .9); p.fillRect(23.2, 0, 1.6, 48); p.fillRect(0, 23.2, 48, 1.6); }
    return c;
  }
  let stamps = null;
  function shine(now) {
    skyRun = 0;
    if (sky.hidden || !skySeen) return;
    skyRun = requestAnimationFrame(shine);
    if (now - skyThen < 32 || $('#walk').open) return; // 30 pictures a second are plenty for something this slow
    const past = Math.min(100, now - skyThen) / 1000, snow = skyKind === 'snow', sharp = Math.min(2, devicePixelRatio || 1);
    skyThen = now;
    const w = Math.round(sky.clientWidth * sharp), h = Math.round(sky.clientHeight * sharp);
    if (sky.width !== w || sky.height !== h) { sky.width = w; sky.height = h; }
    stamps ||= { gold: [stamp('255 214 140'), stamp('255 220 150', true)], snow: [stamp('255 250 242')] };
    const p = sky.getContext('2d'), many = (snow ? 1.5 : 1) * (innerWidth < 720 ? 16 : 26), rnd = (a, b) => a + Math.random() * (b - a), own = hero.classList.contains('own-cover');
    const born = first => snow ? { x: Math.random(), y: first ? Math.random() : -.03, s: rnd(3, 8), v: rnd(.03, .07), t: 0, end: 60, w: rnd(0, 7) }
      : { x: (own ? .6 : .5) + rnd(-.24, .24) + rnd(-.18, .18), y: rnd(.1, .72), s: rnd(4, 9), v: rnd(.006, .02), t: first ? rnd(0, 6) : 0, end: rnd(6, 11), w: rnd(0, 7), star: Math.random() < .28 };
    while (bits.length < many) bits.push(born(true));
    p.clearRect(0, 0, w, h);
    bits.forEach((b, i) => {
      b.t += past; b.y += b.v * past; b.x += Math.sin(b.t * .7 + b.w) * .008 * past;
      if (hero.classList.contains('aimed')) { // they float away from the mouse or finger
        const dx = b.x - light.x / 100, dy = b.y - light.y / 100, d = Math.hypot(dx, dy) || 1;
        if (d < .16) { b.x += dx / d * (.16 - d) * past; b.y += dy / d * (.16 - d) * past; }
      }
      if (b.t > b.end || b.y > 1.03) return void (bits[i] = born(false));
      const fade = snow ? .6 : Math.sin(Math.PI * b.t / b.end) * (.45 + .55 * Math.sin(b.t * 1.6 + b.w) ** 2), size = b.s * (b.star ? 2.6 : 1) * sharp;
      p.globalAlpha = fade;
      p.drawImage(stamps[skyKind][b.star ? 1 : 0], b.x * w - size / 2, b.y * h - size / 2, size, size);
    });
  }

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
    const deal = $('.deal'); deal.hidden = !(S.booking && S.offer && (!S.offer.until || new Date().toLocaleDateString('sv') <= S.offer.until)); deal.textContent = S.offer ? S.offer.text : '';
    document.querySelectorAll('[data-book]').forEach(a => { a.hidden = !S.booking; });
    drawClients(); season();
    layoutAll(); showDoor();
    $('#ask').hidden = !(S.form && S.api);
    $('#ask-wa').hidden = !wa;
    document.querySelectorAll('a[href="#contact"]').forEach(a => { a.hidden = !(wa || ig.length || S.email || (S.form && S.api)); });
  }

  /* ---------- clients: brand names and logos passing by ---------- */
  let clientsNow = '';
  function drawClients() {
    const list = S.clients || [], now = JSON.stringify(list);
    if (now === clientsNow) return; // drawing again would start the row from the beginning
    clientsNow = now;
    $('.clients').hidden = !list.length;
    const name = c => el('span', { textContent: c.name });
    const one = c => {
      const li = el('li');
      if (!c.logo) li.append(name(c));
      else li.append(el('img', { src: c.logo, alt: c.name, decoding: 'async', draggable: false, onerror: () => li.replaceChildren(name(c)) }));
      return li;
    };
    if (!list.length) return $('#clients').replaceChildren();
    const wide = Array(Math.ceil(26 / list.length)).fill(list).flat(); // a short list still has to fill a wide screen
    const again = row => el('ul', { 'aria-hidden': 'true', className: 'again' }, ...row.map(one));
    const line = el('div', { className: 'passing' }, el('ul', {}, ...list.map(one)), again(wide.slice(list.length)), again(wide));
    line.style.setProperty('--n', wide.length);
    $('#clients').replaceChildren(line);
  }
  $('#still').onclick = e => {
    const on = $('.clients').classList.toggle('still');
    e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'Play' : 'Pause';
  };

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
  // A shortlist is a gallery whose address holds the photos: #/picks=<photo>.<photo>
  const MAX_LIKES = 40;
  let likes = [], ownPage = '';
  try { likes = (JSON.parse(localStorage.getItem('likes')) || []).filter(id => typeof id === 'string').slice(0, MAX_LIKES); } catch {}
  const photoOf = id => { for (const f of folders) { const p = f.photos.find(p => p.id === id); if (p) return p; } };
  const liked = () => likes.filter(photoOf); // leaves out photos that have left the site
  const picksTab = () => liked().length ? `picks=${liked().map(encodeURIComponent).join('.')}` : '';
  function picks(s) {
    const photos = [...new Set(s.slice(6).split('.'))].slice(0, MAX_LIKES).map(photoOf).filter(Boolean);
    return photos.length && { name: 'Shortlist', slug: s, photos };
  }
  function like(id) {
    const on = !likes.includes(id);
    if (on && liked().length >= MAX_LIKES) return toast(`A shortlist holds ${MAX_LIKES} photographs`);
    likes = on ? [...liked(), id] : likes.filter(x => x !== id);
    try { localStorage.setItem('likes', JSON.stringify(likes)); } catch {}
    if (on && likes.length === 1) toast('Added to your shortlist');
    showLikes();
    if (!viewer.open) route();
  }
  function showLikes() {
    const n = liked().length, to = $('#shortlist'), tab = picksTab();
    to.hidden = !n || (drawn || '').startsWith('picks=');
    if (n) { to.href = `#/${tab}`; to.replaceChildren(el('span', { className: 'heart', 'aria-hidden': 'true' }), `Your shortlist: ${n}`); }
    document.querySelectorAll('.rows a').forEach(a => a.classList.toggle('liked', likes.includes(a.firstChild.photo.id)));
    if (view) { const b = $('[data-do=like]'), on = likes.includes(view.photos[view.i].id); b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'Liked' : 'Like'; }
  }

  const findTab = s => s.startsWith('picks=') ? picks(s) : s === 'poses' ? S.poses && { name: 'Model Poses', slug: 'poses', photos: [] } : s === 'reviews' ? S.reviews && { name: 'Hear from our clients', slug: 'reviews', photos: [] } : s === 'reels' ? S.reels && { name: 'Reels', slug: 'reels', photos: [] } : folders.find(f => f.slug === s);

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
        if (p.small && !img.dataset.retry) { img.dataset.retry = 1; img.src = p.small; return; }
        if (img.dataset.retry || p.id.includes('/')) { a.remove(); box.tiles = box.tiles.filter(t => t !== a); box.at = ''; layout(box); return; }
        img.dataset.retry = 1; img.removeAttribute('srcset');
        img.src = `https://drive.google.com/thumbnail?id=${p.id}&sz=w1000`;
      };
      const a = p.pin ? el('a', { href: p.pin, target: '_blank', rel: 'noopener', 'aria-label': `Open pose ${i + 1} on Pinterest` }, img)
        : el('a', { href: `#/${base}/${encodeURIComponent(p.id)}`, 'aria-label': `Open photograph ${i + 1}` }, img, el('span', { className: 'heart', 'aria-hidden': 'true', title: 'Like' }));
      a.r = r;
      a.style.setProperty('--r', r.toFixed(4));
      if (!p.pin) a.onclick = e => {
        if (e.target.className === 'heart') { e.preventDefault(); like(p.id); } else openedHere = true;
      };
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
    box.laid?.();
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
    return [...folders, ...(S.reels ? [findTab('reels')] : []), ...(S.poses ? [findTab('poses')] : []), ...(S.reviews ? [findTab('reviews')] : [])].sort((a, b) => place(a) - place(b));
  };

  let lineAt = '';
  apply({});
  document.fonts?.ready.then(() => { lineAt = ''; if (ready) drawTabs(drawn || ''); });
  function drawTabs(active) {
    const row = $('.tabs-row'), left = row.scrollLeft;
    row.replaceChildren(...[['', 'All'], ...tabs().map(t => [t.slug, t.name]), ...(active.startsWith('picks=') ? [[active, 'Shortlist']] : [])].map(([s, name]) => {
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
    if (tab === 'reviews') { g.replaceChildren(kindWords()); return layoutAll(); }
    if (tab === 'poses') { g.replaceChildren(poses()); return layoutAll(); }
    if (!folders.length && !S.reels) { g.replaceChildren(el('p', { className: 'note', textContent: 'No galleries are shared yet. New work will appear here soon.' })); return layoutAll(); }
    if (!tab) {
      g.replaceChildren(...tabs().filter(f => f.slug !== 'poses' && f.slug !== 'reviews').map((f, i) => { // the home page holds only the photographer's own work
        if (f.slug === 'reels') return section(el('a', { href: '#/reels', textContent: 'Reels' }), '', reels());
        const more = el('a', { className: 'link', href: `#/${f.slug}`, textContent: `See ${f.photos.length === 1 ? 'the photograph' : `all ${f.photos.length}`}` });
        return section(el('a', { href: `#/${f.slug}`, textContent: f.name }), more, rows(mixed(f.photos, 14), f.slug, !i, i % 2 ? [false, true] : [true, false]));
      }));
    } else if (tab === 'reels') {
      g.replaceChildren(section('Reels', el('button', { className: 'link', type: 'button', 'data-share': 'folder', textContent: 'Share these reels' }), reels()));
    } else {
      const f = findTab(tab), own = tab === picksTab(), short = tab.startsWith('picks=');
      ownPage = own ? tab : '';
      const doing = el('div', { className: 'doing' });
      if (short && S.whatsapp) doing.append(el('button', { className: 'button', type: 'button', textContent: 'Send on WhatsApp', onclick: () => {
        const t = `Hi ${S.name.split(' ')[0]}, I like ${f.photos.length === 1 ? 'this photograph' : `these ${f.photos.length} photographs`} and want to talk about a shoot.\n${location.href.split('#')[0]}#/${tab}`;
        open(`https://wa.me/${String(S.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
      } }));
      if (f.photos.length > 1) doing.append(el('button', { className: 'link', type: 'button', textContent: 'Slideshow', onclick: () => { openedHere = playNext = true; location.hash = `#/${tab}/${encodeURIComponent(f.photos[0].id)}`; } }));
      doing.append(el('button', { className: 'link', type: 'button', 'data-share': 'folder', textContent: short ? 'Share this shortlist' : 'Share this gallery' }));
      if (own) doing.append(el('button', { className: 'link', type: 'button', textContent: 'Clear', onclick: () => { likes = []; try { localStorage.removeItem('likes'); } catch {} showLikes(); route(); } }));
      g.replaceChildren(section(f.name, doing, rows(f.photos, tab, true)));
    }
    layoutAll(); showLikes();
  }

  /* ---------- reviews: chosen Google reviews ---------- */
  function kindWords() {
    const r = S.reviews, box = el('div', { className: 'words' }), body = el('div', {});
    const one = v => el('figure', { className: v.text.length < 125 ? 'short' : '' }, el('blockquote', { textContent: v.text }),
      el('figcaption', {}, el('span', { textContent: v.name }), el('i', { role: 'img', ariaLabel: `${v.stars} out of 5 stars`, textContent: '★'.repeat(v.stars) })));
    box.append(...r.list.slice(0, 9).map(one));
    body.append(el('p', { className: 'rated', textContent: `${r.rating ? `Rated ${r.rating} out of 5 on Google${r.count ? ` from ${r.count} reviews` : ''}. ` : ''}These are some of the 4 and 5 star reviews, in the words of the people who wrote them.` }), box);
    if (r.list.length > 9) {
      const more = el('button', { className: 'button quiet', type: 'button', textContent: `Show all ${r.list.length}` });
      more.onclick = () => { const next = r.list.slice(9).map(one); box.append(...next); more.remove(); next[0].tabIndex = -1; next[0].focus({ preventScroll: true }); };
      body.append(more);
    }
    return section('Hear from our clients', r.link ? el('a', { className: 'link', href: r.link, target: '_blank', rel: 'noopener', textContent: 'Read all reviews on Google' }) : '', body);
  }

  /* ---------- model poses: boards read straight from Pinterest ---------- */
  const boards = new Map(), GROUPS = { male: 'Male', female: 'Female' };
  let group = '';
  const groups = () => Object.keys(GROUPS).filter(k => S.poses?.[k]?.length);
  const groupAt = () => { const id = location.hash.split('/')[2]; return groups().includes(id) ? id : groups()[0]; };
  const boardUrl = b => `https://www.pinterest.com/${b.board}/`;
  function readBoard(b) {
    if (!boards.has(b.board)) boards.set(b.board, (async () => {
      const got = await (await fetch(`https://widgets.pinterest.com/v3/pidgets/boards/${b.board}/pins/`, { credentials: 'omit', referrerPolicy: 'no-referrer' })).json();
      if (got.status !== 'success') throw new Error(got.message || 'Pinterest did not answer');
      const pins = got.data.pins.map(p => {
        const im = p.images?.['564x'];
        return im && { id: im.url.replace('/564x/', '/736x/'), small: im.url, w: im.width, h: im.height, pin: `https://www.pinterest.com/pin/${p.id}/` };
      }).filter(Boolean);
      return { name: got.data.board.name, total: Math.max(got.data.board.pin_count, pins.length), pins };
    })().catch(err => { boards.delete(b.board); throw err; }));
    return boards.get(b.board);
  }
  function board(b) {
    const title = el('h3', { textContent: b.title || 'Board' }), body = el('div', {}, el('p', { textContent: 'Loading from Pinterest…' }));
    const load = async () => {
      try {
        const d = await readBoard(b);
        if (!b.title) title.textContent = d.name;
        if (!d.pins.length) { body.replaceChildren(el('p', { textContent: 'This board is empty right now.' })); return; }
        const few = rows(d.pins, 'poses', false, [false, false]), more = el('div', { className: 'more' });
        const beyond = d.total > d.pins.length, shown = () => few.querySelectorAll('a').length;
        const rest = beyond ? [el('a', { className: 'link', href: boardUrl(b), target: '_blank', rel: 'noopener', textContent: `See all ${d.total} on Pinterest` })] : [];
        const open = el('button', { className: 'link', type: 'button', textContent: beyond ? `Show ${d.pins.length} of ${d.total}` : `Show all ${d.pins.length}`, onclick: () => {
          const all = rows(d.pins, 'poses', false, Array(d.pins.length).fill(false)), n = shown();
          few.laid = null; few.replaceWith(all); more.replaceChildren(...rest); layoutAll();
          all.querySelectorAll('a')[n]?.focus({ preventScroll: true });
        } });
        few.laid = () => more.replaceChildren(...(shown() < few.tiles.length ? [open] : rest)); // turning a phone changes how many fit
        body.replaceChildren(few, more); layoutAll();
      } catch (err) {
        console.error(err);
        body.replaceChildren(el('p', { textContent: 'This board did not load. ' }, el('button', { className: 'link', type: 'button', textContent: 'Try again', onclick: () => { body.replaceChildren(el('p', { textContent: 'Loading from Pinterest…' })); load(); } })));
      }
    };
    load();
    return el('section', { className: 'board' }, el('div', { className: 'board-head' }, title, el('a', { className: 'link', href: boardUrl(b), target: '_blank', rel: 'noopener', textContent: 'Open board' })), body);
  }
  function poses() {
    group = groupAt();
    const pick = el('nav', { className: 'groups', 'aria-label': 'Model poses' }, ...groups().map(k => {
      const a = el('a', { href: `#/poses/${k}`, textContent: GROUPS[k] });
      if (k === group) a.setAttribute('aria-current', 'page');
      return a;
    }));
    const about = el('p', { className: 'credit', textContent: 'Pose and styling ideas I save on Pinterest to plan shoots. These photographs belong to their creators, not to me. Tap one to see it on Pinterest.' });
    return el('div', { className: 'poses' }, section('Model Poses', el('button', { className: 'link', type: 'button', 'data-share': 'folder', textContent: 'Share these poses' }), el('div', {}, about, pick)), ...S.poses[group].map(board));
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
  let view = null, playing = 0, playNext = false, awake = null; // view: { tab, photos, i }
  const width = () => Math.min(1600, Math.ceil(Math.max(innerWidth, 800) * Math.min(devicePixelRatio || 1, 2) / 400) * 400);

  function show(tab, id) {
    const f = findTab(tab), i = f.photos.findIndex(p => p.id === id);
    if (i < 0) return false;
    view = { tab, photos: f.photos, i };
    const p = f.photos[i];
    zoom(false); showLikes();
    stage.classList.toggle('loading', !playing);
    big.referrerPolicy = 'no-referrer';
    big.width = p.w; big.height = p.h; big.style.width = 'auto'; big.style.height = 'auto';
    big.style.aspectRatio = `${p.w} / ${p.h}`;
    big.src = src(p, playing ? width() : 800); // the slideshow has already loaded the large one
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
      const tile = walk.open ? null : tileOf(p.id), open = () => { if (tile) tile.style.viewTransitionName = ''; big.style.viewTransitionName = 'photo'; viewer.showModal(); };
      if (tile && moving() && document.startViewTransition) {
        tile.style.viewTransitionName = 'photo';
        document.startViewTransition(open).finished.finally(() => { big.style.viewTransitionName = ''; });
      } else viewer.showModal();
    }
    if (playNext) { playNext = false; startShow(); }
    return true;
  }
  const tileOf = id => {
    const im = [...document.querySelectorAll('.rows a')].find(a => a.hash.endsWith('/' + encodeURIComponent(id)))?.firstChild;
    const b = im?.getBoundingClientRect();
    return b && b.bottom > 0 && b.top < innerHeight ? im : null;
  };
  function step(d, around) {
    const p = view && view.photos[around ? (view.i + d) % view.photos.length : view.i + d];
    if (p) { history.replaceState(null, '', `#/${view.tab}/${encodeURIComponent(p.id)}`); route(); }
  }

  /* ---------- a closer look: tap to zoom, move to look around ---------- */
  const SCALE = 2.4;
  let at = [50, 50], zoomed = false;
  function look(x, y) { at = [x, y].map(n => Math.min(100, Math.max(0, n))); big.style.transformOrigin = `${at[0]}% ${at[1]}%`; }
  function zoom(on, x = 50, y = 50) {
    if (on) look(x, y);
    zoomed = on;
    stage.classList.toggle('zoomed', on);
    big.style.transform = on ? `scale(${SCALE})` : '';
    $('[data-do=zoom]').setAttribute('aria-pressed', on);
  }
  const spot = e => { // where the pointer is on the photo, in percent of the stage around it
    const s = stage.getBoundingClientRect(), w = big.offsetWidth, h = big.offsetHeight;
    return [(e.clientX - s.left - (s.width - w) / 2) / w * 100, (e.clientY - s.top - (s.height - h) / 2) / h * 100];
  };
  big.addEventListener('click', e => { if (playing) return; zoomed ? zoom(false) : zoom(true, ...spot(e)); });
  stage.addEventListener('pointermove', e => { if (zoomed && e.pointerType === 'mouse') look(...spot(e)); });

  /* ---------- slideshow ---------- */
  const SHOW = 4500;
  function startShow() {
    if (playing || !view || view.photos.length < 2) return;
    zoom(false);
    viewer.classList.add('playing');
    playing = setTimeout(turn, SHOW);
    drift();
    viewer.requestFullscreen?.().catch(() => {});
    navigator.wakeLock?.request('screen').then(l => { if (playing) awake = l; else l.release(); }).catch(() => {});
    toast('Tap to stop');
  }
  function stop() {
    if (!playing) return;
    clearTimeout(playing); playing = 0;
    viewer.classList.remove('playing');
    big.getAnimations().forEach(a => a.cancel());
    stage.querySelectorAll('.leaving').forEach(n => n.remove());
    awake?.release().catch(() => {}); awake = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  const drift = () => { if (moving()) big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }], { duration: SHOW + 1200, fill: 'forwards' }); };
  async function turn() {
    const token = playing, next = view.photos[(view.i + 1) % view.photos.length], im = new Image();
    im.referrerPolicy = 'no-referrer'; im.src = src(next, width());
    await Promise.race([im.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 8000))]);
    if (!playing || playing !== token) return;
    const old = big.cloneNode();
    old.className = 'leaving'; old.alt = ''; old.style.transform = getComputedStyle(big).transform;
    big.getAnimations().forEach(a => a.cancel());
    big.after(old);
    step(1, true); drift();
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: moving() ? 1100 : 1, fill: 'forwards' }).finished.then(() => old.remove(), () => old.remove());
    playing = setTimeout(turn, SHOW);
  }
  viewer.addEventListener('close', () => { stop(); zoom(false); }); // also when the browser's Back button closes it
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) stop(); });

  function close() {
    if (!view) return;
    stop(); zoom(false);
    if (openedHere) { openedHere = false; history.back(); }
    else location.replace(`#/${view.tab}`);
  }
  viewer.addEventListener('cancel', e => { e.preventDefault(); if (playing) stop(); else if (zoomed) zoom(false); else close(); });
  viewer.addEventListener('click', e => {
    if (playing) return stop();
    const d = e.target.closest('[data-do]')?.dataset.do;
    if (d === 'close') close();
    else if (d === 'like') like(view.photos[view.i].id);
    else if (d === 'zoom') zoom(!zoomed);
    else if (d === 'play') { e.stopPropagation(); startShow(); }
    else if (d) step(d === 'next' ? 1 : -1);
  });
  addEventListener('keydown', e => {
    if (!view || !viewer.open) return;
    if (playing) { if (e.key !== 'Escape') { e.preventDefault(); stop(); } return; }
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  let touch = null;
  stage.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY, ...at] : null; }, { passive: true });
  stage.addEventListener('touchmove', e => {
    if (!zoomed || !touch || e.touches.length !== 1) return;
    look(touch[2] - (e.touches[0].clientX - touch[0]) / big.offsetWidth / (SCALE - 1) * 100, touch[3] - (e.touches[0].clientY - touch[1]) / big.offsetHeight / (SCALE - 1) * 100);
  }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!touch || zoomed || playing || (window.visualViewport && visualViewport.scale > 1.05)) return;
    const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
    touch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    else if (dy > 90) close();
  }, { passive: true });

  /* ---------- the exhibition: a dark hall to walk through, one room for each gallery ---------- */
  const walk = $('#walk'), hall = $('.hall');
  let things = [], rooms = [], spot0 = 0, goal = 0, stepBy = 800, alone = true, walking = 0, walkHere = false, sway = 0, swayTo = 0, last = 0, builtFor = '';
  function showDoor() { $('.enter').hidden = !(moving() && folders.length); }
  $('.enter').onclick = () => { walkHere = true; };
  function hang() {
    const list = tabs().filter(f => f.photos.length), key = JSON.stringify(list.map(f => [f.name, f.photos.length])) + S.whatsapp;
    if (key === builtFor) return;
    builtFor = key; things = []; rooms = []; spot0 = goal = 0;
    let side = -1, slot = 0; // slot: how many steps into the hall a thing stands
    for (const f of list) {
      slot += things.length ? .6 : 0;
      rooms.push({ name: f.name, at: slot });
      things.push({ kind: 'name', s: slot, node: el('p', { className: 'room', textContent: f.name }) });
      slot += 1.7;
      for (const p of mixed(f.photos, 6)) {
        const img = el('img', { alt: '', draggable: false, decoding: 'async', referrerPolicy: 'no-referrer' }), floor = el('img', { alt: '', draggable: false, decoding: 'async', referrerPolicy: 'no-referrer', className: 'floor' });
        const node = el('button', { className: 'hung', type: 'button', 'aria-label': `Open a photograph from ${f.name}` }, img, floor);
        const t = { kind: 'photo', s: slot++, node, img, floor, p, side: side *= -1, r: Math.min(Math.max(p.w / p.h, .5), 2) };
        img.onerror = () => { t.gone = true; node.hidden = true; };
        node.onclick = () => { if (dragged) return; openedHere = true; location.hash = `#/${f.slug}/${encodeURIComponent(p.id)}`; };
        things.push(t);
      }
    }
    const wa = String(S.whatsapp).replace(/\D/g, ''), end = el('div', { className: 'room last' }, el('p', { textContent: 'Your photographs could hang here.' }));
    end.append(el('div', { className: 'actions' }, wa ? el('a', { className: 'button', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener', textContent: 'Book on WhatsApp' }) : '', el('button', { className: 'button' + (wa ? ' quiet' : ''), type: 'button', textContent: 'See all photographs', onclick: () => { location.hash = '#/'; $('#work').scrollIntoView({ behavior: 'instant' }); } })));
    things.push({ kind: 'end', s: slot + .6, node: end });
    hall.replaceChildren(...things.map(t => t.node));
    things.forEach((t, i) => { t.node.style.zIndex = things.length - i; });
    measure();
  }
  function measure() {
    const W = innerWidth, H = innerHeight, phone = W < 800, far = Math.max(760, Math.min(W, 1500) * .85), was = stepBy;
    stepBy = far * (phone ? .8 : .7);
    spot0 *= stepBy / was; goal *= stepBy / was;
    hall.style.perspective = `${far}px`;
    for (const t of things) if (t.kind === 'photo') {
      const w = Math.min(H * (phone ? .5 : .62) * t.r, W * (phone ? .84 : .42)), h = w / t.r;
      Object.assign(t.node.style, { width: `${w}px`, height: `${h}px`, marginLeft: `${-w / 2}px`, marginTop: `${-h / 2}px` });
      t.x = t.side * (phone ? W * .27 : Math.max(W * .27, w * .62));
    }
  }
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const end = () => (things.at(-1).s - .1) * stepBy;
  function paint() {
    things.forEach(t => {
      const d = t.s * stepBy - spot0, near = t.kind === 'photo' ? -stepBy * .62 : t.kind === 'name' ? -stepBy * .1 : -1e9;
      const on = d > near && d < stepBy * 7 && !t.gone;
      if (on !== t.on) { t.on = on; t.node.style.display = on ? '' : 'none'; }
      if (!t.img?.src && t.img && d < stepBy * 9 && d > -stepBy) t.img.src = t.floor.src = src(t.p, 800);
      if (!on) return;
      const fade = clamp((d - near) / (stepBy * (t.kind === 'name' ? .7 : .35)), 0, 1) * clamp(1.15 - d / (stepBy * 6.2), 0, 1);
      t.node.style.opacity = t.kind === 'end' ? clamp(1.3 - d / (stepBy * 3), 0, 1) : fade.toFixed(3);
      const turn = t.kind === 'photo' ? -t.side * (12 + 44 * clamp(d / (stepBy * 2.6), 0, 1)) : 0;
      t.node.style.transform = `translate3d(${((t.x || 0) + sway * (d / stepBy) * 26).toFixed(1)}px, 0, ${(-d).toFixed(1)}px) rotateY(${turn.toFixed(2)}deg)`;
      t.node.style.pointerEvents = d < stepBy * 3.2 ? '' : 'none';
    });
    const here = roomAt();
    if (walk.dataset.room !== String(here)) { walk.dataset.room = here; $('.where', walk).textContent = rooms[here].name; opening('tabs', rooms[here].name); $('[data-walk="-1"]').disabled = !here; $('[data-walk="1"]').disabled = here === rooms.length - 1; }
  }
  const roomAt = () => { let n = 0; rooms.forEach((r, i) => { if (r.at * stepBy <= spot0 + stepBy * .6) n = i; }); return n; };
  function stride(now) {
    walking = 0;
    if (!walk.open) return;
    const dt = Math.min(now - last, 60); last = now;
    if (!viewer.open) {
      if (alone) goal += dt * stepBy / 2600;
      goal = clamp(goal, -stepBy * .9, end());
      spot0 += (goal - spot0) * (1 - Math.exp(-dt / 190));
      sway += (swayTo - sway) * .06;
      paint();
    }
    walking = requestAnimationFrame(stride);
  }
  function move(by) { if (alone) { alone = false; walk.classList.add('led'); } goal = clamp(goal + by, -stepBy * .9, end()); }
  function enterWalk() {
    if (walk.open) return;
    hang();
    spot0 = goal = -stepBy * .9; alone = true; sway = swayTo = 0; walk.classList.remove('led');
    walk.showModal(); hall.focus({ preventScroll: true });
    last = performance.now(); paint();
    if (!walking) walking = requestAnimationFrame(stride);
  }
  function leaveWalk() {
    if (walkHere) { walkHere = false; history.back(); } else location.replace('#/');
  }
  walk.addEventListener('close', () => { walkHere = false; });
  walk.addEventListener('cancel', e => { e.preventDefault(); leaveWalk(); });
  walk.addEventListener('click', e => {
    const d = e.target.dataset.walk;
    if (d === 'leave') leaveWalk();
    else if (d) { const r = rooms[clamp(roomAt() + +d, 0, rooms.length - 1)]; move(0); goal = (r.at - .5) * stepBy; }
  });
  walk.addEventListener('wheel', e => { e.preventDefault(); move((e.deltaY || e.deltaX) * (e.deltaMode ? 30 : 1) * 1.5); }, { passive: false });
  walk.addEventListener('keydown', e => {
    const by = { ArrowUp: 1, ArrowRight: 1, PageDown: 3, ArrowDown: -1, ArrowLeft: -1, PageUp: -3 }[e.key];
    if (by) { e.preventDefault(); move(by * stepBy); }
  });
  let drag = null, dragged = false;
  hall.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0 }; dragged = false; });
  hall.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') swayTo = -(e.clientX / innerWidth - .5) * 2;
    if (!drag) return;
    const by = (drag.y - e.clientY) + (drag.x - e.clientX);
    if (!dragged && Math.abs(by) < 8) return;
    dragged = true;
    drag.v = by / Math.max(1, e.timeStamp - drag.t);
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    move(by * 3.2);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => hall.addEventListener(t, () => { if (drag && dragged) move(drag.v * 420); drag = null; }));
  addEventListener('resize', () => { if (things.length) { measure(); if (walk.open) paint(); } });

  /* ---------- addresses: #/wedding and #/wedding/<photo> ---------- */
  function route(redraw) {
    if (!ready) return;
    if (location.hash && !location.hash.startsWith('#/')) return walk.close(); // plain in-page links
    let [tab = '', id = ''] = location.hash.slice(2).split(/\/(.*)/s).map(s => { try { return decodeURIComponent(s); } catch { return ''; } });
    if (tab.startsWith('picks=') && tab === ownPage && !id && tab !== picksTab()) { // a like was taken back on this page
      tab = picksTab(); history.replaceState(null, '', `#/${tab}`);
    }
    if (tab === 'walk' && moving() && folders.length) {
      if (drawn === null) { drawn = ''; draw(''); }
      if (viewer.open) { view = null; viewer.close(); }
      return enterWalk();
    }
    if (tab && !findTab(tab)) { tab = ''; id = ''; }
    if (walk.open && !id) walk.close();
    if (tab) opening('tabs', findTab(tab).name);
    const first = drawn === null;
    if (redraw === true || drawn !== tab || (tab === 'poses' && group !== groupAt())) {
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
  ['contextmenu', 'dragstart'].forEach(t => document.addEventListener(t, e => { if (e.target.closest('.rows, .stage, .hero-photo, .reel, .hall')) e.preventDefault(); }));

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
  function toast(t) { const n = $('#toast'); (viewer.open ? viewer : walk.open ? walk : document.body).append(n); n.textContent = t; n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('on'), 2600); }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-share]');
    if (!b) return;
    const home = location.href.split('#')[0], kind = b.dataset.share;
    const url = kind === 'site' ? home : home + location.hash;
    const title = drawn === 'poses' && kind === 'folder' ? 'Model poses' : kind === 'folder' ? `${findTab(drawn).name} by ${S.name}` : `Photographs by ${S.name}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title, url }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { prompt('Copy this link', url); }
  });

  /* ---------- data ---------- */
  function use(data, redraw) {
    const used = new Set(['reels', 'walk', 'poses', 'reviews']);
    S.reels = data.site?.reels || null;
    if (!previewing) { S.poses = data.site?.poses || null; S.reviews = data.site?.reviews || null; }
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
    openHero(); showDoor();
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
    const was = JSON.stringify([S.order, S.poses, S.reviews]);
    apply(site);
    lineAt = '';
    if (ready) { if (JSON.stringify([S.order, S.poses, S.reviews]) !== was) { if ((drawn === 'poses' && !S.poses) || (drawn === 'reviews' && !S.reviews)) location.hash = '#/'; else draw(drawn || ''); } else drawTabs(drawn || ''); }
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
