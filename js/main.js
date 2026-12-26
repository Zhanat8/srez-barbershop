/* Анимации интерфейса: GSAP + ScrollTrigger, прокрутка, пряди, форма. */
(() => {
  const root = document.documentElement;
  const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* прогресс секций читает 3D-сцена */
  const P = (window.SREZ = { hero: 0, cut: 0, tools: 0, jar: 0, mobile, reduce });

  if (!mobile && !reduce) {
    const lenis = new Lenis({ lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const el = $(a.getAttribute('href'));
      if (el) { e.preventDefault(); lenis.scrollTo(el); }
    }));
  }

  const track = (key, trigger, extra = {}) => ScrollTrigger.create({
    trigger, start: 'top top', end: 'bottom bottom',
    onUpdate: (s) => (P[key] = s.progress), ...extra,
  });
  track('hero', '#hero', { end: 'bottom top' });
  track('cut', '#cut');
  track('jar', '#jar');

  /* герой */
  if (!reduce) {
    const spread = [-60, -20, 20, 60];
    $$('.hero__title span').forEach((s, i) => gsap.to(s, {
      yPercent: i % 2 ? 45 : -45, x: mobile ? spread[i] / 4 : spread[i], ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true },
    }));
  }

  /* разрез: ножницы идут по линии, половины расходятся */
  const cut = $('.cut__stick'), cutSlot = $('.cut__slot');
  const tl = gsap.timeline({ scrollTrigger: { trigger: '#cut', start: 'top top', end: 'bottom bottom', scrub: 0.4, invalidateOnRefresh: true } });
  tl.fromTo(cutSlot, { x: () => -cutSlot.offsetWidth * 0.75 }, { x: () => cut.offsetWidth + 20, ease: 'none', duration: 1 })
    .fromTo('.cut__line', { clipPath: 'inset(-4px 0 -4px 0%)' }, { clipPath: 'inset(-4px 0 -4px 100%)', ease: 'none', duration: 1 }, 0)
    .to('.cut__half--top', { yPercent: -101, rotate: -3, ease: 'power3.inOut', duration: 0.8 }, 0.85)
    .to('.cut__half--bot', { yPercent: 101, rotate: 3, ease: 'power3.inOut', duration: 0.8 }, 0.85)
    .fromTo('.cut__word', { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, ease: 'power2.out', duration: 0.6 }, 1.05)
    .to({}, { duration: 0.25 });

  /* манифест по словам */
  const text = $('#words');
  text.innerHTML = text.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
  gsap.to('#words .w', { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: text, start: 'top 82%', end: 'bottom 55%', scrub: true } });

  /* бегущая строка */
  const mq = $('.marquee div');
  mq.innerHTML = mq.innerHTML.repeat(6);
  if (!reduce) {
    const run = gsap.to(mq, { xPercent: -50, ease: 'none', duration: 30, repeat: -1, paused: true });
    new IntersectionObserver(([e]) => (e.isIntersecting ? run.play() : run.pause())).observe(mq.parentNode);
  }

  /* инструменты: горизонтальная лента на компьютере */
  const bar = $('.tools__bar i');
  gsap.matchMedia().add('(min-width: 821px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)', () => {
    root.classList.add('is-h');
    const t = gsap.to('.tools__track', {
      xPercent: -75, ease: 'none',
      scrollTrigger: {
        trigger: '#tools', start: 'top top', end: 'bottom bottom', scrub: 0.5,
        onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; },
      },
    });
    return () => { root.classList.remove('is-h'); t.kill(); };
  });

  /* карточки ритуала: нижние слегка уменьшаются */
  if (!reduce) {
    const cards = $$('.cards li');
    cards.slice(0, -1).forEach((c, i) => gsap.to(c, {
      scale: 0.9 + i * 0.03, ease: 'none',
      scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 30%', scrub: true },
    }));
    $$('h2').filter((h) => !h.closest('.tool, .jar')).forEach((h) => gsap.from(h, {
      yPercent: 40, opacity: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: h, start: 'top 90%' },
    }));
    gsap.from('.list li', { x: -40, opacity: 0, stagger: 0.06, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '.list', start: 'top 80%' } });
    gsap.fromTo('.fact', { opacity: 0, x: -30 }, { opacity: 1, x: 0, stagger: 0.2, ease: 'none', scrollTrigger: { trigger: '#jar', start: 'top top', end: '60% bottom', scrub: true } });
  }

  /* шапка берёт цвет секции под ней */
  const top = $('.top');
  $$('main > section, footer').forEach((s) => {
    const tone = s.id === 'ritual' ? 'red' : s.classList.contains('light') || s.id === 'cut' ? 'light' : 'dark';
    ScrollTrigger.create({ trigger: s, start: 'top 34px', end: 'bottom 34px', refreshPriority: -1, onToggle: (st) => st.isActive && (top.dataset.tone = tone) });
  });

  /* пряди, которые можно стричь */
  const cv = $('#hairCanvas'), g = cv.getContext('2d'), out = $('#cutCm');
  let strands = [], groups = new Map(), falling = [], W = 0, H = 0, last = null, cm = 0, visible = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tones = ['#0c0b0a', '#1d130d', '#32201453', '#3b2416', '#14100d'];
  function grow() {
    const n = Math.round(Math.min(mobile ? 130 : 340, W / (mobile ? 2.8 : 3.2)));
    strands = Array.from({ length: n }, (_, i) => ({
      x: (i + 0.5) / n * W + rnd(-4, 4), len: H * rnd(0.68, 0.94), now: 0,
      ph: rnd(0, 6.28), bend: rnd(-18, 18), c: tones[i % tones.length], w: [1.2, 1.8, 2.6][i % 3],
    }));
    groups = new Map();
    for (const s of strands) { const k = `${s.c}|${s.w}`; groups.has(k) ? groups.get(k).push(s) : groups.set(k, [s]); }
    falling = []; cm = 0; out.textContent = 0;
  }
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.25);
    if (Math.abs(r.width - W) < 2 && Math.abs(r.height - H) < 2) return;
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); grow();
  }
  /* x пряди на глубине y */
  const xAt = (s, y, t) => {
    const k = Math.min(1, y / s.len);
    return s.x + Math.sin(k * 3.1 + s.ph) * s.bend * k + Math.sin(t * 1.3 + s.ph) * 5 * k * k;
  };
  function draw(time) {
    if (!visible) return;
    const t = reduce ? 0 : time;
    g.clearRect(0, 0, W, H); g.lineCap = 'round';
    /* пряди одного цвета и толщины рисуются одним контуром: так в разы быстрее */
    for (const [style, list] of groups) {
      const [c, w] = style.split('|');
      g.strokeStyle = c; g.lineWidth = +w; g.beginPath();
      for (const s of list) {
        s.now += (s.len - s.now) * 0.12;
        g.moveTo(s.x, 0);
        for (let i = 1; i <= 7; i++) { const y = s.now * i / 7; g.lineTo(xAt(s, y, t), y); }
      }
      g.stroke();
    }
    falling = falling.filter((f) => f.y < H);
    for (const f of falling) {
      f.v += 0.35; f.y += f.v; f.a += f.r; f.x += f.dx;
      g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.strokeStyle = f.c; g.lineWidth = f.w;
      g.beginPath(); g.moveTo(0, -f.l / 2); g.quadraticCurveTo(6, 0, 0, f.l / 2); g.stroke(); g.restore();
    }
    if (last && performance.now() - last.at < 120) { g.fillStyle = '#e2482d'; g.beginPath(); g.arc(last.x, last.y, 5, 0, 6.3); g.fill(); }
  }
  function slice(a, b) {
    const t = gsap.ticker.time;
    for (const s of strands) {
      const y = (a.y + b.y) / 2;
      if (y < 24 || y > s.len - 4) continue;
      const x = xAt(s, y, t);
      if (x < Math.min(a.x, b.x) - 1 || x > Math.max(a.x, b.x) + 1) continue;
      const l = s.len - y;
      if (falling.length < 200) falling.push({ x, y: y + l / 2, l, v: 0, a: 0, r: rnd(-0.06, 0.06), dx: rnd(-0.6, 0.6), c: s.c, w: s.w });
      cm += l / 40; s.len = s.now = y;
    }
    out.textContent = Math.round(cm);
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, at: performance.now() }; };
  cv.addEventListener('pointerdown', (e) => (last = pos(e)));
  cv.addEventListener('pointermove', (e) => { const p = pos(e); if (last && p.at - last.at < 200) slice(last, p); last = p; });
  ['pointerleave', 'pointercancel', 'pointerup'].forEach((n) => cv.addEventListener(n, () => (last = null)));
  $('#regrow').addEventListener('click', () => { grow(); });
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
  gsap.ticker.add(draw);

  /* запись (демо) */
  const days = $('#days');
  const fmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
  days.innerHTML = [1, 2, 3, 4].map((n) => {
    const d = new Date(); d.setDate(d.getDate() + n);
    return `<label><input type="radio" name="d" value="${fmt.format(d)}"${n === 1 ? ' checked' : ''}><span>${fmt.format(d)}</span></label>`;
  }).join('');
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    $('#out').textContent = `${f.get('s')}, ${f.get('d')} в ${f.get('t')}. Это демо: заявка никуда не отправлена.`;
  });
  $$('.list button').forEach((b) => b.addEventListener('click', () => {
    const i = $(`#services input[value="${b.dataset.s}"]`);
    if (i) i.checked = true;
    $('#book').scrollIntoView({ behavior: 'smooth' });
  }));

  /* загрузчик */
  const num = $('#loadNum'), loader = $('#loader'), c = { v: 0 };
  const count = gsap.to(c, { v: 90, duration: 1.4, onUpdate: () => (num.textContent = Math.round(c.v)) });
  let done = false;
  window.SREZ.ready = () => {
    if (done) return; done = true; count.kill();
    gsap.to(c, { v: 100, duration: 0.3, onUpdate: () => (num.textContent = Math.round(c.v)), onComplete: () => {
      gsap.to(loader, { yPercent: -100, duration: 0.8, ease: 'power4.inOut', onComplete: () => loader.remove() });
      if (!reduce) gsap.from('.hero__title span', { yPercent: 110, opacity: 0, stagger: 0.08, duration: 1, delay: 0.35, ease: 'power4.out' });
      ScrollTrigger.refresh();
    } });
  };
  setTimeout(window.SREZ.ready, 8000);
})();
