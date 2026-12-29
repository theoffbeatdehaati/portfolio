(() => {
  const $ = (q, e = document) => e.querySelector(q), all = q => [...document.querySelectorAll(q)];
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids); return n; };
  const api = window.SITE.api, form = $('#book'), F = form.elements, wait = $('#wait');
  const rupees = n => '₹' + n.toLocaleString('en-IN'), clock = h => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`, need = p => Math.ceil(p.minutes / 60);
  const long = m => m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} hour${m > 60 ? 's' : ''}`;
  const day = d => new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  let B, hour = null;

  const pack = () => B.packages[+(form.querySelector('[name=pack]:checked')?.value ?? -1)];
  const has = a => !!pack()?.points.some(p => p.toLowerCase() === a.name.toLowerCase());
  const addons = () => B.addons.flatMap((a, i) => { const box = $(`#x${i}`); return box.checked && !has(a) ? [{ name: a.name, price: a.price, n: +($(`#n${i}`)?.value || 1) }] : []; });
  const total = () => (pack()?.price || 0) + addons().reduce((t, a) => t + a.price * a.n, 0);

  function start(data) {
    if (data.closed) { wait.replaceChildren('Online booking is closed right now. ', el('a', { href: '../#contact', textContent: 'Send me a message instead.' })); return; }
    B = data;
    $('.packs').replaceChildren(...B.packages.map((p, i) => el('label', { className: 'pack' },
      el('input', { type: 'radio', name: 'pack', value: i, required: true }),
      el('b', {}, p.name, ...(p.best ? [el('em', { textContent: 'Most picked' })] : [])), el('span', { className: 'price', textContent: rupees(p.price) }),
      el('span', { textContent: `${p.who ? p.who + '. ' : ''}${long(p.minutes)}.` }), el('span', { className: 'in', textContent: p.points.map((x, n) => n && /^.[a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x).join(', ') }))));
    $('#extras').hidden = !B.addons.length;
    $('.extras').replaceChildren(...B.addons.map((a, i) => el('div', { className: 'extra' },
      el('label', {}, el('input', { type: 'checkbox', id: `x${i}` }), el('span', { textContent: a.name })),
      ...(a.max > 1 ? [el('select', { id: `n${i}`, ariaLabel: `How many: ${a.name}`, hidden: true }, ...Array.from({ length: a.max }, (_, n) => el('option', { textContent: n + 1 })))] : []),
      el('span', { className: 'price' }))));
    F.age.append(...B.ages.map(t => el('option', { textContent: t }))); F.purpose.append(...B.purposes.map(t => el('option', { textContent: t })));
    F.date.min = B.from; F.date.max = B.to;
    const list = (box, lines) => { box.hidden = !lines.length; $('ul', box).replaceChildren(...lines.map(t => el('li', { textContent: t }))); };
    list($('#before'), B.before); list($('#terms'), B.terms); list($('.ready'), B.before);
    wait.hidden = true; form.hidden = false;
    show();
  }

  /** The start times still free for this package on this day. */
  function free(date, p) {
    if (!date || date < B.from || date > B.to || B.off.includes(new Date(date + 'T00:00Z').getUTCDay()) || B.shut.includes(date)) return [];
    const busy = B.taken[date] || [], out = [];
    for (let h = B.start; h + need(p) <= B.end; h++) if (!busy.some(b => b >= h && b < h + need(p))) out.push(h);
    return out;
  }

  function show() {
    const p = pack(), date = F.date.value, said = $('#when-said');
    B.addons.forEach((a, i) => {
      const box = $(`#x${i}`), row = box.closest('.extra'), n = $(`#n${i}`), inside = has(a);
      row.classList.toggle('has', inside); box.disabled = inside; if (n) n.hidden = inside || !box.checked;
      $('.price', row).textContent = inside ? 'Included' : rupees(a.price * (box.checked && n ? +n.value : 1));
    });
    const hours = date && p ? free(date, p) : [];
    if (!hours.includes(hour)) hour = null;
    $('.hours').replaceChildren(...hours.map(h => el('label', {}, el('input', { type: 'radio', name: 'hour', value: h, checked: h === hour }), clock(h))));
    said.textContent = !p ? 'Choose a package first, then a day.' : !date ? 'Choose a day to see the free times.'
      : date < B.from || date > B.to ? `Choose a day from ${day(B.from)} to ${day(B.to)}.`
      : !hours.length ? 'No free time on this day for this package. Please try another day.'
      : hour !== null ? `${day(date)}, ${clock(hour)}. The ${p.name} shoot takes about ${long(p.minutes)}.` : `Start times for a shoot of about ${long(p.minutes)}.`;
    const young = F.age.selectedIndex > 0 && F.age.selectedIndex <= B.minors, model = ['Modelling or acting', 'Child portfolio'].includes(F.purpose.value);
    all('.young').forEach(x => { x.hidden = !young; $('input', x).required = young; }); all('.model').forEach(x => { x.hidden = !model; });
    $('.sum dl').replaceChildren(...lines(true));
    $('.total output').textContent = p ? rupees(total()) : '';
    $('.total').hidden = !p;
    $('.advance').textContent = p ? `After I confirm: ${rupees(Math.ceil(total() / 2))} in advance, the rest on the shoot day.` : 'Choose a package to see the price.';
  }
  function lines(prices) {
    const p = pack(), row = (a, b) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b })), out = [];
    if (p) out.push(row(p.name, prices ? rupees(p.price) : long(p.minutes)));
    addons().forEach(a => out.push(row(a.n > 1 ? `${a.name}, ${a.n}` : a.name, prices ? rupees(a.price * a.n) : 'Extra')));
    if (F.date.value && hour !== null) out.push(row('Day', day(F.date.value)), row('Time', clock(hour)));
    return out;
  }

  form.addEventListener('input', e => {
    if (e.target.name === 'hour') hour = +e.target.value;
    e.target.removeAttribute('aria-invalid'); $('.result').textContent = '';
    if (!['hour'].includes(e.target.name)) return show();
    // Drawing the times again would take the focus away from the arrow keys.
    const kept = $('.hours'); const nodes = [...kept.childNodes]; show(); kept.replaceChildren(...nodes); e.target.focus({ preventScroll: true });
  });

  function problem() {
    const digits = F.phone.value.replace(/\D/g, '');
    const list = [
      [!pack(), $('[name=pack]'), 'Choose a package.'], [!F.date.value || !free(F.date.value, pack() || { minutes: 1 }).length, F.date, 'Choose a day with free times.'],
      [hour === null, $('[name=hour]') || F.date, 'Choose a start time.'],
      [!F.name.value.trim(), F.name, 'Add your name.'], [digits.length < 10, F.phone, 'Add your WhatsApp number, with all 10 digits.'],
      [!F.email.value.trim() || !F.email.validity.valid || !/\.[^\s@]+$/.test(F.email.value.trim()), F.email, 'Check your email address.'], [!F.age.value, F.age, 'Choose your age.'],
      [F.parent.required && !F.parent.value.trim(), F.parent, "Add the parent's or guardian's name."], [!F.purpose.value, F.purpose, 'Choose what the shoot is for.'],
      [!F.agree.checked, F.agree, 'Read the terms and tick the box to agree.'], [F.parentAgrees.required && !F.parentAgrees.checked, F.parentAgrees, 'A parent or guardian needs to agree to this shoot.']
    ];
    return list.find(x => x[0]);
  }
  const say = t => { $('.result').textContent = t; };

  form.onsubmit = async e => {
    e.preventDefault();
    const bad = problem();
    if (bad) { bad[1].setAttribute('aria-invalid', 'true'); say(bad[2]); bad[1].focus(); bad[1].closest('label, fieldset').scrollIntoView({ block: 'center' }); return; }
    const b = $('[type=submit]', form), p = pack(), text = ['date', 'name', 'phone', 'email', 'age', 'gender', 'purpose', 'insta', 'referral', 'note', 'website'];
    const m = { pack: p.name, price: p.price, addons: addons(), hour, guest: F.guest.checked, agree: F.agree.checked, show: F.show.checked, parentAgrees: F.parentAgrees.checked && F.parentAgrees.required, parent: F.parent.required ? F.parent.value : '' };
    text.forEach(k => { m[k] = F[k].value; });
    if (!$('.model').hidden) { m.career = F.career.value; m.college = F.college.value; }
    b.disabled = true; b.textContent = 'Sending…'; say('');
    let got;
    try { got = await (await fetch(api, { method: 'POST', body: JSON.stringify({ booking: m }) })).json(); } catch (err) { console.error(err); got = { error: 'failed' }; }
    b.disabled = false; b.textContent = 'Ask for this slot';
    if (got.ok) return done(got.ref);
    if (['taken', 'shut', 'hours', 'changed'].includes(got.error)) await again(got.error);
    say({ taken: 'Someone else just got this time. Choose another one; your other answers are still here.', shut: 'This day is closed now. Choose another day.', hours: 'This time does not fit. Choose another one.', date: 'Choose another day.',
      changed: 'The packages or prices have just changed. Please check your choice and send again.', missing: 'Something is missing. Check your answers and send again.', closed: 'Online booking is closed right now.', busy: 'Too many requests right now. Please try again in an hour.' }[got.error]
      || `The request was not sent. Your answers are still here, so please try again${B.whatsapp ? ', or message me on WhatsApp' : ''}.`);
  };
  /** Gets the free times and prices again and keeps what was chosen, by name. */
  async function again(why) {
    try {
      const next = await load(); if (next.closed) return;
      if (why !== 'changed') { B.taken = next.taken; B.off = next.off; B.shut = next.shut; B.start = next.start; B.end = next.end; hour = null; return show(); }
      const p = pack().name, x = addons(), age = F.age.value, purpose = F.purpose.value;
      F.age.length = F.purpose.length = 1; start(next); F.age.value = age; F.purpose.value = purpose;
      const i = B.packages.findIndex(q => q.name === p); if (i >= 0) all('[name=pack]')[i].checked = true;
      B.addons.forEach((a, n) => { const old = x.find(y => y.name === a.name); if (old) { $(`#x${n}`).checked = true; if ($(`#n${n}`)) $(`#n${n}`).value = Math.min(old.n, a.max); } });
      show();
    } catch (err) { console.error(err); }
  }
  function done(ref) {
    const box = $('#sent'), name = F.name.value.trim();
    $('.ref').textContent = `Your booking number is ${ref}`;
    $('dl', box).replaceChildren(...lines(false), el('div', {}, el('dt', { textContent: 'Total' }), el('dd', { textContent: rupees(total()) })));
    const wa = $('a.button', box); wa.hidden = !B.whatsapp;
    wa.href = `https://wa.me/${B.whatsapp}?text=${encodeURIComponent(`Hi, I am ${name}. I asked for a ${pack().name} shoot on ${day(F.date.value)} at ${clock(hour)}. My booking number is ${ref}.`)}`;
    form.hidden = true; $('main > header').hidden = true; box.hidden = false; box.focus({ preventScroll: true }); scrollTo(0, 0);
  }

  async function load() {
    const res = await fetch(`${api}?page=booking`, { signal: AbortSignal.timeout?.(20000) }), data = await res.json();
    if (!data.closed && !Array.isArray(data.packages)) throw new Error('bad data');
    return data;
  }
  async function open() {
    wait.textContent = 'Opening the booking page…';
    try { start(await load()); } catch (err) {
      console.error(err);
      wait.replaceChildren(el('span', { textContent: 'The booking page did not load. Check your connection, then try again.' }), el('br'), el('button', { className: 'button', type: 'button', textContent: 'Try again', onclick: open }));
    }
  }
  open();
})();
