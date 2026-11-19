// Prameshwar Prasad Sah — biography film (premium motion design).
// Builds every shot and the one GSAP timeline from window.STORY (src/story.json) for the cut in window.CUT_NAME.
// Layout adapts to the root's data-width / data-height (16:9 → .land, 9:16 → .port).
//
// Visual devices: subject cut-outs (Apple Vision, local) for depth; giant gold type layered behind him;
// one gold thread that draws every chapter transition; 3D planes (map grid, portrait gallery); light leaks,
// anamorphic streaks and a shine across gold type. Devanagari is only ever split at spaces (whole words),
// never into letters, so conjuncts and vowel signs are always shaped together.
(() => {
  const S = window.STORY;
  const CUT = S.cuts[window.CUT_NAME];
  const CUTS = window.CUTOUTS || {};
  const root = document.getElementById('film');
  const W = +root.dataset.width, H = +root.dataset.height, P = H > W;
  root.classList.add(P ? 'port' : 'land');
  const V = OM.vars();
  const stage = root.querySelector('#stage');
  const fx = root.querySelector('#fx');
  const M = (f) => 'assets/media/' + f;
  const END = CUT.end;
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });

  // fromTo that never renders early; init=true also puts the element in its start state now
  const F = (tg, from, to, at, init = true) => {
    if (init) gsap.set(tg, from);
    return tl.fromTo(tg, from, { ...to, immediateRender: false }, Math.max(0, at));
  };
  const h = (tag, attrs = {}, parent, html) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.setAttribute('class', v);
      else if (k === 'style') Object.assign(e.style, v);
      else e.setAttribute(k, v);
    }
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  const px = (n) => n + 'px';
  const box = (parent, x, y, w, hh, cls = '', extra = {}) =>
    h('div', { class: ('abs ' + cls).trim(), style: { left: px(x), top: px(y), width: px(w), height: px(hh), ...extra } }, parent);
  const at = (parent, x, y, w, cls = '', extra = {}) =>
    h('div', { class: ('abs ' + cls).trim(), style: { left: px(x), top: px(y), ...(w ? { width: px(w) } : {}), ...extra } }, parent);
  const fill = (parent, background, cls = '') => h('div', { class: ('fill ' + cls).trim(), style: { background } }, parent);
  const SVGNS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const svg = (parent, id, w = W, hh = H) => sv('svg', { class: 'gfx', viewBox: `0 0 ${w} ${hh}`, 'data-om-id': id }, parent);

  // ---------- motion vocabulary ----------
  const photo = (parent, src, x, y, w, hh, { focus = [0.5, 0.5], cls = '', id } = {}) => {
    const d = box(parent, x, y, w, hh, 'ph ' + cls);
    if (id) d.setAttribute('data-om-id', id);
    const pos = `${focus[0] * 100}% ${focus[1] * 100}%`;
    const img = h('img', { src: M(src), alt: '', style: { objectPosition: pos, transformOrigin: pos } }, d);
    return { d, img };
  };
  // the subject, cut out of the photograph: placed by the top of his head (top), centre (cx) and height (hh)
  const cutout = (parent, src, { cx, top, hh, id, cls = '' }) => {
    const m = CUTS[src];
    const w = (m.w / m.h) * hh;
    const d = box(parent, cx - w / 2, top, w, hh, 'cutout ' + cls);
    d.setAttribute('data-om-id', id || 'cutout-' + src);
    d.style.transformOrigin = '50% 100%';
    const img = h('img', { src: 'assets/cutouts/' + m.file, alt: '' }, d);
    return { d, img };
  };
  const blurbg = (parent, src, opacity = 1) => h('div', { class: 'blurbg', style: { backgroundImage: `url(${M(src)})`, opacity } }, parent);
  const drift = (el, s, dx = -40, s1 = 1.06) => F(el, { x: 0, scale: 1.0 }, { x: dx, scale: s1, duration: s.b - s.a, ease: 'none' }, s.a);
  const kenburns = (el, a, b, { s0 = 1.02, s1 = 1.1, x0 = 0, x1 = 0, y0 = 0, y1 = 0 } = {}) =>
    F(el, { scale: s0, x: x0, y: y0 }, { scale: s1, x: x1, y: y1, duration: b - a, ease: 'none' }, a);
  const words = (el, text, inner = '') => {
    el.innerHTML = text.split(' ').map((w) => `<span class="mask"><span class="${inner}">${w}</span></span>`).join(' ');
    return el.querySelectorAll('.mask > span');
  };
  const riseIn = (spans, t, { stagger = 0.09, dur = 1.2 } = {}) =>
    F(spans, { yPercent: 165 }, { yPercent: 0, duration: dur, stagger, ease: 'expo.out' }, t);
  const fadeUp = (el, t, { y = 18, dur = 0.9, to = 1 } = {}) =>
    F(el, { opacity: 0, y }, { opacity: to, y: 0, duration: dur, ease: 'power3.out' }, t);
  const fadeOut = (el, t, dur = 0.6, from = 1) => F(el, { opacity: from }, { opacity: 0, duration: dur, ease: 'power2.in' }, t, false);
  const draw = (el, t, dur = 1.0, ease = 'expo.inOut') => F(el, { scaleX: 0 }, { scaleX: 1, duration: dur, ease }, t);
  const stroke = (path, t, dur = 2, ease = 'power2.inOut') => {
    path.setAttribute('pathLength', '1');
    path.style.strokeDasharray = '1 1';
    return F(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: dur, ease }, t);
  };
  const reveal = (el, t, dur = 1.6, from = 'inset(100% 0% 0% 0%)') =>
    F(el, { clipPath: from }, { clipPath: 'inset(0% 0% 0% 0%)', duration: dur, ease: 'expo.inOut' }, t);
  // a shine travelling across gold type
  const shine = (spans, t, dur = 2.2) => F(spans, { backgroundPosition: '130% 0%' }, { backgroundPosition: '-30% 0%', duration: dur, ease: 'power2.inOut', stagger: 0.12 }, t);
  // light leak: a warm bloom drifting across the frame
  const leak = (parent, a, b, { x0 = -0.4, x1 = 0.9, y = 0.35, size = 1.1, peak = 0.5, hue = 'warm' } = {}) => {
    const d = h('div', { class: 'leak ' + hue, style: { width: px(W * size), height: px(W * size), left: px(-W * size / 2), top: px(H * y - W * size / 2) } }, parent);
    F(d, { x: W * x0 }, { x: W * x1, duration: b - a, ease: 'sine.inOut' }, a);
    F(d, { opacity: 0 }, { opacity: peak, duration: (b - a) * 0.4, ease: 'sine.inOut' }, a);
    fadeOut(d, a + (b - a) * 0.6, (b - a) * 0.4, peak);
    return d;
  };
  // anamorphic streak: a horizontal flare at the moment something lands
  const streak = (parent, t, y, { peak = 0.9 } = {}) => {
    const d = h('div', { class: 'streak', style: { top: px(y), left: px(-W * 0.2), width: px(W * 1.4) } }, parent);
    F(d, { scaleX: 0.1, opacity: 0 }, { scaleX: 1, opacity: peak, duration: 0.5, ease: 'expo.out' }, t);
    fadeOut(d, t + 0.45, 1.3, peak);
  };
  const dust = (parent, a, b, { n = 22, seed = 3, near = false } = {}) => {
    const r = OM.random(seed);
    for (let i = 0; i < n; i++) {
      const s = near ? 8 + r() * 14 : 2 + r() * 4;
      const d = h('div', { class: 'dust' + (near ? ' near' : ''), style: { left: px(r() * W), top: px(H * 0.1 + r() * H * 0.85), width: px(s), height: px(s) } }, parent);
      const o = near ? 0.08 + r() * 0.22 : 0.12 + r() * 0.45;
      const dy = (near ? 160 : 60) + r() * (near ? 260 : 150);
      F(d, { y: 0, x: 0 }, { y: -dy, x: (r() - 0.5) * (near ? 200 : 90), duration: b - a, ease: 'none' }, a);
      F(d, { opacity: 0 }, { opacity: o, duration: 1.6 + r() * 1.5, ease: 'sine.inOut' }, a + r() * 2);
      fadeOut(d, b - 1.4, 1.2, o);
    }
  };
  const glowDot = (g, r = 6) => {
    const c = sv('circle', { r, fill: '#F3DFAE' }, g);
    c.style.filter = 'drop-shadow(0 0 6px rgba(243,223,174,1)) drop-shadow(0 0 16px rgba(198,165,106,.9))';
    return c;
  };
  const travel = (dot, path, t, dur, ease = 'sine.inOut') => {
    const len = path.getTotalLength();
    const o = { p: 0 };
    const place = (p) => { const q = path.getPointAtLength(len * p); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); };
    place(0);
    tl.fromTo(o, { p: 0 }, { p: 1, duration: dur, ease, immediateRender: false, onUpdate: () => place(o.p) }, t);
  };
  // an expanding ring: scale and opacity are one function of progress (invisible before and after)
  const ripple = (el, t, dur, s0, s1, peak = 0.9) => {
    const o = { p: 0 };
    const set = (p) => { el.style.transform = `scale(${s0 + (s1 - s0) * (1 - Math.pow(1 - p, 3))})`; el.style.opacity = p <= 0 || p >= 1 ? 0 : String(peak * (p < 0.05 ? p / 0.05 : 1 - (p - 0.05) / 0.95)); };
    set(0);
    tl.fromTo(o, { p: 0 }, { p: 1, duration: dur, ease: 'none', immediateRender: false, onUpdate: () => set(o.p) }, t);
  };
  // gold corner brackets round a box
  const brackets = (parent, x, y, w, hh, t, { len = 46, gap = 18 } = {}) => {
    const g = svg(parent, 'brackets');
    const X0 = x - gap, Y0 = y - gap, X1 = x + w + gap, Y1 = y + hh + gap;
    [[X0, Y0 + len, X0, Y0, X0 + len, Y0], [X1 - len, Y0, X1, Y0, X1, Y0 + len], [X1, Y1 - len, X1, Y1, X1 - len, Y1], [X0 + len, Y1, X0, Y1, X0, Y1 - len]]
      .forEach(([a, b, c, d, e, f], i) => {
        const p = sv('path', { d: `M ${a} ${b} L ${c} ${d} L ${e} ${f}`, class: 'stroke', 'stroke-width': 2 }, g);
        stroke(p, t + i * 0.08, 0.9, 'expo.out');
      });
    return g;
  };
  const kickerEl = (parent, x, y, text, w) => {
    const k = at(parent, x, y, w, 'kicker');
    k.textContent = text;
    return k;
  };
  const chapterLabel = (key) => `${S.chapters[key].n} · ${S.chapters[key].ne}`;
  const lowerThird = (parent, x, y, { name, role }, t) => {
    const g = at(parent, x, y, null, 'lower');
    const r = h('div', { class: 'rule' }, g);
    const n = h('div', { class: 'nm' }, g, name);
    const ro = h('div', { class: 'rl' }, g, role);
    draw(r, t, 0.9);
    fadeUp(n, t + 0.2);
    fadeUp(ro, t + 0.4);
    return g;
  };
  const ghostLine = (parent, text, y, size, { a, b, dx = -0.35, id } = {}) => {
    const g = at(parent, 0, y, null, 'ghost', { fontSize: px(size), whiteSpace: 'nowrap' });
    if (id) g.setAttribute('data-om-id', id);
    g.textContent = text;
    F(g, { x: W * 0.05 }, { x: W * dx, duration: b - a, ease: 'none' }, a);
    return g;
  };

  // ---------- shots ----------
  const B = {};

  // Opening: the subject at frame 0 in low light; the light comes up and his name rises behind him.
  B.opening = (L, s) => {
    const T = s.titleAt, short = !!s.short;
    const bg = photo(L, 'image4.jpeg', 0, 0, W, H, { focus: [0.5, 0.4] });
    bg.d.style.filter = 'blur(18px)';
    F(bg.img, { scale: 1.32, x: 0 }, { scale: 1.04, x: P ? 0 : -50, duration: s.b, ease: 'power2.out' }, 0);
    fill(L, P ? 'linear-gradient(180deg, rgba(10,19,34,.82), rgba(10,19,34,.55) 50%, rgba(10,19,34,.9))'
      : 'radial-gradient(70% 90% at 68% 45%, rgba(16,28,48,.35), rgba(10,19,34,.9) 75%)');
    leak(L, 0, Math.min(s.b, 14), { x0: -0.3, x1: 0.8, y: P ? 0.3 : 0.25, peak: 0.55 });
    dust(L, 0, s.b, { n: P ? 22 : 26, seed: 11 });

    // the name, behind him
    const g = at(L, P ? 0 : 130, P ? 140 : 190, P ? W : null, '', { textAlign: P ? 'center' : 'left' });
    g.setAttribute('data-om-id', 'title');
    const lines = P ? ['प्रमेश्वर', 'प्रसाद', 'साह'] : ['प्रमेश्वर', 'प्रसाद साह'];
    const nameSpans = [];
    lines.forEach((ln) => {
      const row = h('div', { class: 'serif mega' }, g);
      row.style.fontSize = px(P ? 184 : 252);
      nameSpans.push(...words(row, ln, 'gold'));
    });
    F(g, { x: 0 }, { x: P ? 0 : 36, duration: s.b - T, ease: 'none' }, T);

    // him
    const c = P ? cutout(L, 'image4.jpeg', { cx: W * 0.5, top: H * 0.425, hh: H * 0.68, id: 'title-subject' })
      : cutout(L, 'image4.jpeg', { cx: W * 0.7, top: H * 0.1, hh: H * 1.02, id: 'title-subject' });
    F(c.d, { scale: 1.16, y: 70, x: P ? 0 : 40 }, { scale: 1.0, y: 0, x: P ? 0 : -24, duration: s.b, ease: 'power2.out' }, 0);
    dust(L, 0, s.b, { n: 7, seed: 12, near: true });

    // place, then the subtitle in front
    const place = kickerEl(L, P ? 80 : 140, P ? 120 : 110, S.text.place.ne);
    place.setAttribute('data-om-id', 'place-label');
    const sub = at(L, P ? 80 : 140, P ? H - 520 : 800, P ? W - 160 : 760, '', { textAlign: P ? 'center' : 'left' });
    const rule = h('div', { class: 'rule', style: { width: '180px', margin: P ? '0 auto 28px' : '0 0 28px', transformOrigin: P ? '50% 50%' : '0 50%' } }, sub);
    const st = h('div', { class: 'serif', style: { fontSize: px(P ? 44 : 40), lineHeight: 1.45, color: 'color-mix(in srgb, var(--paper) 90%, transparent)' } }, sub, S.text.titleSub.ne);
    const en = h('div', { class: 'latin-caps', style: { marginTop: '20px' } }, sub, S.subject.en);

    if (!short) {
      F(c.d, { filter: 'brightness(0.32)' }, { filter: 'brightness(1)', duration: 3.2, ease: 'sine.inOut' }, T - 2.4);
      fadeUp(place, 0.8);
      fadeOut(place, T - 1.4, 0.8);
    } else {
      gsap.set(place, { opacity: 0 });
    }
    streak(L, T + 0.5, (P ? 140 : 190) + (P ? 96 : 134));
    riseIn(nameSpans, T + 0.55, { stagger: 0.16, dur: 1.6 });
    OM.sfx('reverse', T + 0.9, { gain: 0.28 });
    shine(nameSpans, T + 1.9, 2.4);
    draw(rule, T + 1.5, 1.2);
    fadeUp(st, T + 1.9, { dur: 1.2 });
    fadeUp(en, T + 2.4, { dur: 1.2 });
    if (short) {
      // teaser: the title gives way to the place before the captions start
      fadeOut(g, 6.6, 0.8);
      fadeOut(sub, 6.6, 0.8);
      fadeUp(place, 7.2);
    }
  };

  // Feature: the subject in front of a slow river of type, a heading beside him.
  B.feature = (L, s) => {
    const left = s.side === 'left';
    drift(blurbg(L, s.img, 0.75), s, left ? 40 : -40);
    fill(L, 'linear-gradient(180deg, rgba(10,19,34,.55), rgba(10,19,34,.85))');
    leak(L, s.a, s.b, { x0: left ? 0.7 : -0.3, x1: left ? 0.1 : 0.5, y: 0.3, peak: 0.35 });
    ghostLine(L, (s.ghost + '   ·   ').repeat(3), P ? H * 0.4 : -20, P ? 230 : 250, { a: s.a, b: s.b, dx: left ? -0.15 : -0.45, id: s.id + '-ghost' });
    const c = P ? cutout(L, s.img, { cx: W * 0.5, top: H * 0.27, hh: H * 0.8, id: s.id + '-subject' })
      : cutout(L, s.img, { cx: left ? W * 0.3 : W * 0.72, top: H * 0.08, hh: H * 1.04, id: s.id + '-subject' });
    F(c.d, { x: left ? -30 : 30, scale: 1.0 }, { x: 0, scale: 1.05, duration: s.b - s.a, ease: 'none' }, s.a);
    dust(L, s.a, s.b, { n: 5, seed: 31, near: true });
    if (P) fill(L, 'linear-gradient(0deg, rgba(8,14,26,.92) 0%, rgba(8,14,26,0) 40%)');
    const tx = P ? 80 : left ? W - 140 - 760 : 140, tw = P ? 920 : 760, ty = P ? 140 : 330;
    const kicker = S.chapters[s.kicker] ? chapterLabel(s.kicker) : s.kicker;
    const k = kickerEl(L, tx, ty, kicker, tw);
    const head = at(L, tx, ty + (P ? 60 : 62), tw, 'serif', { fontSize: px(P ? 62 : 66), fontWeight: 500, lineHeight: 1.36 });
    head.setAttribute('data-om-id', s.id + '-heading');
    const hw = words(head, s.heading);
    fadeUp(k, s.t + 0.2);
    riseIn(hw, s.t + 0.35, { stagger: 0.07 });
    if (s.lower) lowerThird(L, P ? 80 : tx, P ? 1170 : 650, s.lower, s.t + s.lower.at);
  };

  // Three strands: the shape of the journey, as ribbons of light.
  B.strands = (L, s) => {
    drift(blurbg(L, 'image2.jpeg', 0.4), s);
    fill(L, 'radial-gradient(80% 70% at 50% 50%, rgba(22,37,61,.55), rgba(10,19,34,.92))');
    dust(L, s.a, s.b, { n: 18, seed: 41 });
    const world = h('div', { class: 'fill' }, L);
    const g = svg(world, 'strands');
    const ys = P ? [H * 0.32, H * 0.43, H * 0.54] : [H * 0.32, H * 0.5, H * 0.68];
    const mains = [];
    const chips = [];
    ys.forEach((y, i) => {
      const d = (o) => `M -60 ${y + o} C ${W * 0.3} ${y - 80 + i * 22 + o}, ${W * 0.62} ${y + 80 - i * 26 + o}, ${W + 60} ${y - 26 + i * 12 + o}`;
      [[10, 0.18, 1], [-8, 0.28, 1], [0, 1, P ? 2.6 : 2.4]].forEach(([o, op, sw], j) => {
        const p = sv('path', { class: 'stroke' + (j === 2 ? ' glow' : ''), 'stroke-width': sw, opacity: op, d: d(o) }, g);
        stroke(p, s.t + 0.3 + i * 0.45 + j * 0.12, 2.6);
        if (j === 2) mains.push(p);
      });
      const chip = at(L, P ? 80 : 140, y - (P ? 96 : 92), null, 'chip');
      chip.textContent = S.strands[i];
      chip.setAttribute('data-om-id', 'strand-' + i);
      chips.push(chip);
      F(chip, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out' }, s.t + 0.9 + i * 0.45);
      for (let k = 0; k < 2; k++) {
        const dot = glowDot(g, P ? 6 : 5);
        F(dot, { opacity: 0 }, { opacity: 1, duration: 0.4 }, s.t + 1.2 + i * 0.4 + k * 2.6);
        travel(dot, mains[i], s.t + 1.2 + i * 0.4 + k * 2.6, 5.2, 'none');
        fadeOut(dot, s.t + 1.2 + i * 0.4 + k * 2.6 + 4.8, 0.4);
      }
    });
    // the first strand leads into the business chapter: it brightens, the camera moves into it
    const e = s.t + 7.0;
    [1, 2].forEach((i) => {
      F(chips[i], { opacity: 1 }, { opacity: 0.25, duration: 1.2 }, e, false);
      F(mains[i], { opacity: 1 }, { opacity: 0.25, duration: 1.2 }, e, false);
    });
    F(mains[0], { strokeWidth: P ? 2.6 : 2.4 }, { strokeWidth: P ? 5 : 4.5, duration: 1.2 }, e, false);
    F(chips[0], { backgroundColor: 'rgba(16,28,48,.6)', color: '#F5F2EC' }, { backgroundColor: 'rgba(198,165,106,.95)', color: '#101C30', duration: 0.8 }, e, false);
    world.style.transformOrigin = `${P ? 260 : 320}px ${ys[0]}px`;
    F(world, { scale: 1 }, { scale: 1.12, duration: s.b - e, ease: 'power2.in' }, e);
  };

  // Chapter card: the numeral lands from the camera, the title rises on the gold thread.
  B.chapter = (L, s) => {
    const c = S.chapters[s.chapter];
    if (s.bg) drift(blurbg(L, s.bg, 0.85), s, -60);
    fill(L, s.bg ? 'linear-gradient(90deg, rgba(10,19,34,.95) 0%, rgba(10,19,34,.7) 60%, rgba(10,19,34,.45) 100%)'
      : 'radial-gradient(90% 80% at 70% 40%, #182844 0%, var(--navy) 60%, var(--deep) 100%)');
    if (s.bg && CUTS[s.bg]) {
      const cc = P ? cutout(L, s.bg, { cx: W * 0.62, top: H * 0.06, hh: H * 0.6, id: s.id + '-subject', cls: 'dim' })
        : cutout(L, s.bg, { cx: W * 0.8, top: H * 0.1, hh: H * 1.0, id: s.id + '-subject', cls: 'dim' });
      F(cc.d, { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: s.b - s.a, ease: 'power2.out' }, s.a);
    }
    leak(L, s.a, s.b, { x0: -0.5, x1: 0.6, y: 0.4, peak: 0.4 });
    const num = at(L, P ? 40 : W - 140 - 760, P ? 160 : 40, null, 'ch-num gold');
    num.textContent = c.n;
    F(num, { scale: 3.2, opacity: 0, x: 0 }, { scale: 1, opacity: 0.16, duration: 2.4, ease: 'expo.out' }, s.a);
    F(num, { x: 0 }, { x: -40, duration: s.b - s.a - 2.4, ease: 'none' }, s.a + 2.4, false);
    const g = at(L, P ? 80 : 140, P ? 820 : 380, P ? 920 : 1300);
    g.setAttribute('data-om-id', s.id);
    const small = h('div', { class: 'ch-small', style: { display: 'flex', alignItems: 'center', gap: '20px' } }, g, `<span>${c.n}</span>`);
    const rule = h('div', { class: 'rule', style: { width: '120px' } }, small);
    const title = h('div', { class: 'ch-title', style: { marginTop: '18px' } }, g);
    const tw = words(title, c.ne);
    const thread = h('div', { class: 'rule thread', style: { width: px(P ? 920 : 1000), marginTop: '6px' } }, g);
    const sub = h('div', { class: 'ch-sub', style: { marginTop: '24px' } }, g, c.sub);
    fadeUp(small, s.t + 0.1);
    draw(rule, s.t + 0.15, 1.2);
    riseIn(tw, s.t + 0.3, { stagger: 0.12, dur: 1.4 });
    streak(L, s.t + 0.55, (P ? 820 : 380) + 150);
    draw(thread, s.t + 0.6, 1.6);
    fadeUp(sub, s.t + 1.1, { dur: 1.1 });
  };

  // A place: Sunwarshi–9, Reniya Bazaar. A grid plane in perspective with a beacon of light (not a map).
  B.place = (L, s) => {
    fill(L, 'linear-gradient(180deg, #08111f 0%, #0e1a2e 45%, #142440 100%)');
    const cx = P ? W * 0.5 : W * 0.68, cy = P ? H * 0.32 : H * 0.62;
    const persp = h('div', { class: 'fill', style: { perspective: px(P ? 1100 : 1200), perspectiveOrigin: `${cx}px ${cy - (P ? 380 : 300)}px` } }, L);
    const PW = W * 3.2;
    const plane = h('div', { class: 'abs plane', style: { left: px(cx - PW / 2), top: px(cy - PW / 2), width: px(PW), height: px(PW) } }, persp);
    plane.setAttribute('data-om-id', 'place-plane');
    F(plane, { rotationX: 70, backgroundPosition: '0px 0px', rotationZ: -6 }, { rotationX: 70, backgroundPosition: '0px 360px', rotationZ: 4, duration: s.b - s.a, ease: 'none' }, s.a);
    const rg = svg(plane, 'place-rings', PW, PW);
    [90, 200, 340, 520].forEach((r, i) => {
      const ring = sv('circle', { cx: PW / 2, cy: PW / 2, r, class: 'stroke', 'stroke-width': 3, opacity: 0.8 - i * 0.15 }, rg);
      ring.style.transformOrigin = `${PW / 2}px ${PW / 2}px`;
      F(ring, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 0.8 - i * 0.15, duration: 2.4, ease: 'expo.out' }, s.t + 0.5 + i * 0.22);
    });
    for (let k = 0; k < 3; k++) {
      const pulse = sv('circle', { cx: PW / 2, cy: PW / 2, r: 60, class: 'stroke', 'stroke-width': 4 }, rg);
      pulse.style.transformOrigin = `${PW / 2}px ${PW / 2}px`;
      ripple(pulse, s.t + 1.4 + k * 3.2, 3.2, 0.5, 9, 0.9);
    }
    fill(L, 'linear-gradient(180deg, #08111f 0%, rgba(8,17,31,.85) 22%, rgba(8,17,31,0) 48%)');
    // the beacon
    const beamH = P ? 520 : 460;
    const beam = h('div', { class: 'abs beam', style: { left: px(cx - 3), top: px(cy - beamH), width: '6px', height: px(beamH) } }, L);
    F(beam, { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 1.4, ease: 'expo.out' }, s.t + 0.6);
    const pin = h('div', { class: 'abs pin', style: { left: px(cx - 11), top: px(cy - 11) } }, L);
    F(pin, { scale: 0 }, { scale: 1, duration: 0.8, ease: 'back.out(2.2)' }, s.t + 0.5);
    dust(L, s.a, s.b, { n: 16, seed: 51 });
    const tx = P ? 80 : 140, ty = P ? 1040 : 300;
    if (s.kicker) fadeUp(kickerEl(L, tx, P ? 120 : 110, chapterLabel(s.kicker)), s.t + 0.2);
    const k = kickerEl(L, tx, ty, 'मोरङ, नेपाल');
    const big = at(L, tx, ty + 54, null, 'serif', { fontSize: px(P ? 136 : 150), fontWeight: 600, lineHeight: 1.22, whiteSpace: 'nowrap' });
    big.setAttribute('data-om-id', 'place-name');
    const bw = words(big, 'सुनवर्षी–९', 'gold');
    const small = at(L, tx, ty + (P ? 250 : 270), null, 'serif', { fontSize: px(P ? 58 : 60), fontWeight: 400, color: 'color-mix(in srgb, var(--paper) 86%, transparent)' });
    small.textContent = 'रेनिया बजार क्षेत्र';
    fadeUp(k, s.t + 0.3);
    riseIn(bw, s.t + 0.45, { dur: 1.4 });
    shine(bw, s.t + 1.4, 2.2);
    streak(L, s.t + 0.7, ty + (P ? 140 : 150));
    fadeUp(small, s.t + 1.1);
  };

  // Business keywords beside the subject; the newest keyword grows large behind him.
  B.keywords = (L, s) => {
    drift(blurbg(L, s.img, 0.7), s, 40);
    fill(L, 'linear-gradient(180deg, rgba(10,19,34,.6), rgba(10,19,34,.88))');
    const ghosts = S.businessItems.map((t) => {
      const g = at(L, P ? 60 : W * 0.38, P ? H * 0.06 : H * 0.18, null, 'ghost', { fontSize: px(P ? 170 : 200), whiteSpace: 'nowrap' });
      g.textContent = t;
      return g;
    });
    const c = P ? cutout(L, s.img, { cx: W * 0.52, top: H * 0.06, hh: H * 0.56, id: s.id + '-subject' })
      : cutout(L, s.img, { cx: W * 0.74, top: H * 0.1, hh: H * 1.0, id: s.id + '-subject' });
    F(c.d, { scale: 1.06, x: 20 }, { scale: 1.0, x: 0, duration: s.b - s.a, ease: 'none' }, s.a);
    if (P) fill(L, 'linear-gradient(0deg, rgba(8,14,26,.96) 0%, rgba(8,14,26,.9) 38%, rgba(8,14,26,0) 55%)');
    else fill(L, 'linear-gradient(90deg, rgba(8,14,26,.9) 0%, rgba(8,14,26,.55) 45%, rgba(8,14,26,0) 62%)');
    const tx = P ? 80 : 140, tw = P ? 920 : 820, ty = P ? 820 : 190;
    fadeUp(kickerEl(L, tx, ty, S.chapters.business.ne, tw), s.t + 0.2);
    const list = at(L, tx, ty + 66, tw);
    list.setAttribute('data-om-id', 'business-keywords');
    S.businessItems.forEach((t, i) => {
      const row = h('div', { class: 'kw-row', style: { position: 'relative', borderTop: 'none' } }, list);
      const line = h('div', { class: 'rule', style: { position: 'absolute', left: 0, right: 0, top: 0, height: '1px', opacity: 0.45 } }, row);
      const n = h('span', { class: 'n' }, row, '१२३४'[i]);
      const kw = h('span', { class: 'k' }, row, t);
      const t0 = s.t + 0.6 + i * 1.15;
      draw(line, t0, 1.0);
      fadeUp(n, t0 + 0.15);
      F(kw, { opacity: 0, x: -24, color: '#C6A56A' }, { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out' }, t0 + 0.2);
      if (i < 3) F(kw, { color: '#C6A56A' }, { color: '#F5F2EC', duration: 0.5 }, t0 + 1.15, false);
      F(ghosts[i], { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.9, ease: 'power2.out' }, t0 + 0.1);
      if (i < 3) fadeOut(ghosts[i], t0 + 1.1, 0.6);
    });
  };

  // Footage: the night of the relief, in a framed archival window that turns slowly in space.
  B.clip = (L, s) => {
    drift(blurbg(L, 'relief-scene.jpeg', 0.8), s);
    fill(L, 'radial-gradient(80% 80% at 50% 45%, rgba(16,28,48,.35), rgba(8,14,26,.92))');
    leak(L, s.a, s.b, { x0: 0.8, x1: -0.2, y: 0.2, peak: 0.25, hue: 'cool' });
    const fw = P ? W - 80 : 1240, fh = Math.round(fw * 478 / 848);
    const fxp = (W - fw) / 2, fy = P ? 560 : 140;
    const persp = h('div', { class: 'fill', style: { perspective: '1800px' } }, L);
    const fr = box(persp, fxp, fy, fw, fh, 'ph footage');
    fr.setAttribute('data-om-id', s.id);
    F(fr, { rotationY: P ? -10 : -12, rotationX: 4, scale: 0.94 }, { rotationY: P ? 6 : 8, rotationX: -2, scale: 1.0, duration: s.b - s.a, ease: 'sine.inOut' }, s.a);
    const v = h('video', {
      id: 'v-' + s.id, src: M(s.src), muted: '', playsinline: '', preload: 'auto',
      'data-start': s.a.toFixed(3), 'data-duration': (s.b - s.a).toFixed(3), 'data-media-start': String(s.from),
    }, fr);
    v.muted = true;
    fill(fr, 'linear-gradient(0deg, rgba(6,11,20,.8) 0%, transparent 36%)');
    const br = brackets(fr, 0, 0, fw, fh, s.t + 0.2, { gap: -2, len: 54 });
    br.setAttribute('viewBox', `0 0 ${fw} ${fh}`);
    const tag = h('div', { class: 'abs tag', style: { left: '28px', top: '26px' } }, fr, 'मूल भिडियो');
    fadeUp(tag, s.t + 0.5);
    if (s.kicker) fadeUp(kickerEl(L, P ? 80 : 140, P ? 420 : 58, chapterLabel(s.kicker)), s.t + 0.2);
    if (s.lower) lowerThird(L, P ? 80 : fxp + 50, P ? fy + fh + 60 : fy + fh - 170, s.lower, s.t + s.lower.at);
  };

  // The relief: what was handed over (from the client's own record), as cards turning into place.
  B.relief = (L, s) => {
    fill(L, 'linear-gradient(180deg, var(--navy), var(--deep))');
    leak(L, s.a, s.b, { x0: -0.3, x1: 0.5, y: 0.7, peak: 0.3 });
    const pw = P ? 920 : 780, phh = Math.round(pw * 899 / 1599);
    const px0 = P ? 80 : 140, py0 = P ? 160 : 250;
    const pic = photo(L, s.img, px0, py0, pw, phh, { focus: [0.62, 0.45], id: 'relief-photo' });
    kenburns(pic.img, s.a, s.b, { s0: 1.0, s1: 1.16 });
    reveal(pic.d, s.t + 0.1, 1.2, 'inset(0% 100% 0% 0%)');
    brackets(L, px0, py0, pw, phh, s.t + 0.5);
    const cx = P ? 80 : 1010, cw = P ? 920 : 770, cy = P ? py0 + phh + 56 : 200;
    const head = at(L, cx, cy, cw, 'rl-head');
    head.textContent = 'प्रभावित परिवारलाई हस्तान्तरण गरिएको राहत सामग्री';
    fadeUp(head, s.t + 0.3);
    const grid = at(L, cx, cy + (P ? 126 : 140), cw, 'rl-grid cards', { perspective: '900px' });
    grid.setAttribute('data-om-id', 'relief-items');
    S.reliefItems.forEach(([item, qty], i) => {
      const c = h('div', { class: 'rl-card' }, grid);
      h('span', { class: 'i' }, c, item);
      h('span', { class: 'q' }, c, qty);
      F(c, { rotationX: -88, opacity: 0, y: 18 }, { rotationX: 0, opacity: 1, y: 0, duration: 1.0, ease: 'expo.out' }, s.t + 0.8 + i * 0.13);
    });
  };

  // A still from the night: focus pulls in, a ring finds him, a callout names him.
  B.photo = (L, s) => {
    const [fxr, fyr] = s.face;
    let frame, cw, ch;
    if (P) {
      drift(blurbg(L, s.img, 0.8), s);
      fill(L, 'rgba(8,14,26,.5)');
      cw = W; ch = Math.round(W * 899 / 1599);
      frame = box(L, 0, 360, cw, ch, 'ph');
    } else {
      cw = W; ch = H;
      frame = box(L, 0, 0, W, H, 'ph');
    }
    frame.setAttribute('data-om-id', s.id + '-photo');
    const cam = h('div', { class: 'fill', style: { transformOrigin: `${fxr * 100}% ${fyr * 100}%` } }, frame);
    const img = h('img', { src: M(s.img), alt: '', style: { objectPosition: '50% 50%' } }, cam);
    F(cam, { scale: 1.0 }, { scale: 1.2, duration: s.b - s.a, ease: 'none' }, s.a);
    F(img, { filter: 'saturate(.8) contrast(1.06) brightness(.96) sepia(.07) blur(16px)' }, { filter: 'saturate(.8) contrast(1.06) brightness(1.02) sepia(.07) blur(0px)', duration: 1.6, ease: 'power2.inOut' }, s.t + 0.1);
    const g = svg(cam, 'callout', cw, ch);
    const X = fxr * cw, Y = fyr * ch, R = P ? 70 : 95;
    const ring = sv('circle', { cx: X, cy: Y, r: R, class: 'stroke glow', 'stroke-width': 2.5, transform: `rotate(-90 ${X} ${Y})` }, g);
    stroke(ring, s.t + 1.6, 1.2, 'expo.inOut');
    const ex = P ? X : X + R * 0.7, ey = P ? Y + R : Y + R * 0.7;
    const lx = P ? X : X + R + 170, ly = P ? Y + R + 150 : Y + R + 120;
    const lead = sv('path', { d: P ? `M ${ex} ${ey} L ${lx} ${ly}` : `M ${ex} ${ey} L ${lx} ${ly} L ${lx + 300} ${ly}`, class: 'stroke', 'stroke-width': 1.6 }, g);
    stroke(lead, s.t + 2.4, 0.9, 'power2.inOut');
    const lab = h('div', { class: 'abs callout', style: P ? { left: px(lx - 300), top: px(ly + 12), width: '600px', textAlign: 'center' } : { left: px(lx + 4), top: px(ly - 64) } }, cam);
    h('div', { class: 'nm' }, lab, S.subject.ne);
    h('div', { class: 'rl' }, lab, 'रंगेली–८');
    fadeUp(lab, s.t + 2.9);
  };

  // Development: an illustration (clearly labelled) of power lines reaching a settlement, current running.
  B.illustration = (L, s) => {
    const hy = P ? H * 0.42 : H * 0.6;
    const hp = Math.round(hy / H * 100);
    fill(L, `linear-gradient(180deg, #070f1c 0%, #101c33 ${hp - 14}%, #1e2c42 ${hp}%, #0b1527 ${hp + 0.2}%, #060d18 100%)`);
    const vp = [P ? W * 0.7 : W * 0.66, hy];
    const glow = fill(L, `radial-gradient(${P ? 70 : 45}% ${P ? 16 : 28}% at ${vp[0] / W * 100}% ${hy / H * 100}%, rgba(198,165,106,.32), transparent 70%)`);
    F(glow, { opacity: 0.25 }, { opacity: 1, duration: s.b - s.a, ease: 'sine.inOut' }, s.a);
    const g = svg(L, 'power-lines');
    const world = sv('g', {}, g);
    world.style.transformOrigin = `${vp[0]}px ${vp[1]}px`;
    F(world, { scale: 1 }, { scale: 1.1, duration: s.b - s.a, ease: 'none' }, s.a);
    const r = OM.random(21);
    for (let i = 0; i < 60; i++) {
      const st = sv('circle', { cx: r() * W, cy: r() * hy * 0.85, r: 0.6 + r() * 1.2, fill: '#F5F2EC' }, world);
      F(st, { opacity: 0 }, { opacity: 0.15 + r() * 0.45, duration: 2, ease: 'sine.inOut' }, s.a + r() * 2);
    }
    sv('line', { x1: 0, y1: hy, x2: W, y2: hy, class: 'stroke', 'stroke-width': 1, opacity: 0.4 }, world);
    [[-0.1 * W, H], [P ? 0.55 * W : 0.42 * W, H]].forEach(([x, y]) => {
      stroke(sv('path', { d: `M ${x} ${y} L ${vp[0]} ${vp[1]}`, class: 'stroke', 'stroke-width': 1, opacity: 0.25 }, world), s.t + 0.2, 2.2);
    });
    const x0 = P ? W * 0.14 : W * 0.1, y0 = P ? H * 0.7 : H * 0.98, h0 = P ? H * 0.36 : H * 0.62, w0 = P ? 200 : 240;
    const poles = [];
    for (let i = 0; i < 8; i++) {
      const k = Math.pow(0.66, i);
      const bx = vp[0] + (x0 - vp[0]) * k, by = vp[1] + (y0 - vp[1]) * k, ht = h0 * k, cw = w0 * k;
      poles.push({ bx, top: by - ht, cw, k });
      const p = sv('path', { d: `M ${bx} ${by} L ${bx} ${by - ht} M ${bx - cw / 2} ${by - ht + 14 * k} L ${bx + cw / 2} ${by - ht + 14 * k}`, class: 'stroke', 'stroke-width': Math.max(1, 3.2 * k), opacity: 0.9 }, world);
      stroke(p, s.t + 0.4 + i * 0.25, 0.9, 'power2.out');
    }
    const wires = ['', '', ''];
    for (let i = 0; i < poles.length - 1; i++) {
      const a = poles[i], b = poles[i + 1];
      [-0.5, 0, 0.5].forEach((f, j) => {
        const ax = a.bx + f * a.cw, ay = a.top + 14 * a.k, bx = b.bx + f * b.cw, by = b.top + 14 * b.k;
        const q = `Q ${(ax + bx) / 2} ${(ay + by) / 2 + 60 * a.k} ${bx} ${by} `;
        wires[j] += (i === 0 ? `M ${ax} ${ay} ` : '') + q;
        const p = sv('path', { d: `M ${ax} ${ay} ${q}`, class: 'stroke', 'stroke-width': Math.max(0.8, 1.6 * a.k), opacity: 0.6 }, world);
        stroke(p, s.t + 1.2 + i * 0.26 + j * 0.06, 1.0, 'power1.inOut');
      });
    }
    // current: pulses of light running along the wires toward the settlement
    wires.forEach((d, j) => {
      const path = sv('path', { d, fill: 'none', stroke: 'none' }, world);
      for (let k = 0; k < 3; k++) {
        const dot = glowDot(world, 4);
        const t0 = s.t + 3.0 + k * 1.7 + j * 0.35;
        F(dot, { opacity: 0 }, { opacity: 1, duration: 0.2 }, t0);
        travel(dot, path, t0, 2.6, 'power1.in');
        fadeOut(dot, t0 + 2.4, 0.2);
      }
    });
    for (let i = 0; i < 30; i++) {
      const x = vp[0] + (r() - 0.35) * (P ? W * 0.9 : W * 0.5), y = hy - 2 - r() * 10;
      const c = sv('circle', { cx: x, cy: y, r: 1.6 + r() * 2.4, fill: '#f6deaa' }, world);
      c.style.filter = 'drop-shadow(0 0 6px rgba(246,222,170,1)) drop-shadow(0 0 14px rgba(198,165,106,.8))';
      F(c, { opacity: 0 }, { opacity: 0.6 + r() * 0.4, duration: 0.4, ease: 'power1.out' }, s.t + 4.4 + r() * 3.4);
    }
    const tag = h('div', { class: 'abs tag', style: { right: px(P ? 80 : 140), top: px(P ? 120 : 110) } }, L, S.text.illustration);
    tag.setAttribute('data-om-id', 'illustration-tag');
    fadeUp(tag, s.t + 0.5);
    if (s.kicker) fadeUp(kickerEl(L, P ? 80 : 140, P ? 120 : 110, chapterLabel(s.kicker)), s.t + 0.3);
  };

  // Identify → discuss → collaborate: an energy pulse runs through the three steps.
  B.steps = (L, s) => {
    fill(L, 'radial-gradient(80% 70% at 50% 40%, #16253d 0%, var(--navy) 65%, var(--deep) 100%)');
    leak(L, s.a, s.b, { x0: -0.2, x1: 0.7, y: 0.4, peak: 0.3 });
    fadeUp(kickerEl(L, P ? 80 : 140, P ? 120 : 110, S.chapters.development.ne), s.t + 0.2);
    const pts = P ? [0, 1, 2].map((i) => [170, 440 + i * 300]) : [0, 1, 2].map((i) => [W * (0.2 + i * 0.3), H * 0.4]);
    const g = svg(L, 'steps-line');
    const ln = sv('path', { d: `M ${pts[0][0]} ${pts[0][1]} L ${pts[2][0]} ${pts[2][1]}`, class: 'stroke', 'stroke-width': 1.6, opacity: 0.5 }, g);
    stroke(ln, s.t + 0.3, 3.0, 'power1.inOut');
    const pulse = glowDot(g, 7);
    F(pulse, { opacity: 0 }, { opacity: 1, duration: 0.3 }, s.t + 0.5);
    travel(pulse, ln, s.t + 0.5, 2.9, 'power1.inOut');
    S.steps.forEach(([a, b], i) => {
      const [x, y] = pts[i];
      const t0 = s.t + 0.5 + i * 1.35;
      const burst = sv('circle', { cx: x, cy: y, r: 48, class: 'stroke', 'stroke-width': 2 }, g);
      burst.style.transformOrigin = `${x}px ${y}px`;
      ripple(burst, t0, 1.4, 1, 2.4, 0.9);
      const st = at(L, P ? x - 48 : x - 240, y - 48, P ? 820 : 480, 'step', { display: 'flex', flexDirection: P ? 'row' : 'column', alignItems: 'center', gap: P ? '40px' : '26px', textAlign: P ? 'left' : 'center' });
      st.setAttribute('data-om-id', 'step-' + i);
      const dot = h('div', { class: 'dot' }, st, '१२३'[i]);
      const lab = h('div', {}, st);
      h('div', { class: 's1' }, lab, a);
      h('div', { class: 's2' }, lab, b);
      F(dot, { scale: 0.4, opacity: 0, backgroundColor: 'rgba(198,165,106,1)', color: '#101C30' }, { scale: 1, opacity: 1, duration: 0.9, ease: 'back.out(1.8)' }, t0);
      fadeUp(lab.children, t0 + 0.2, { y: 16 });
    });
  };

  // A gallery of portraits in space; the camera tracks along it.
  B.gallery = (L, s) => {
    fill(L, 'radial-gradient(90% 80% at 50% 45%, #15243b 0%, var(--navy) 55%, var(--deep) 100%)');
    leak(L, s.a, s.b, { x0: 0.8, x1: -0.3, y: 0.3, peak: 0.3 });
    const cw = P ? 560 : 430, chh = Math.round(cw * 4 / 3), sp = P ? 600 : 480;
    const persp = h('div', { class: 'fill', style: { perspective: '1500px' } }, L);
    const row = h('div', { class: 'abs', style: { left: px(W / 2), top: px(P ? 300 : (H - chh) / 2 - 40), width: '0px', height: px(chh), transformStyle: 'preserve-3d' } }, persp);
    row.setAttribute('data-om-id', 'gallery');
    const n = s.imgs.length;
    s.imgs.forEach((src, i) => {
      const o = i - (n - 1) / 2;
      const card = h('div', { class: 'abs card3d', style: { left: px(-cw / 2 + o * sp), top: 0, width: px(cw), height: px(chh) } }, row);
      const p = photo(card, src, 0, 0, cw, chh, { focus: [0.5, 0.3] });
      p.d.classList.add('hair');
      F(card, { opacity: 0, y: 80, rotationY: -o * 16, z: -Math.abs(o) * 160 }, { opacity: 1, y: 0, rotationY: -o * 16, z: -Math.abs(o) * 160, duration: 1.3, ease: 'expo.out' }, s.a + 0.3 + Math.abs(o) * 0.18);
    });
    F(row, { x: sp * 1.1, rotationY: 8 }, { x: -sp * 1.1, rotationY: -8, duration: s.b - s.a, ease: 'sine.inOut' }, s.a);
  };

  // The strands converge: what links them.
  B.converge = (L, s) => {
    fill(L, 'radial-gradient(80% 70% at 70% 50%, #15243b 0%, var(--navy) 60%, var(--deep) 100%)');
    dust(L, s.a, s.b, { n: 20, seed: 61 });
    const g = svg(L, 'converge');
    const C = P ? [W * 0.66, H * 0.4] : [W * 0.68, H * 0.47];
    const ys = P ? [H * 0.2, H * 0.3, H * 0.4] : [H * 0.24, H * 0.47, H * 0.7];
    const names = ['व्यापार', 'सामाजिक सेवा', 'राजनीतिक सहभागिता'];
    const wAt = s.t + (s.wordAt || 7.6);
    ys.forEach((y, i) => {
      [[8, 0.2, 1], [0, 1, P ? 2.6 : 2.4]].forEach(([o, op, sw], j) => {
        const p = sv('path', { class: 'stroke' + (j ? ' glow' : ''), 'stroke-width': sw, opacity: op, d: `M -40 ${y + o} C ${W * 0.3} ${y + o}, ${C[0] - W * 0.22} ${C[1]}, ${C[0]} ${C[1]}` }, g);
        stroke(p, s.a + 0.2 + i * 0.3 + j * 0.1, 3.0);
      });
      const lb = at(L, P ? 60 : 140, y + (y > C[1] ? 24 : -(P ? 92 : 86)), null, 'chip');
      lb.textContent = names[i];
      F(lb, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out' }, s.a + 0.6 + i * 0.3);
      fadeOut(lb, Math.max(wAt + 1.6, s.a + 2.4), 1.0, 1);
    });
    const meet = s.a + 3.4;
    OM.sfx('reverse', meet, { gain: 0.22 });
    const flash = h('div', { class: 'abs flash', style: { left: px(C[0] - 300), top: px(C[1] - 300), width: '600px', height: '600px' } }, L);
    F(flash, { scale: 0.1, opacity: 0 }, { scale: 1.6, opacity: 0.9, duration: 0.6, ease: 'expo.out' }, meet);
    fadeOut(flash, meet + 0.6, 1.6, 0.9);
    streak(L, meet + 0.05, C[1]);
    const ring = sv('circle', { cx: C[0], cy: C[1], r: 30, class: 'stroke', 'stroke-width': 1.5 }, g);
    ring.style.transformOrigin = `${C[0]}px ${C[1]}px`;
    ripple(ring, meet, 2.4, 0.2, 6, 0.9);
    const dot = glowDot(g, 10);
    dot.setAttribute('cx', C[0]); dot.setAttribute('cy', C[1]);
    dot.style.transformOrigin = `${C[0]}px ${C[1]}px`;
    F(dot, { scale: 0 }, { scale: 1, duration: 1, ease: 'back.out(2)' }, meet - 0.1);
    const out = sv('path', { class: 'stroke glow', 'stroke-width': P ? 4 : 3.6, d: `M ${C[0]} ${C[1]} C ${C[0] + 120} ${C[1]}, ${W - 100} ${C[1] - 30}, ${W + 60} ${C[1] - 40}` }, g);
    stroke(out, meet + 0.4, 2.4, 'power2.inOut');
    const word = at(L, P ? 60 : C[0] - 560, P ? C[1] + 120 : C[1] + 80, P ? W - 120 : 1120, 'serif', { fontSize: px(P ? 112 : 124), fontWeight: 600, textAlign: 'center', lineHeight: 1.3 });
    word.setAttribute('data-om-id', 'converge-word');
    const ww = words(word, 'समाज र समुदाय', 'gold');
    riseIn(ww, wAt, { stagger: 0.14, dur: 1.5 });
    shine(ww, wAt + 1.2, 2.2);
  };

  // The closing portrait: the subject, rim-lit, the gold thread passing behind him.
  B.portrait = (L, s) => {
    drift(blurbg(L, s.img, 0.75), s, 30);
    fill(L, 'radial-gradient(70% 80% at 50% 40%, rgba(16,28,48,.35), rgba(8,14,26,.92))');
    leak(L, s.a, s.b, { x0: -0.4, x1: 0.7, y: 0.3, peak: 0.45 });
    dust(L, s.a, s.b, { n: 20, seed: 71 });
    const g = svg(L, 'hero-thread');
    const ty = P ? H * 0.52 : H * 0.48;
    const th = sv('path', { class: 'stroke glow', 'stroke-width': 2.4, d: `M -40 ${ty + 40} C ${W * 0.3} ${ty - 30}, ${W * 0.7} ${ty + 50}, ${W + 40} ${ty - 20}` }, g);
    stroke(th, s.a + 0.4, 3.2);
    const c = P ? cutout(L, s.img, { cx: W * 0.5, top: H * 0.2, hh: H * 0.86, id: s.id + '-subject' })
      : cutout(L, s.img, { cx: W * 0.5, top: H * 0.1, hh: H * 1.0, id: s.id + '-subject' });
    F(c.d, { scale: 1.0, y: 20 }, { scale: 1.07, y: 0, duration: s.b - s.a, ease: 'none' }, s.a);
    dust(L, s.a, s.b, { n: 6, seed: 72, near: true });
  };

  // End card.
  B.endcard = (L, s) => {
    fill(L, 'radial-gradient(70% 60% at 50% 45%, #15243b 0%, var(--navy) 60%, var(--deep) 100%)');
    leak(L, s.a, s.b, { x0: -0.4, x1: 0.6, y: 0.45, peak: 0.35 });
    dust(L, s.a, s.b, { n: 18, seed: 5 });
    const top = P ? H * 0.35 : H * 0.29;
    const g = at(L, P ? 60 : 160, top, P ? W - 120 : W - 320, '', { textAlign: 'center' });
    g.setAttribute('data-om-id', 'end-title');
    const name = h('div', { class: 'serif', style: { fontWeight: 600, fontSize: px(P ? 104 : 122), lineHeight: 1.25, whiteSpace: 'nowrap' } }, g);
    const nw = words(name, S.subject.ne, 'gold');
    const rule = h('div', { class: 'rule', style: { width: '200px', margin: '34px auto 30px', transformOrigin: '50% 50%' } }, g);
    const sub = h('div', { class: 'serif', style: { fontSize: px(P ? 44 : 42), color: 'color-mix(in srgb, var(--paper) 88%, transparent)' } }, g, S.text.endSub.ne);
    const latin = h('div', { class: 'latin-caps', style: { marginTop: '26px' } }, g, S.subject.en);
    const bw = P ? W - 160 : 1300, bh = P ? 640 : 470;
    brackets(L, (W - bw) / 2, top - (P ? 120 : 90), bw, bh, s.t + 0.2, { len: 60 });
    riseIn(nw, s.t + 0.5, { stagger: 0.14, dur: 1.6 });
    OM.sfx('chime', s.t + 0.9, { gain: 0.22 });
    streak(L, s.t + 0.8, top + (P ? 66 : 78));
    shine(nw, s.t + 1.8, 2.4);
    draw(rule, s.t + 1.3, 1.2);
    fadeUp(sub, s.t + 1.7, { dur: 1.2 });
    fadeUp(latin, s.t + 2.2, { dur: 1.2 });
    const cr = at(L, 0, H - (P ? 360 : 190), W, '', { textAlign: 'center' });
    cr.setAttribute('data-om-id', 'credit');
    h('div', { style: { fontSize: px(P ? 26 : 22), color: 'color-mix(in srgb, var(--paper) 66%, transparent)', marginBottom: '10px' } }, cr, S.text.credit.ne);
    h('div', { class: 'latin-caps', style: { fontSize: px(P ? 25 : 21), color: 'var(--gold)' } }, cr, S.text.credit.en);
    fadeUp(cr, s.t + 3.0, { dur: 1.4, to: 0.95 });
  };

  // motion smear for fast moves: blur peaks mid-move and is exactly 0 outside it
  const smear = (els, t, dur, peak) => {
    const o = { p: 0 };
    const set = (p) => els.forEach((e) => { e.style.filter = p <= 0 || p >= 1 ? '' : `blur(${(peak * Math.pow(Math.sin(Math.PI * p), 3)).toFixed(2)}px)`; });
    tl.fromTo(o, { p: 0 }, { p: 1, duration: dur, ease: 'none', immediateRender: false, onUpdate: () => set(o.p) }, t);
  };
  // ---------- transitions ----------
  // fade: dissolve · wipe: the gold thread crosses the frame and the next shot is revealed behind it ·
  // push: the next shot slides in, the last one recedes · zoom: the next shot settles from slightly large
  const TR = { fade: 1.4, wipe: 1.3, push: 1.0, zoom: 1.2 };
  const enter = (L, s, prev) => {
    const x = s.x, a = s.a, kind = s.in;
    F(L, { autoAlpha: 0 }, { autoAlpha: 1, duration: kind === 'fade' ? x : kind === 'zoom' ? x * 0.7 : 0.01, ease: 'sine.inOut' }, a);
    if (kind === 'wipe') {
      F(L, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: x, ease: 'expo.inOut' }, a);
      const line = h('div', { class: 'wipe-line' }, fx);
      F(line, { x: -40, autoAlpha: 0 }, { x: W + 40, autoAlpha: 1, duration: x, ease: 'expo.inOut' }, a);
      F(line, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.15 }, a + x - 0.15, false);
      F(prev, { scale: 1, xPercent: 0 }, { scale: 1.05, xPercent: -4, duration: x, ease: 'expo.inOut' }, a, false);
      OM.sfx('whoosh', a + x * 0.45, { gain: 0.16 });
    } else if (kind === 'push') {
      F(L, { xPercent: 100 }, { xPercent: 0, duration: x, ease: 'expo.inOut' }, a);
      F(prev, { xPercent: 0 }, { xPercent: -35, duration: x, ease: 'expo.inOut' }, a, false);
      smear([L, prev], a, x, 9);
      OM.sfx('whoosh', a + x * 0.5, { gain: 0.13 });
    } else if (kind === 'zoom') {
      F(L, { scale: 1.16 }, { scale: 1, duration: x * 1.5, ease: 'expo.out' }, a);
      F(prev, { scale: 1 }, { scale: 0.94, duration: x, ease: 'power2.in' }, a, false);
    }
  };

  // ---------- assemble ----------
  const shots = CUT.shots;
  shots.forEach((s, i) => {
    s.in = i === 0 ? 'none' : s.in || 'fade';
    s.x = TR[s.in] || 0;
  });
  const layers = [];
  shots.forEach((s, i) => {
    const nx = shots[i + 1];
    s.a = i === 0 ? 0 : s.t - s.x / 2;
    s.b = nx ? nx.t + nx.x / 2 : END;
    const L = h('section', { class: 'shot shot-' + s.type, 'data-om-id': 'shot-' + s.id }, stage);
    layers.push(L);
    if (i === 0) gsap.set(L, { autoAlpha: 1 });
    else enter(L, s, layers[i - 1]);
    if (nx) {
      if (nx.in === 'fade') F(L, { autoAlpha: 1 }, { autoAlpha: 0, duration: nx.x, ease: 'sine.inOut' }, s.b - nx.x, false);
      else F(L, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.01 }, s.b - 0.01, false);
    }
    B[s.type](L, s);
  });

  // captions: the narration, word by word (whole words only)
  const capBox = root.querySelector('#captions');
  if (!V.subtitles) capBox.style.display = 'none';
  CUT.captions.forEach(([id, a, b]) => {
    const c = h('div', { class: 'cap', 'data-om-id': 'cap-' + id }, capBox);
    c.innerHTML = S.lines[id].ne.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
    const ws = c.querySelectorAll('.w');
    F(c, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, a);
    F(ws, { opacity: 0, y: 12, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.7, stagger: Math.min(0.07, 1.0 / ws.length), ease: 'power2.out' }, a);
    F(c, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, b - 0.45, false);
  });
  const scrim = root.querySelector('#capscrim');
  if (!V.subtitles) scrim.style.display = 'none';
  const endShot = shots.find((s) => s.type === 'endcard');
  if (endShot) F(scrim, { opacity: 1 }, { opacity: 0, duration: 1.2 }, endShot.a, false);

  // finishing: grain moves every frame (12 fps flicker, like film)
  const grain = root.querySelector('#grain');
  OM.clock(tl, (t) => {
    const f = Math.floor(t * 12);
    grain.style.transform = `translate(${(f * 137) % 64 - 32}px, ${(f * 251) % 64 - 32}px)`;
  }, END);

  // scenes (the music's sections) and length
  OM.music({ bpm: CUT.bpm });
  for (const [k, v] of Object.entries(CUT.scenes)) tl.addLabel('scene:' + k, v);
  tl.set({}, {}, END);

  window.__timelines['film'] = tl;
})();
