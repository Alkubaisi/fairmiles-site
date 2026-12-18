/* Fair Miles Motors, "Nothing but Minis".
   Stock comes from the same /api/vehicles service the Forest Gate Motors site uses (synced from Auto Trader).
   Only MINIs are shown. CARS holds the ones for sale, SOLD the latest sold ones. Pages wait for `ready` before drawing. */
let CARS = [], SOLD = [];
const STOCK_API = '/api/vehicles';
const photo = (u, size) => (u || '').replace('{resize}', size);   /* Auto Trader photo sizes: w300, w480, w800, w1200 */
const TRIMS = ['John Cooper Works', 'Cooper S E', 'Cooper SD', 'Cooper S', 'Cooper D', 'Cooper', 'One D', 'One', 'First', 'Electric'];
const toCar = v => {
  const rest = (v.title || '').replace(/^\s*\d{4}\s+MINI\s+\S+/i, ' '), trim = TRIMS.find(t => new RegExp(`\\b${t}\\b`, 'i').test(rest));
  const m = v.model || '', fuel = v.fuel_type || '';
  const type = /electric/i.test(fuel) ? 'Electric' : /^hatch/i.test(m) ? (v.doors > 3 ? 'Hatch 5-door' : 'Hatch 3-door') : m;
  const images = [...new Set([...(Array.isArray(v.images) ? v.images : []), v.thumbnail_url].filter(Boolean))];
  return { id: v.id, model: trim || m || 'MINI', type, year: v.year, colour: v.color || '', miles: v.mileage || 0, price: v.price || 0, fuel, gear: v.transmission || '',
    engine: v.engine_size ? `${Number(v.engine_size).toFixed(1)} litre` : '', title: v.title || '', desc: (v.description || '').trim(), images,
    at: /^https:\/\/www\.autotrader\.co\.uk\/car-details\/\d+/.test(v.autotrader_url || '') ? v.autotrader_url : '', added: v.created_at || '', soldAt: v.sold_at || v.updated_at || '' };
};
const loadStock = async () => {
  let list;
  try { const c = JSON.parse(sessionStorage.getItem('fmmStock')); if (c && Date.now() - c.t < 5 * 60 * 1000) list = c.list; } catch (e) {}
  if (!list) {
    list = [];
    for (let page = 1, pages = 1; page <= pages && page <= 10; page++) {
      const r = await fetch(`${STOCK_API}?page=${page}&page_size=100`); if (!r.ok) throw new Error('Stock ' + r.status);
      const j = await r.json(); list.push(...(j.vehicles || [])); pages = (j.pagination && j.pagination.total_pages) || 1;
    }
    list = list.filter(v => /^mini$/i.test(v.make || ''));
    try { sessionStorage.setItem('fmmStock', JSON.stringify({ t: Date.now(), list })); } catch (e) {}
  }
  CARS = list.filter(v => v.status === 'available').map(toCar).sort((a, b) => String(b.added).localeCompare(String(a.added)));
  SOLD = list.filter(v => v.status === 'sold').map(toCar).filter(c => c.images.length).sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt))).slice(0, 4);
};
/* resolves when the stock is loaded; if the service cannot be reached the pages still draw, with no cars */
const ready = loadStock().catch(() => { CARS = []; SOLD = []; });
/* shown in place of a car page when there is no such car */
const noCar = () => `<div class="empty" style="margin:80px 0"><b>We could not find that Mini.</b><span>It may have been sold, or our stock list could not be loaded. Please call us on ${PHONE}.</span><div class="empty-btns"><a class="btn btn-amber" href="stock.html">See our Minis</a></div></div>`;

/* the six kinds of Mini we sell, with a plain description of each. img is the category picture (an illustration, not a car in stock) */
const TYPES = [
  { k: 'Hatch 3-door', img: 'assets/mini/type-hatch.jpg', short: 'Hatch', line: 'The original shape', about: 'The shape everyone pictures. Short, low and wide, which is where the go-kart feel comes from. Best when the back seats are for occasional use.' },
  { k: 'Hatch 5-door', img: 'assets/mini/type-5door.jpg', short: '5-door', line: 'Two more doors', about: 'The same car with two extra doors and a longer body, so adults fit in the back and the boot is bigger.' },
  { k: 'Convertible', img: 'assets/mini/type-convertible.jpg', short: 'Convertible', line: 'Roof down', about: 'Four seats and a fabric roof that folds away electrically. It can also slide part-way back like a sunroof.' },
  { k: 'Clubman', img: 'assets/mini/type-clubman.jpg', short: 'Clubman', line: 'The estate', about: 'The Mini estate, with split rear doors that open sideways. The most boot space of the low Minis.' },
  { k: 'Countryman', img: 'assets/mini/type-countryman.jpg', short: 'Countryman', line: 'The big one', about: 'The biggest Mini: a raised family car with five proper seats, sold with front-wheel or ALL4 four-wheel drive.' },
  { k: 'Electric', img: 'assets/mini/type-electric.jpg', short: 'Electric', line: 'No petrol at all', about: 'Battery power only. Quick off the line, quiet, and at its best in town and on short commutes.' },
];

const PHONE = '07747 733 410';
const EMAIL = 'sales@forestgatemotors.co.uk';
const TEL = 'tel:' + PHONE.replace(/\s/g, '');
/* Reserving a Mini. fee is the deposit in pounds. stripeLink is the Stripe Payment Link (FGMOTORS account). Notes from before it was set:
   (https://buy.stripe.com/...) and the reserve form sends the buyer there to pay, with the car's id as client_reference_id. */
const RESERVE = { fee: 250, holdDays: 7, stripeLink: 'https://buy.stripe.com/dRm28q7qodKi7QOcw78Ra00', testLink: 'https://buy.stripe.com/test_dRm28q7qodKi7QOcw78Ra00' };
/* Add ?stripe=test to the reserve page address to pay with Stripe's test cards (4242 4242 4242 4242). No real money moves. */
const STRIPE_TEST = new URLSearchParams(location.search).get('stripe') === 'test';
/* the reserve terms, shown wherever a deposit is mentioned */
const RESERVE_TERMS = `We hold the Mini for ${RESERVE.holdDays} days. The £${RESERVE.fee} comes off the price when you buy. The deposit is refunded if the car is not as described or is faulty.`;
/* where "Reserve this Mini" goes: straight to Stripe once the link is set; until then, a page that shows the payment step */
/* Enquiry forms. Every form posts its details to /api/fairmiles-enquiry on the server, which emails them in the
   Fair Miles design. If that service is not there yet (404), the same details go to the older /api/contact as plain text. */
const FORM_API = '/api/fairmiles-enquiry', FORM_API_OLD = '/api/contact';
const OLD_TYPE = { buy: 'vehicle', reserve: 'vehicle', finance: 'finance', sell: 'part-exchange', wanted: 'vehicle', other: 'general' };
/* how a car is described in an enquiry email */
const carInfo = c => c && { title: `${c.year} ${name(c)} ${c.type}`, sub: [c.colour, c.engine, c.fuel, c.gear, `${num(c.miles)} miles`].filter(Boolean).join(' · '), price: gbp(c.price), url: new URL(`car.html?id=${c.id}`, location.href).href };
const sendEnquiry = async d => {
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let r = await post(FORM_API, { topic: d.topic, name: d.name.trim(), phone: d.phone, email: d.email, reply: d.reply, car: d.car || null, rows: d.rows || [], message: d.message || '' });
  if (r.status === 404 || r.status === 405) {
    const [first, ...rest] = d.name.trim().split(/\s+/);
    r = await post(FORM_API_OLD, { firstName: first, lastName: rest.join(' ') || '-', email: d.email, phone: d.phone, enquiryType: OLD_TYPE[d.topic] || 'general',
      message: ['[Fair Miles Motors website]', `Topic: ${d.topic}`, d.car && `Mini: ${d.car.title} (${d.car.price})`, ...(d.rows || []).map(([k, v]) => v && `${k}: ${v}`), d.reply && `Reply by: ${d.reply}`, d.message && `Message: ${d.message}`].filter(Boolean).join('\n') });
  }
  if (!r.ok) throw new Error('Server error ' + r.status);
};
/* sends a form, shows the result in msgEl, and resolves true when it was delivered */
const deliver = (form, msgEl, data, okText) => {
  const btn = form.querySelector('[type=submit]'); btn.disabled = true; msgEl.textContent = 'Sending…';
  return sendEnquiry(data).then(() => { msgEl.textContent = okText; form.reset(); return true; })
    .catch(() => { msgEl.textContent = `Sorry, that did not send. Please call us on ${PHONE}.`; return false; })
    .finally(() => { btn.disabled = false; });
};
/* "Reserve this Mini" always opens our reserve page first, so the customer sees the car, the deposit and the terms before paying. */
const reserveHref = c => `reserve.html?id=${c.id}`;
/* Stripe's checkout for one car. The reference is shown on the payment in Stripe, so you can see which Mini it is for, e.g. mini-5_2010_Cooper-S_Clubman */
const stripeHref = c => `${STRIPE_TEST ? RESERVE.testLink : RESERVE.stripeLink}?client_reference_id=${encodeURIComponent(`mini-${c.id}_${c.year}_${c.model}_${c.type}`.replace(/\s+/g, '-').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120))}`;
const WHATSAPP = '447747733410';
const wa = text => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
/* what every Mini comes with after the sale */
const AFTER = [
  ['3 months warranty', 'Parts and labour, on every Mini we sell.'],
  ['MOT sorted', 'A new MOT if the car has less than 6 months left.'],
  ['Serviced before sale', 'Done in our own workshop, so it is not due the week after you buy.'],
];
const gbp = n => '£' + n.toLocaleString('en-GB');
const num = n => n.toLocaleString('en-GB');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const name = c => 'MINI ' + c.model;
/* Representative only: 10% deposit, 48 months, 9.9% APR */
function monthly(price, depositPct = 10, months = 48, apr = 9.9) {
  const p = price * (1 - depositPct / 100), r = Math.pow(1 + apr / 100, 1 / 12) - 1;
  return Math.round(p * r / (1 - Math.pow(1 + r, -months)));
}

const alt = c => [c.colour, c.year, 'MINI', c.model, c.type].filter(Boolean).join(' ');
/* how a car is named in pickers: "MINI Cooper S, Countryman, 2013" */
const tag = c => [name(c), c.type, c.year, c.colour].filter(Boolean).join(', ');
const pic = (c, big) => c.images.length ? `<img src="${esc(photo(c.images[0], big ? 'w1200' : 'w800'))}" width="${big ? 1280 : 800}" height="${big ? 720 : 450}" alt="${esc(alt(c))}"${big ? '' : ' loading="lazy"'} decoding="async">` : '<span class="nopic">Photo coming soon</span>';

/* line icons, 1.75px stroke */
const ICONS = {
  chat: '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.2A8 8 0 1 1 20 11.5z"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9 12l2.2 2.2L15 10"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  spanner: '<path d="M14.5 6.5a4 4 0 0 0 5 5L11 20a2.1 2.1 0 0 1-3-3l8.5-8.5a4 4 0 0 1-2-2z"/><path d="M14.5 6.5l3-3"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
};
const icon = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const arrow = icon('arrow', 'ico arr');

function card(c) {
  return `<a class="card rv" href="car.html?id=${c.id}">
    <div class="pic">${pic(c)}<span class="tag">${icon('shield')}HPI checked</span></div>
    <div class="body">
      <div class="top"><div><h3>${esc(name(c))}</h3><div class="sub">${esc([c.year, c.type, c.colour].filter(Boolean).join(' · '))}</div></div><div class="price">${gbp(c.price)}</div></div>
      <ul class="specs"><li>${num(c.miles)} miles</li><li>${esc(c.fuel)}</li><li>${esc(c.gear)}</li></ul>
      <div class="go"><span>Finance available</span><span class="more">View ${arrow}</span></div>
    </div></a>`;
}

/* ---------- shared header / footer ---------- */
function header(active) {
  const l = (h, t, k) => `<a href="${h}"${active === k ? ' class="on" aria-current="page"' : ''}>${t}</a>`;
  return `<header class="header"><div class="wrap">
    <a class="logo" href="index.html"><img src="assets/fmm-stacked-white-amber.svg" alt="Fair Miles Motors home" width="217" height="52"></a>
    <nav class="nav" id="nav" aria-label="Main">${l('stock.html', 'Our Minis', 'stock')}${l('index.html#workshop', 'Our workshop')}${l('index.html#story', 'The Mini story')}${l('sell.html', 'Sell your Mini', 'sell')}${l('contact.html', 'Contact', 'contact')}</nav>
    <a class="tel" href="${TEL}" aria-label="Call ${PHONE}">${icon('phone')}<span>${PHONE}</span></a>
    <a class="btn btn-amber hd-cta" href="stock.html">See the Minis</a>
    <button class="menu-btn" aria-controls="nav" aria-expanded="false" aria-label="Menu" onclick="this.setAttribute('aria-expanded', document.getElementById('nav').classList.toggle('open'))">${icon('menu')}</button>
  </div></header>`;
}
function footer() {
  return `<footer class="footer"><div class="wrap">
    <div class="foot-big" aria-hidden="true">Nothing but Minis.</div>
    <div class="cols">
      <div><img src="assets/fmm-stacked-white-amber.svg" alt="Fair Miles Motors" width="267" height="64"><p>Independent Mini specialists in Wembley, London. We buy, prepare and sell one car.</p></div>
      <div><h2>Our Minis</h2>${TYPES.map(t => `<a href="stock.html?type=${encodeURIComponent(t.k)}">${t.short}</a>`).join('')}</div>
      <div><h2>More</h2><a href="index.html#workshop">Our workshop</a><a href="index.html#story">The Mini story</a><a href="contact.html#finance">Finance</a><a href="sell.html">Sell your Mini</a><a href="index.html#visit">Visit</a><a href="contact.html">Contact us</a></div>
      <div><h2>Visit</h2><p>Wembley, London</p><p style="margin-top:12px"><a href="${TEL}">${PHONE}</a><a href="mailto:${EMAIL}">${EMAIL}</a></p></div>
    </div>
    <div class="legal"><span>© 2026 Fair Miles Motors</span><span>Fair Miles Motors is an independent specialist and is not affiliated with MINI or the BMW Group. Finance is arranged through a broker, not by us; add the broker and FCA details here.</span></div>
  </div></footer>`;
}
/* fade sections in as they scroll into view */
function reveal() {
  const els = document.querySelectorAll('.rv:not(.in)');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return els.forEach(e => e.classList.add('in'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
}
function mount(active) {
  document.getElementById('top').innerHTML = header(active);
  document.getElementById('bottom').innerHTML = footer();
}
