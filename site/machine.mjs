// The machine in the page's margins, made of the runtime's own parts kit.
//   drawMachine(BP, name) -> an <svg> string, drawn at build time
//   runMachines           -> embedded in the page; turns the gears, moves the belt, answers the pointer
const LETTER = [52, 36];

// parts: [kind, centre x, centre y, width, height, options]. Options are the part's own state keys,
// plus `spin` (relative speed), `move: [key, from, to, pace]`, `hat` (share of the right side hatched) and
// `with` (parts that turn together: meshed gears, a belt and its wheels).
// air: empty units above and below the box, room for the measurements.
// pipes: path data. belts: [x1, x2, y]. nums: [x, y, dx, dy, numeral], a leader and its number.
// What each part stands for in a drawing, in short; the full list is in references/craft.md.
const STANDS = {
  gear: 'work being done', wheel: 'slow, steady work', gauge: 'a load or an error rate', hopper: 'things coming in', tank: 'capacity, or a budget',
  valve: 'a flow you can shut', cabinet: 'a database', drum: 'a big store', press: 'compile, hash, compress', bell: 'an alert', clock: 'a timeout or a delay',
  stack: 'a call stack', tower: 'a network', lamp: 'a status', belt: 'a line that carries things', screen: 'an app or a browser', letter: 'a message', book: 'a log',
  queue: 'jobs waiting', lock: 'a lock, or encryption'
};
const MACHINES = {
  hero: {
    box: [1440, 860], ground: 838, outlet: 720,
    pipes: ['M160 470H318', 'M318 150V300', 'M318 400V560', 'M96 505V560', 'M96 770V826', 'M318 770V826', 'M1352 250V330', 'M1196 165V370', 'M1196 500V590', 'M1196 770V826', 'M1376 770V826', 'M1084 0V120', 'M1070 745V826', 'M720 765V860', 'M0 826H1440'],
    belts: [[446, 994, 752]],
    parts: [
      ['gear', 40, 120, 270, 270, { teeth: 26, spin: 0.5, with: 'train' }], ['gear', 204, 214, 134, 134, { teeth: 13, spin: -1, at: 9, with: 'train' }],
      ['gauge', 318, 92, 122, 122, { value: 0.3, move: ['value', 0.25, 0.8, 70], tour: 1 }], ['hopper', 318, 350, 142, 112],
      ['tank', 92, 416, 148, 190, { level: 0.6, move: ['level', 0.35, 0.8, 110] }], ['valve', 232, 470, 56, 56, { open: 1 }],
      ['cabinet', 92, 666, 184, 220, { rows: 4, hat: 0.16, tour: 1 }], ['press', 318, 666, 150, 220, { move: ['down', 0, 1, 24] }],
      ['wheel', 446, 752, 74, 74, { spin: 1.2, with: 'belt' }], ['wheel', 994, 752, 74, 74, { spin: 1.2, with: 'belt' }],
      ['bell', 1084, 158, 74, 84], ['clock', 1196, 104, 130, 130, { spin: 1.4 }], ['drum', 1352, 142, 180, 224],
      ['wheel', 1372, 430, 220, 220, { spin: -0.6 }], ['stack', 1196, 422, 160, 170, { max: 6, count: 5, tour: 1 }],
      ['cabinet', 1196, 674, 176, 204, { rows: 3, hat: 0.16 }], ['tower', 1376, 668, 124, 216, { on: 1 }], ['lamp', 1070, 694, 62, 110, { on: 1 }]
    ],
    nums: [[258, 170, 36, 26, 1], [336, 200, 26, 30, 2], [262, 322, -24, 26, 3], [166, 360, 24, -28, 4], [392, 600, 24, -32, 5], [1108, 196, 26, 32, 6], [1132, 80, -22, -30, 7], [1116, 380, -34, -20, 8], [1034, 680, -26, -34, 9]]
  },
  phone: {
    box: [390, 300],
    pipes: ['M195 230V300', 'M52 120V60H140', 'M330 120V50H262'], belts: [[70, 320, 222]],
    parts: [
      ['gear', 22, 150, 128, 128, { teeth: 16, spin: 0.8 }], ['gauge', 164, 60, 66, 66, { value: 0.4, move: ['value', 0.2, 0.8, 60], tour: 1 }], ['hopper', 110, 134, 72, 58],
      ['tank', 236, 78, 58, 86, { level: 0.6, move: ['level', 0.3, 0.8, 90] }], ['press', 300, 134, 70, 110, { move: ['down', 0, 1, 24], tour: 1 }], ['drum', 366, 130, 74, 104],
      ['wheel', 70, 222, 46, 46, { spin: 1.2, with: 'belt' }], ['wheel', 320, 222, 46, 46, { spin: 1.2, with: 'belt' }], ['cabinet', 26, 256, 74, 90, { rows: 3 }], ['tower', 372, 244, 44, 96, { on: 1 }], ['lamp', 186, 146, 34, 50, { on: 1 }]
    ]
  },
  steps: {
    box: [1120, 250], air: [56, 50],
    pipes: ['M0 150H1120'],
    parts: [
      ['screen', 92, 130, 178, 140], ['letter', 290, 150, 64, 42], ['press', 459, 125, 150, 220, { move: ['down', 0, 1, 24] }], ['gear', 606, 150, 108, 108, { teeth: 14, spin: 1 }],
      ['tower', 820, 127, 100, 192, { on: 1 }], ['book', 1000, 140, 150, 104, { lines: 9 }]
    ]
  },
  floor: {
    box: [1440, 230], air: [60, 0],
    pipes: ['M0 200H1440'],
    parts: [
      ['cabinet', 80, 130, 120, 150, { rows: 3, hat: 0.16 }], ['gear', 210, 150, 120, 120, { teeth: 15, spin: 0.7 }], ['drum', 340, 120, 120, 160], ['stack', 470, 128, 100, 140, { max: 6, count: 4 }],
      ['lamp', 570, 142, 66, 100, { on: 1 }], ['queue', 720, 164, 190, 58, { slots: 5, count: 3 }], ['press', 880, 112, 110, 170, { move: ['down', 0, 1, 24] }], ['lock', 990, 144, 72, 94],
      ['wheel', 1100, 138, 122, 122, { spin: -0.8 }], ['tank', 1220, 128, 100, 146, { level: 0.5, move: ['level', 0.3, 0.8, 90] }], ['tower', 1330, 110, 86, 180, { on: 1 }], ['clock', 1420, 150, 96, 96, { spin: 1 }]
    ]
  }
};

export function drawMachine(BP, name, cls = '') {
  const M = MACHINES[name], [W, H] = M.box, [up, down] = M.air || [0, 0], attr = o => JSON.stringify(o).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const pipe = d => `<path class="po" d="${d}"/><path class="pi" d="${d}"/>`;
  // A part's name, meaning and box, and a clear rectangle so the gaps inside its outline can be touched too.
  const touch = (kind, x, y, w, h) => ` data-m="${attr([kind, STANDS[kind], x, y, w, h])}"`, hit = (x, y, w, h) => `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  // Parts nearest the outlet draw first, so the machine grows out from the middle.
  const delay = (x, y) => (Math.hypot(x - W / 2, y - H) / W * 1.6).toFixed(2) + 's';
  let o = M.pipes.map(d => `<g class="pt" style="--d:.2s">${pipe(d)}</g>`).join('');
  if (M.ground) {
    const x = M.outlet, y = M.ground;
    o += `<rect class="hat" y="${y}" width="${W}" height="${H - y}"/><path class="fl" d="M0 ${y}H${W}"/><path class="pi gap" d="M${x} ${y - 4}V${H}"/><path class="po" d="M${x} ${y - 12}V${H}"/><path class="pi" d="M${x} ${y - 14}V${H}"/>`;
  }
  for (const [x1, x2, y] of M.belts || []) {
    const rollers = Array.from({ length: Math.floor((x2 - x1) / 60) + 1 }, (_, i) => `<circle class="fl" cx="${x1 + i * 60}" cy="${y}" r="9"/>`).join('');
    const n = Math.round((x2 - x1) / 120), [w, h] = LETTER, r = M.parts.find(p => p[5]?.with === 'belt')[3] / 2, whole = [x1 - r, y - 51, x2 - x1 + 2 * r, 51 + r];
    const letters = Array.from({ length: n }, (_, i) => `<g transform="translate(${x1 + (i + 0.5) * (x2 - x1) / n} ${y - 15})"><g transform="translate(${-w / 2} ${-h})">${BP.kinds.letter.draw(w, h, {})}</g></g>`).join('');
    o += `<g class="pt" style="--d:.3s"${touch('belt', ...whole)}>${hit(...whole)}<path class="fl" d="M${x1} ${y - 15}H${x2}A15 15 0 0 1 ${x2} ${y + 15}H${x1}A15 15 0 0 1 ${x1} ${y - 15}Z"/>${rollers}<g data-belt="${attr([x1, x2 - x1, y - 15])}">${letters}</g></g>`;
  }
  for (const [kind, x, y, w, h, s = {}] of M.parts) {
    const K = BP.kinds[kind];
    o += `<g class="pt" style="--d:${delay(x, y)}" transform="translate(${x - w / 2} ${y - h / 2})"${touch(kind, x - w / 2, y - h / 2, w, h)}${s.tour ? ' data-tour' : ''}${K.upd ? ` data-part="${attr([kind, w, h, s])}"` : ''}>${hit(0, 0, w, h)}${K.draw(w, h, { ...s, kind })}${s.hat ? `<rect class="hat" x="${w * (1 - s.hat)}" width="${w * s.hat}" height="${h}"/>` : ''}</g>`;
  }
  for (const [x, y, dx, dy, n] of M.nums || []) {
    o += `<g class="pt" style="--d:1.6s"><path class="lead" d="M${x} ${y}q${dx * 0.2} ${dy * 0.8} ${dx} ${dy}"/><text class="mn" x="${x + dx + (dx > 0 ? 5 : -5)}" y="${y + dy + 7}" text-anchor="${dx > 0 ? 'start' : 'end'}">${n}</text></g>`;
  }
  return `<svg class="mach ${cls}" viewBox="0 ${-up} ${W} ${H + up + down}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${o}</svg>`;
}

/* Runs in the page (embedded as text), so it may only use browser globals and BLUEPRINT.
   The machine idles. Touch a part and it works harder, gets measured in red, and says what it stands for.
   Returns rush(): everything works hard for a moment when a question is asked. */
export function runMachines(still) {
  // What a part does while it is touched: [state key, value it moves to]. Turning parts just turn faster.
  var WORK = { gauge: ['value', 1], tank: ['level', 1], valve: ['open', 0], stack: ['count', 6], queue: ['count', 5], lock: ['open', 1] };
  var live = [], seen = new Set(), last = 0, boost = 0, busy = null, shown = null, wait = 0, tour = 0, moved = -1e9;
  var group = function (g) { var d = g.getAttribute('data-part'), w = d && JSON.parse(d)[3].with; return w || (g.querySelector('[data-belt]') ? 'belt' : g); };
  document.querySelectorAll('.mach').forEach(function (svg) {
    svg.querySelectorAll('[data-part]').forEach(function (g) {
      var d = JSON.parse(g.getAttribute('data-part')), kind = BLUEPRINT.kinds[d[0]], state = d[3], nodes = {}, work = WORK[d[0]];
      g.querySelectorAll('[data-k]').forEach(function (n) { nodes[n.getAttribute('data-k')] = n; });
      var rest = work && (state[work[0]] || 0), S = { p: state, spin: state.at || 0, ring: 0, light: 0, t: 0, get: function (key, dflt) { return state[key] == null ? dflt : state[key]; } };
      var draw = function (a, t, on) {
        if (state.spin) S.spin = (state.at || 0) + a * state.spin;
        if (state.move) rest = state[state.move[0]] = state.move[1] + (state.move[2] - state.move[1]) * (0.5 + 0.5 * Math.sin(a / state.move[3]));
        if (work) state[work[0]] = rest + (work[1] - rest) * on;
        if (d[0] === 'bell') S.ring = on;
        if (d[0] === 'lamp' || d[0] === 'tower') state.on = 1 - on * (0.5 + 0.5 * Math.sin(t * 7));
        if (d[0] === 'book') state.lines = on > 0.01 ? (t * 7) % 11 : 9;
        S.t = t; kind.upd(nodes, d[1], d[2], S);
      };
      draw(0, 0, 0);
      live.push({ svg: svg, draw: draw, by: group(g), idle: !state.spin && !state.move, a: 0, on: 0 });
    });
    svg.querySelectorAll('[data-belt]').forEach(function (g) {
      var b = JSON.parse(g.getAttribute('data-belt')), items = [].slice.call(g.children);
      live.push({ svg: svg, by: 'belt', a: 0, on: 0, draw: function (a) {
        items.forEach(function (el, i) {
          var u = (a * 0.9 + (i + 0.5) * b[1] / items.length) % b[1];
          el.setAttribute('transform', 'translate(' + (b[0] + u).toFixed(1) + ' ' + b[2] + ')');
          el.setAttribute('opacity', Math.min(1, u / 30, (b[1] - u) / 30).toFixed(2));
        });
      } });
    });
  });

  /* Measuring: two dimension lines and a name plate, placed where they are on screen and off the words. */
  function clear() {
    clearTimeout(wait); busy = null; if (!shown) return;
    shown.dim.remove(); shown.on.forEach(function (n) { n.classList.remove('on'); }); shown.svg.classList.remove('held'); shown = null;
  }
  function measure(g, hold) {
    if (shown && shown.g === g) return;
    clear();
    var svg = g.closest('.mach'), m = JSON.parse(g.getAttribute('data-m')), x = m[2], y = m[3], w = m[4], h = m[5];
    var ctm = svg.getScreenCTM().inverse(), frame = svg.parentNode.getBoundingClientRect(), own = svg.getBoundingClientRect(), k = Math.max(1, ctm.a);
    var user = function (r) { return [r.left * ctm.a + ctm.e, r.top * ctm.d + ctm.f, r.right * ctm.a + ctm.e, r.bottom * ctm.d + ctm.f]; };
    var see = user({ left: Math.max(0, frame.left), right: Math.min(document.documentElement.clientWidth, frame.right), top: Math.max(0, frame.top, own.top), bottom: Math.min(innerHeight, frame.bottom, own.bottom) });
    var words = [].map.call(document.querySelectorAll('.say>:not([hidden]),.nav>*'), function (el) { return user(el.getBoundingClientRect()); });
    var fits = function (x0, y0, x1, y1) {
      return x0 >= see[0] + 4 && x1 <= see[2] - 4 && y0 >= see[1] + 4 && y1 <= see[3] - 4 &&
        words.every(function (r) { return x1 < r[0] || x0 > r[2] || y1 < r[1] || y0 > r[3]; });
    };
    var dim = document.createElementNS('http://www.w3.org/2000/svg', 'g'), o = '', f = 15 * k, gap = 20 * k, tip = 8 * k;
    dim.setAttribute('class', 'dim'); dim.style.fontSize = f + 'px';
    var head = function (px, py, dx, dy) { return '<path class="dh" d="M' + px + ' ' + py + 'l' + (dx * tip - dy * tip * 0.32) + ' ' + (dy * tip - dx * tip * 0.32) + 'L' + (px + dx * tip + dy * tip * 0.32) + ' ' + (py + dy * tip + dx * tip * 0.32) + 'Z"/>'; };
    var line = function (d) { return '<path class="dl" d="' + d + '"/>'; };
    // Width, above the part or below it; height, on the side nearer the edge of the page. Inside the part when neither side is free.
    var over = fits(Math.max(x, see[0] + 4), y - gap - f, Math.min(x + w, see[2] - 4), y - gap), under = !over && fits(Math.max(x, see[0] + 4), y + h + gap, Math.min(x + w, see[2] - 4), y + h + gap + f);
    var dy = over ? y - gap : under ? y + h + gap : y + gap, e = over ? 1 : under ? -1 : 0;
    var sides = x + w / 2 < (see[0] + see[2]) / 2 ? [-1, 1] : [1, -1];
    var side = sides.filter(function (q) { var sx = q < 0 ? x - gap : x + w + gap; return fits(sx - f * 0.7, Math.max(y, see[1] + 4), sx + f * 0.7, Math.min(y + h, see[3] - 4)); })[0] || 0;
    var dx = side ? (side < 0 ? x - gap : x + w + gap) : (sides[0] < 0 ? x + w - gap : x + gap);
    if (e) o += line('M' + x + ' ' + (dy - e * 6 * k) + 'V' + (dy + e * (gap - 4 * k)) + 'M' + (x + w) + ' ' + (dy - e * 6 * k) + 'V' + (dy + e * (gap - 4 * k)));
    if (side) o += line('M' + (dx + side * 6 * k) + ' ' + y + 'H' + (dx - side * (gap - 4 * k)) + 'M' + (dx + side * 6 * k) + ' ' + (y + h) + 'H' + (dx - side * (gap - 4 * k)));
    o += line('M' + x + ' ' + dy + 'H' + (x + w)) + head(x, dy, 1, 0) + head(x + w, dy, -1, 0) + line('M' + dx + ' ' + y + 'V' + (y + h)) + head(dx, y, 0, 1) + head(dx, y + h, 0, -1);
    var mid = (Math.max(x, see[0]) + Math.min(x + w, see[2])) / 2, midY = (Math.max(y, see[1]) + Math.min(y + h, see[3])) / 2;
    o += '<text class="dn" x="' + mid + '" y="' + (dy + f * 0.35) + '">' + w + '</text><text class="dn" transform="translate(' + (dx + f * 0.35) + ' ' + midY + ') rotate(-90)">' + h + '</text>';
    dim.innerHTML = o + '<g class="plate"><rect/><text class="tn"></text><text class="ts"></text></g>';
    svg.appendChild(dim);
    var tag = dim.lastChild, name = tag.children[1], says = tag.children[2], pad = 11 * k;
    name.textContent = m[0]; says.textContent = m[1]; name.style.fontSize = 24 * k + 'px';
    var tw = Math.max(name.getComputedTextLength(), says.getComputedTextLength()) + pad * 2, th = 58 * k, far = gap + 13 * k;
    name.setAttribute('x', pad); name.setAttribute('y', 25 * k); says.setAttribute('x', pad); says.setAttribute('y', 46 * k);
    tag.firstChild.setAttribute('width', tw); tag.firstChild.setAttribute('height', th);
    var cx = Math.max(see[0] + 5, Math.min(see[2] - tw - 5, x + w / 2 - tw / 2)), cy = Math.max(see[1] + 5, Math.min(see[3] - th - 5, y + h / 2 - th / 2));
    var spots = [[cx, y + h + (under ? far : 12 * k)], [cx, y - (over ? far : 12 * k) - th], [x + w + (side > 0 ? far : 12 * k), cy], [x - (side < 0 ? far : 12 * k) - tw, cy]];
    var spot = spots.filter(function (p) { return fits(p[0], p[1], p[0] + tw, p[1] + th); })[0] || [cx, cy];
    tag.setAttribute('transform', 'translate(' + spot[0] + ' ' + spot[1] + ')');
    busy = group(g);
    // Meshed parts turn together, so they light up together.
    var on = [].filter.call(svg.querySelectorAll('[data-m]'), function (n) { return group(n) === busy; });
    on.forEach(function (n) { n.classList.add('on'); }); if (hold) svg.classList.add('held');
    shown = { g: g, svg: svg, dim: dim, on: on };
  }
  var part = function (e) { return e.target.closest && e.target.closest('.mach [data-m]'); };
  var stop = function () { clearTimeout(tour); tour = 0; };
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    var g = part(e); if (g) stop(); if (tour || (g && shown && shown.g === g)) return;
    // Parts passing under the pointer while the page scrolls are left alone.
    clearTimeout(wait); wait = setTimeout(function rest() {
      if (!g) clear(); else if (performance.now() - moved < 110) wait = setTimeout(rest, 70); else measure(g, true);
    }, g ? 70 : 160);
  });
  document.addEventListener('click', function (e) { var g = part(e); if (g) { stop(); measure(g, true); } else if (!tour) clear(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { stop(); clear(); } });
  addEventListener('scroll', function () { moved = performance.now(); if (shown && !shown.svg.matches(':hover')) { stop(); clear(); } }, { passive: true });
  addEventListener('resize', function () { stop(); clear(); });

  setTimeout(function () { document.querySelectorAll('.mach.wait').forEach(function (s) { s.classList.remove('wait'); }); }, 120);
  setTimeout(function () { document.querySelectorAll('.mach').forEach(function (s) { s.classList.add('drawn'); }); }, still ? 0 : 3200);
  if (still) return function () {};
  /* Once the drawing is done the machine measures a few of its own parts, so people see that they can. */
  var show = [].filter.call(document.querySelectorAll('.hero [data-tour]'), function (g) { return g.getClientRects().length; });
  if (show.length) tour = setTimeout(function next() {
    var g = show.shift(); if (g && scrollY < 200) { measure(g); tour = setTimeout(next, 2300); } else { tour = 0; clear(); }
  }, 3300);
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }); });
  document.querySelectorAll('.mach').forEach(function (s) { io.observe(s); });
  requestAnimationFrame(function frame(t) {
    var dt = Math.min(50, t - last), ease = 1 - Math.exp(-dt / 170); last = t; boost *= Math.pow(0.985, dt / 16.7);
    live.forEach(function (l) {
      if (!seen.has(l.svg)) return;
      var was = l.on; l.on += ((busy === l.by && shown.svg === l.svg ? 1 : 0) - l.on) * ease; if (l.on < 0.002) l.on = 0;
      l.a += dt * (0.03 + boost * 0.25 + l.on * 0.15);
      if (!l.idle || l.on || was) l.draw(l.a, t / 1000, l.on);
    });
    requestAnimationFrame(frame);
  });
  return function () { boost = 1; stop(); clear(); };
}

// Styles for the drawing, shared by the site, the playground and the share card.
export const MACHINE_CSS = `
.mach{--bp-ink:var(--ink);--bp-paper:var(--paper);--bp-accent:var(--red);display:block}
.mach .bp-ln{fill:none;stroke:var(--ink);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;transition:stroke-dashoffset 1.5s cubic-bezier(.4,0,.2,1) var(--d,0s)}
.mach .bp-sh{stroke-width:3}.mach .bp-thin{stroke-width:.9}
.mach .bp-pf{fill:var(--paper)}.mach .bp-ac{fill:var(--red)}.mach .bp-ink{fill:var(--ink)}
.mach .bp-sl{fill:none;stroke:var(--ink);stroke-width:1.3}.mach .bp-acl,.mach .bp-ray{fill:none;stroke:var(--red);stroke-width:1.6}
.mach .hat,.mach .bp-ht{fill:url(#hatch)}
.mach .po{fill:none;stroke:var(--ink);stroke-width:15;stroke-linejoin:round}.mach .pi{fill:none;stroke:var(--paper);stroke-width:12;stroke-linejoin:round}.mach .pi.gap{stroke-width:16}
.mach .fl{fill:var(--paper);stroke:var(--ink);stroke-width:1.5}
.mach .mn{font:22px var(--pen);fill:var(--ink)}.mach .lead{fill:none;stroke:var(--ink);stroke-width:.9}
.mach .pt{transition:opacity .5s var(--d,0s)}
/* a part being measured: the red pen, and the rest of the drawing steps back */
.mach .hit{fill:none;pointer-events:all}.mach [data-m]{cursor:crosshair}
.mach.drawn .pt *{transition:stroke .18s,fill .18s}
.mach.held{--ink:#ccd5f5;--red:#f7d3d0}.mach.held .hat,.mach.held .bp-ht{opacity:.25}.mach.held .on,.mach .dim{--ink:#1f3fbf;--red:#d92c23}.mach.held .on .hat,.mach.held .on .bp-ht{opacity:1}
.mach .on .bp-ln{stroke-width:2.2}.mach .on .bp-sh{stroke-width:4}
.mach .dim{pointer-events:none;font-family:var(--sans)}
.mach .dl{fill:none;stroke:var(--red);stroke-width:1.2}.mach .dh{fill:var(--red)}
.mach .dn{fill:var(--red);font-weight:600;text-anchor:middle;paint-order:stroke;stroke:var(--paper);stroke-width:7px}
.mach .plate rect{fill:var(--paper);stroke:var(--ink);stroke-width:1.5}.mach .tn{font-family:var(--pen);fill:var(--ink);stroke:var(--ink);stroke-width:.4px}.mach .ts{fill:var(--deep)}
.js .mach.wait .bp-ln{stroke-dashoffset:1}.js .mach.wait .pt{opacity:0}`;
export const HATCH = '<svg class="defs" width="0" height="0" aria-hidden="true"><defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="#1f3fbf" stroke-width="1.1"/></pattern></defs></svg>';
export const FONTS = 'https://fonts.googleapis.com/css2?family=Nixie+One&family=Familjen+Grotesk:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap';
