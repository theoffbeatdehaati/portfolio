(() => {
  const $ = (q, e = document) => e.querySelector(q), all = q => [...document.querySelectorAll(q)];
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]); n.append(...kids); return n; };
  const api = window.SITE.api, form = $('#book'), F = form.elements, wait = $('#wait');
  const rupees = n => '₹' + n.toLocaleString('en-IN'), clock = h => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`, need = p => Math.ceil(p.minutes / 60);
  const long = m => m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} hour${m > 60 ? 's' : ''}`;
  const short = d => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
  const day = d => new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  let B, hour = null, extra = null; // extra: an offer opened with a code

  const pack = () => B.packages[+(form.querySelector('[name=pack]:checked')?.value ?? -1)];
  const has = a => !!pack()?.points.some(p => p.toLowerCase() === a.name.toLowerCase());
  const addons = () => B.addons.flatMap((a, i) => { const box = $(`#x${i}`); return box.checked && !has(a) ? [{ name: a.name, price: a.price, n: +($(`#n${i}`)?.value || 1) }] : []; });
  const discount = (o, p) => !o.all && !o.packs.includes(p.name) ? 0 : o.kind === 'price' ? Math.max(0, p.price - o.value) : o.kind === 'percent' ? Math.round(p.price * o.value / 100) : Math.min(o.value, p.price);
  /** The best offer for a package: one offer for each booking. */
  const best = p => (p ? [...B.offers, ...(extra ? [extra.offer] : [])] : []).map(o => ({ o, off: discount(o, p) })).filter(x => x.off).sort((a, b) => b.off - a.off)[0];
  const total = () => (pack()?.price || 0) - (best(pack())?.off || 0) + addons().reduce((t, a) => t + a.price * a.n, 0);

  /** book/#pick=model-shoot opens one package, also one that is not in the list. */
  const slug = p => p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), picked = () => /^#pick=([\w-]+)$/.exec(location.hash)?.[1];
  const hits = (date, h, p) => (B.taken[date] || []).some(b => b >= h && b < h + need(p));
  const open1 = p => p.slots.map(t => [t.slice(0, 10), +t.slice(11)]).filter(([d, h]) => d >= B.from && d <= B.to && !B.shut.includes(d) && !hits(d, h, p));

  function start(data) {
    const mine = picked() && !data.closed && data.packages.find(p => slug(p) === picked());
    if (!data.closed) { data.packages = mine ? [mine] : data.packages.filter(p => !p.link); data.closed = !data.packages.length; }
    if (data.closed) { wait.replaceChildren('Online booking is closed right now. ', el('a', { href: '../#contact', textContent: 'Send me a message instead.' })); return; }
    B = data;
    $('#ended').hidden = !picked() || !!mine; $('#others').hidden = !mine;
    if (mine) { document.title = `${mine.name}, Rohit Agrawal Photography`; $('main > header h1').textContent = mine.name; $('#packs legend').textContent = 'What you get'; $('#how').textContent = 'Pick your time and fill in your details. I check it and confirm on WhatsApp. You pay nothing until then.'; $('#packs').after($('#when')); }
    $('.packs').replaceChildren(...B.packages.map((p, i) => el('label', { className: 'pack' },
      el('input', { type: 'radio', name: 'pack', value: i, required: true, checked: !!mine }),
      el('b', {}, p.name, ...(p.best ? [el('em', { textContent: 'Most picked' })] : [])), el('span', { className: 'price' }),
      el('span', { textContent: `${p.who ? p.who + '. ' : ''}${long(p.minutes)}.` }), el('span', { className: 'in', textContent: p.points.map((x, n) => n && /^.[a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x).join(', ') }))));
    $('#extras').hidden = !B.addons.length;
    $('.extras').replaceChildren(...B.addons.map((a, i) => el('div', { className: 'extra' },
      el('label', {}, el('input', { type: 'checkbox', id: `x${i}` }), el('span', { textContent: a.name })),
      ...(a.max > 1 ? [el('select', { id: `n${i}`, ariaLabel: `How many: ${a.name}`, hidden: true }, ...Array.from({ length: a.max }, (_, n) => el('option', { textContent: n + 1 })))] : []),
      el('span', { className: 'price' }))));
    const deals = B.offers.filter(o => o.kind !== 'price'); // an offer price shows on its package
    $('#deals').hidden = !deals.length;
    $('#deals').replaceChildren(...deals.map(o => el('li', {}, el('b', { textContent: `${o.name}: ${o.kind === 'percent' ? o.value + '%' : rupees(o.value)} off` }), ` ${o.all ? 'every package' : o.packs.join(' and ')}${o.until ? `, if you book by ${short(o.until)}` : ''}.`)));
    $('.code').hidden = !B.codes;
    if (B.payNow) $('#how').textContent = `${mine ? 'Pick your time and fill in your details' : 'Choose a package and ask for a time'}. You get a QR code for the advance, and I confirm on WhatsApp.`;
    F.age.append(...B.ages.map(t => el('option', { textContent: t }))); F.purpose.append(...B.purposes.map(t => el('option', { textContent: t })));
    F.date.min = B.from; F.date.max = B.to;
    const list = (box, lines) => { box.hidden = !lines.length; $('ul', box).replaceChildren(...lines.map(t => el('li', { textContent: t }))); };
    list($('#before'), B.before); list($('#terms'), B.terms); list($('.ready'), B.before);
    wait.hidden = true; form.hidden = false;
    show();
  }

  /** The start times still free for this package on this day. */
  function free(date, p) {
    if (p.slots) return open1(p).filter(x => x[0] === date).map(x => x[1]);
    if (!date || date < B.from || date > B.to || B.shut.includes(date)) return [];
    // The same rules as mayStart() in Code.gs: the owner can add or remove single hours.
    const off = B.off.includes(new Date(date + 'T00:00Z').getUTCDay()), has = (list, h) => !!list?.includes(`${date} ${h}`);
    const working = h => has(B.plus, h) || (!off && h >= B.start && h < B.end), all = h => Array.from({ length: need(p) }, (_, i) => h + i).every(working);
    return Array.from({ length: 24 }, (_, h) => h).filter(h => !hits(date, h, p) && (has(p.plus, h) || (!has(p.minus, h) && all(h))));
  }

  let drawn = '';
  function drawSlots(p) {
    const list = open1(p), key = p.name + list.join();
    if (!list.some(([d, h]) => d === F.date.value && h === hour)) { F.date.value = ''; hour = null; }
    if (key === drawn) return list.length; // drawing again would take the focus away
    drawn = key;
    $('.slots').replaceChildren(...[...new Set(list.map(x => x[0]))].map(d => el('div', {}, el('h3', { textContent: day(d) }), el('div', { className: 'hours' },
      ...list.filter(x => x[0] === d).map(([, h]) => el('label', {}, el('input', { type: 'radio', name: 'slot', value: `${d} ${h}`, ariaLabel: `${day(d)}, ${clock(h)}`, checked: d === F.date.value && h === hour }), clock(h)))))));
    return list.length;
  }

  function show() {
    const p = pack(), said = $('#when-said'), left = p?.slots ? drawSlots(p) : 0, date = F.date.value;
    $('.day').hidden = !!p?.slots; $('.slots').hidden = !p?.slots; if (!p?.slots) drawn = '';
    all('.pack').forEach((row, i) => {
      const k = B.packages[i], d = best(k), price = $('.price', row);
      price.replaceChildren(...(d ? [el('s', { textContent: rupees(k.price), ariaLabel: `Usual price ${rupees(k.price)}` }), rupees(k.price - d.off), el('small', { textContent: `${Math.max(1, Math.round(d.off / k.price * 100))}% off${d.o.until ? ` until ${short(d.o.until)}` : ''}` })] : [rupees(k.price)]));
    });
    B.addons.forEach((a, i) => {
      const box = $(`#x${i}`), row = box.closest('.extra'), n = $(`#n${i}`), inside = has(a);
      row.classList.toggle('has', inside); box.disabled = inside; if (n) n.hidden = inside || !box.checked;
      $('.price', row).textContent = inside ? 'Included' : rupees(a.price * (box.checked && n ? +n.value : 1));
    });
    const hours = date && p ? free(date, p) : [];
    if (!hours.includes(hour)) hour = null;
    $('.hours').replaceChildren(...(p?.slots ? [] : hours).map(h => el('label', {}, el('input', { type: 'radio', name: 'hour', value: h, checked: h === hour }), clock(h))));
    said.textContent = !p ? 'Choose a package first, then a day.' : p.slots && hour === null ? (left ? `Choose one of these times. The shoot takes about ${long(p.minutes)}.` : 'No times are open right now. Message me and I will tell you when a new one opens.') : !date ? 'Choose a day to see the free times.'
      : date < B.from || date > B.to ? `Choose a day from ${day(B.from)} to ${day(B.to)}.`
      : B.full?.includes(date) ? 'This day is fully booked. Please choose another day.' : B.shut.includes(date) ? 'The studio is closed on this day. Please choose another day.'
      : !hours.length ? 'No free time on this day for this package. Please try another day.'
      : hour !== null ? `${day(date)}, ${clock(hour)}. The shoot takes about ${long(p.minutes)}.` : `Start times for a shoot of about ${long(p.minutes)}.`;
    const young = F.age.selectedIndex > 0 && F.age.selectedIndex <= B.minors, model = ['Modelling or acting', 'Child portfolio'].includes(F.purpose.value);
    all('.young').forEach(x => { x.hidden = !young; $('input', x).required = young; }); all('.model').forEach(x => { x.hidden = !model; });
    $('.sum dl').replaceChildren(...lines(true));
    $('.total output').textContent = p ? rupees(total()) : '';
    $('.total').hidden = !p;
    $('.advance').textContent = p ? `${B.payNow ? 'Advance by UPI' : 'After I confirm, by UPI'}: ${rupees(Math.ceil(total() / 2))}. The rest is paid on the shoot day.` : 'Choose a package to see the price.';
  }
  function lines(prices) {
    const p = pack(), row = (a, b) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b })), out = [];
    if (p) out.push(row(p.name, prices ? rupees(p.price) : long(p.minutes)));
    const d = prices && best(p); if (d) out.push(row(d.o.name, '−' + rupees(d.off)));
    addons().forEach(a => out.push(row(a.n > 1 ? `${a.name}, ${a.n}` : a.name, prices ? rupees(a.price * a.n) : 'Extra')));
    if (F.date.value && hour !== null) out.push(row('Day', day(F.date.value)), row('Time', clock(hour)));
    return out;
  }

  const code = $('#code'), codeSaid = t => { $('#code-said').textContent = t; };
  $('#use-code').onclick = async () => {
    const typed = code.value.trim();
    if (!typed) { extra = null; codeSaid('Type the code first.'); show(); return code.focus(); }
    codeSaid('Checking…');
    try {
      const got = await post({ offer: typed });
      extra = got.offer ? { code: typed, offer: got.offer } : null; show();
      const p = pack(), mine = extra && (p ? discount(extra.offer, p) : 1);
      codeSaid(!extra ? 'This code is not valid now.' : !mine ? `This code is for ${extra.offer.packs.join(' and ')}.` : p && best(p).o !== extra.offer ? 'You already have a better offer.' : 'Code added.');
    } catch (err) { console.error(err); codeSaid('The code could not be checked. Try again.'); }
  };
  code.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#use-code').click(); } };
  code.oninput = e => { e.stopPropagation(); if (extra) { extra = null; show(); } codeSaid(''); };
  const post = async m => (await fetch(api, { method: 'POST', body: JSON.stringify(m) })).json();

  form.addEventListener('input', e => {
    if (e.target.name === 'hour') hour = +e.target.value;
    if (e.target.name === 'slot') { F.date.value = e.target.value.slice(0, 10); hour = +e.target.value.slice(11); }
    e.target.removeAttribute('aria-invalid'); $('.result').textContent = '';
    if (!['hour'].includes(e.target.name)) return show();
    // Drawing the times again would take the focus away from the arrow keys.
    const kept = $('.hours'); const nodes = [...kept.childNodes]; show(); kept.replaceChildren(...nodes); e.target.focus({ preventScroll: true });
  });

  function problem() {
    const digits = F.phone.value.replace(/\D/g, ''), fixed = pack()?.slots && ($('[name=slot]') || $('#when'));
    const list = [
      [!pack(), $('[name=pack]'), 'Choose a package.'], [!F.date.value || !free(F.date.value, pack() || { minutes: 1 }).length, fixed || F.date, fixed ? 'Choose one of the times.' : 'Choose a day with free times.'],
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
    const m = { pack: p.name, price: p.price, addons: addons(), hour, off: best(p)?.off || 0, code: extra ? extra.code : '', guest: F.guest.checked, agree: F.agree.checked, show: F.show.checked, parentAgrees: F.parentAgrees.checked && F.parentAgrees.required, parent: F.parent.required ? F.parent.value : '' };
    text.forEach(k => { m[k] = F[k].value; });
    if (!$('.model').hidden) { m.career = F.career.value; m.college = F.college.value; }
    b.disabled = true; b.textContent = 'Sending…'; say('');
    let got;
    try { got = await post({ booking: m }); } catch (err) { console.error(err); got = { error: 'failed' }; }
    b.disabled = false; b.textContent = 'Ask for this slot';
    if (got.ok) return done(got.ref, got.pay);
    if (got.error === 'code') { extra = null; codeSaid(''); code.value = ''; show(); }
    if (['taken', 'shut', 'hours', 'changed'].includes(got.error)) await again(got.error);
    say({ taken: 'Someone else just got this time. Choose another one; your other answers are still here.', code: 'Your offer code has ended. Check the new total and send again.', shut: 'This day is closed now. Choose another day.', hours: 'This time is not open any more. Choose another one.', date: 'Choose another day.',
      changed: 'The packages or prices have just changed. Please check your choice and send again.', missing: 'Something is missing. Check your answers and send again.', closed: 'Online booking is closed right now.', busy: 'Too many requests right now. Please try again in an hour.' }[got.error]
      || `The request was not sent. Your answers are still here, so please try again${B.whatsapp ? ', or message me on WhatsApp' : ''}.`);
  };
  /** Gets the free times and prices again and keeps what was chosen, by name. */
  async function again(why) {
    try {
      const next = await load(); if (next.closed) return;
      if (!['changed', 'hours'].includes(why)) { B.full = next.full; B.taken = next.taken; B.off = next.off; B.shut = next.shut; B.start = next.start; B.end = next.end; hour = null; return show(); }
      const p = pack().name, x = addons(), age = F.age.value, purpose = F.purpose.value;
      F.age.length = F.purpose.length = 1; start(next); F.age.value = age; F.purpose.value = purpose;
      const i = B.packages.findIndex(q => q.name === p); if (i >= 0) all('[name=pack]')[i].checked = true;
      B.addons.forEach((a, n) => { const old = x.find(y => y.name === a.name); if (old) { $(`#x${n}`).checked = true; if ($(`#n${n}`)) $(`#n${n}`).value = Math.min(old.n, a.max); } });
      show();
    } catch (err) { console.error(err); }
  }
  /* The payment page of one booking. Its private link is book/#pay=… */
  const upiLink = d => `upi://pay?pa=${encodeURIComponent(d.upi)}&pn=${encodeURIComponent(d.payee)}&am=${d.advance.toFixed(2)}&cu=INR&tn=${d.ref}`;
  function payBox(d) {
    const copy = el('button', { type: 'button', className: 'link', textContent: 'Copy UPI ID' }), code = el('div', { className: 'qr' });
    code.innerHTML = QR.svg(upiLink(d));
    copy.onclick = async () => { try { await navigator.clipboard.writeText(d.upi); copy.textContent = 'Copied'; } catch { copy.textContent = 'Press and hold the ID to copy it'; } setTimeout(() => { copy.textContent = 'Copy UPI ID'; }, 3000); };
    return el('div', { className: 'paying' }, code, el('div', {},
      el('p', { className: 'amount', textContent: rupees(d.advance) }), el('p', { textContent: `Advance for booking ${d.ref}. Scan with any UPI app; the amount is already filled in.` }),
      ...(matchMedia('(pointer: coarse)').matches ? [el('a', { className: 'button', href: upiLink(d), textContent: 'Pay with a UPI app' })] : []),
      el('p', { className: 'upi' }, el('span', { textContent: d.upi }), ' ', copy),
      ...(d.whatsapp ? [el('p', {}, el('a', { className: 'link', target: '_blank', rel: 'noopener', textContent: 'I have paid, send the screenshot on WhatsApp', href: `https://wa.me/${d.whatsapp}?text=${encodeURIComponent(`Hi, I have paid ${rupees(d.advance)} for booking ${d.ref}. Here is the screenshot.`)}` }))] : [])));
  }
  async function openPay(link) {
    const box = $('#pay'); wait.textContent = 'Opening your booking…'; wait.hidden = false;
    try {
      const d = await post({ pay: link });
      if (d.error) { wait.replaceChildren('This payment link does not work. ', el('a', { href: '../#contact', textContent: 'Send me a message.' })); return; }
      const say = { new: ['Waiting for my reply', 'I have not confirmed this time yet. Please do not pay now. This page shows the QR code after I confirm.'], confirmed: ['Your time is confirmed', d.upi ? 'Pay the advance to hold the slot.' : 'I will send you the payment details on WhatsApp.'], paid: ['Advance received', 'Thank you. See you at the shoot.'], done: ['This shoot is done', 'Thank you.'], cancelled: ['This booking is cancelled', 'Please do not pay. Message me if this is a mistake.'] }[d.status];
      if (d.status === 'new' && d.upi) { say[0] = 'Pay your advance'; say[1] = 'I confirm your time on WhatsApp after I receive it.'; }
      const row = (a, b) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }));
      box.replaceChildren(el('h1', { textContent: say[0] }), el('p', { textContent: say[1] }), ...(d.upi ? [payBox(d)] : []), el('dl', {}, row('Booking number', d.ref), row('Package', d.pack), row('Day', day(d.date)), row('Time', clock(d.hour)), row('Total', rupees(d.total)), ...(d.status === 'paid' ? [row('Left to pay on the shoot day', rupees(d.left ?? d.total - d.advance))] : [])));
      wait.hidden = true; box.hidden = false;
    } catch (err) { console.error(err); wait.replaceChildren(el('span', { textContent: 'Your booking did not load. Check your connection, then try again.' }), el('br'), el('button', { className: 'button', type: 'button', textContent: 'Try again', onclick: () => openPay(link) })); }
  }

  function done(ref, link) {
    const box = $('#sent'), name = F.name.value.trim();
    $('.ref').textContent = `Your booking number is ${ref}`;
    $('dl', box).replaceChildren(...lines(false), el('div', {}, el('dt', { textContent: 'Total' }), el('dd', { textContent: rupees(total()) })));
    const wa = $('a.button', box); wa.hidden = !B.whatsapp;
    wa.href = `https://wa.me/${B.whatsapp}?text=${encodeURIComponent(`Hi, I am ${name}. I asked for a ${pack().name.replace(/ shoot$/i, '')} shoot on ${day(F.date.value)} at ${clock(hour)}. My booking number is ${ref}.`)}`;
    if (B.payNow && link) {
      $('#next').textContent = 'Pay the advance now. I confirm your time on WhatsApp after I receive it.';
      post({ pay: link }).then(d => { if (d.upi) $('#next').after(payBox(d)); }).catch(console.error);
    }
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
  const payLink = () => /^#pay=([\w-]+)$/.exec(location.hash)?.[1];
  addEventListener('hashchange', () => location.reload());
  if (payLink()) { $('main > header').hidden = true; openPay(payLink()); } else open();
})();
