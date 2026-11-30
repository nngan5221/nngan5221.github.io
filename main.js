(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Menu-bar clock ---------- */
  const clock = $('#clock');
  const tick = () => { clock.textContent = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); };
  tick();
  setInterval(tick, 15000);

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  /* ---------- Software skills: percentages count up with the bars ---------- */
  const pcts = $$('.pct');
  const countUp = () => {
    pcts.forEach((el) => {
      const to = Number(el.dataset.to) || 0;
      if (reduceMotion) { el.textContent = to + '%'; return; }
      const t0 = performance.now() + 300;
      const step = (now) => {
        const p = clamp((now - t0) / 1400, 0, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * eased) + '%';
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
  const skills = $('.skills');
  if (skills && pcts.length) {
    new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { countUp(); obs.disconnect(); } }, { threshold: 0.3 }).observe(skills);
  }

  /* ---------- Scroll: progress bar, dock, stacking cards ---------- */
  const progress = $('#progress');
  const dockEl = $('#dock');
  const dockLinks = $$('.dock a');
  const spySections = dockLinks.map((a) => document.getElementById(a.dataset.target)).filter(Boolean);
  const stackCards = $$('.stack__card');
  let lastDock = '';

  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    dockEl.classList.toggle('is-hidden', scrollY < innerHeight * 0.45);

    const mid = innerHeight * 0.42;
    let current = '';
    for (const s of spySections) {
      const r = s.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) { current = s.id; break; }
    }
    if (current !== lastDock) {
      dockLinks.forEach((a) => a.classList.toggle('is-active', a.dataset.target === current));
      lastDock = current;
    }

    if (!reduceMotion) {
      // each card shrinks and dims a little as the next one slides over it
      for (let i = 0; i < stackCards.length - 1; i++) {
        const card = stackCards[i];
        const next = stackCards[i + 1];
        if (card.parentElement !== next.parentElement) { card.style.transform = ''; card.style.filter = ''; continue; }
        const top = parseFloat(getComputedStyle(card).top) || 0;
        const dist = next.getBoundingClientRect().top - top;
        const p = clamp(1 - dist / card.offsetHeight, 0, 1);
        card.style.transform = p ? `scale(${(1 - p * 0.07).toFixed(4)})` : '';
        card.style.filter = p ? `brightness(${(1 - p * 0.28).toFixed(3)})` : '';
      }
    }
  };
  let ticking = false;
  addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(() => { onScroll(); ticking = false; }); ticking = true; }
  }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Hero keyboard: type → letters pop out as stickers ---------- */
  const kb = $('#keyboard');
  const layer = $('#typedLayer');
  const hero = $('#home');

  const spawn = (ch) => {
    if (reduceMotion) return;
    const s = document.createElement('span');
    s.className = 'typed sticker-text';
    s.textContent = ch;
    s.style.left = (6 + Math.random() * 82) + '%';
    s.style.setProperty('--r', (Math.random() * 36 - 18).toFixed(1) + 'deg');
    s.style.setProperty('--dx', (Math.random() * 90 - 45).toFixed(0) + 'px');
    layer.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
    while (layer.children.length > 36) layer.firstElementChild.remove();
  };
  let pressTimer;
  const press = () => {
    kb.classList.add('is-press');
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => kb.classList.remove('is-press'), 110);
  };
  const name = [...'THUỲNGÂN'];
  let ni = 0;
  kb.addEventListener('click', () => { spawn(name[ni++ % name.length]); press(); fan(); });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.target.closest && e.target.closest('[contenteditable="true"], input, textarea, .lightbox, .cf')) return;
    if (hero.getBoundingClientRect().bottom < 120) return;
    if (e.key.length === 1 && e.key.trim()) { spawn(e.key); press(); }
  });

  /* ---------- Hero: project cards trail the cursor ---------- */
  const trail = $('#trail');
  const cards = $$('.trail__card', trail);
  const pos = cards.map(() => ({ x: 0, y: 0, r: 0 }));
  let target = null;          // cursor position inside the hero, or null when resting
  let fanUntil = 0;           // touch: cards fan out for a moment after a tap
  let heroVisible = true;
  let lastX = 0;
  let vel = 0;

  const restPos = (i, t) => {
    const h = hero.getBoundingClientRect();
    const k = kb.getBoundingClientRect();
    const cx = k.left - h.left + k.width / 2;
    const n = cards.length;
    const spread = Math.min(k.width * 0.15, 120);
    const fanned = Date.now() < fanUntil;
    const cardH = cards[0].offsetHeight || 150;
    const lift = fanned ? k.height * 0.95 : 0;
    const bob = reduceMotion ? 0 : Math.sin(t / 900 + i * 1.3) * 4;
    return {
      x: cx + (i - (n - 1) / 2) * spread * (fanned ? 1.5 : 1),
      y: k.top - h.top + cardH * 0.2 - lift + bob + Math.abs(i - (n - 1) / 2) * 8,
      r: (i - (n - 1) / 2) * (fanned ? 10 : 7),
    };
  };
  const placeAll = () => {
    cards.forEach((c, i) => {
      const w = c.offsetWidth;
      const hgt = c.offsetHeight;
      c.style.transform = `translate3d(${(pos[i].x - w / 2).toFixed(1)}px, ${(pos[i].y - hgt / 2).toFixed(1)}px, 0) rotate(${pos[i].r.toFixed(2)}deg)`;
    });
  };
  const initTrail = () => {
    const t = performance.now();
    cards.forEach((c, i) => { Object.assign(pos[i], restPos(i, t)); });
    placeAll();
    trail.classList.add('is-ready');
  };
  const loop = (t) => {
    if (heroVisible) {
      vel += (target ? (target.x - lastX) : 0) * 0.08;
      vel *= 0.85;
      if (target) lastX = target.x;
      let settled = true;
      cards.forEach((c, i) => {
        let goal;
        if (target) {
          const lag = i * 0.9;
          goal = { x: target.x - lag * 6, y: target.y + lag * 4, r: clamp(vel * 1.4, -22, 22) + (i - 2) * 5 };
        } else {
          goal = restPos(i, t);
        }
        const ease = target ? 0.2 - i * 0.03 : 0.1;
        pos[i].x += (goal.x - pos[i].x) * ease;
        pos[i].y += (goal.y - pos[i].y) * ease;
        pos[i].r += (goal.r - pos[i].r) * ease;
        if (Math.abs(goal.x - pos[i].x) + Math.abs(goal.y - pos[i].y) > 6) settled = false;
      });
      placeAll();
      if (!target && settled) trail.classList.remove('is-active');
    }
    requestAnimationFrame(loop);
  };
  if (cards.length) {
    if (document.readyState === 'complete') initTrail(); else addEventListener('load', initTrail);
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(hero);
    if (!coarse && !reduceMotion) {
      hero.addEventListener('pointermove', (e) => {
        const h = hero.getBoundingClientRect();
        target = { x: e.clientX - h.left, y: e.clientY - h.top };
        trail.classList.add('is-active');
      });
      hero.addEventListener('pointerleave', () => { target = null; });
    }
    requestAnimationFrame(loop);
    addEventListener('resize', () => { if (!target) initTrail(); });
  }
  function fan() { if (coarse) fanUntil = Date.now() + 2200; }

  /* ---------- Coverflow carousel ---------- */
  const cf = $('#coverflow');
  const stage = $('#cfStage');
  const cfCards = $$('.cf__card', stage);
  const dotsWrap = $('#cfDots');
  const N = cfCards.length;
  let cur = 0;
  let autoTimer = null;
  let hovering = false;
  let cfVisible = false;

  const dots = cfCards.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', c.querySelector('.pill').textContent);
    b.addEventListener('click', () => go(i));
    dotsWrap.appendChild(b);
    return b;
  });

  const layout = () => {
    const narrow = innerWidth <= 860;
    const step = narrow ? 74 : 58;
    cfCards.forEach((c, i) => {
      let o = i - cur;
      if (o > N / 2) o -= N;
      if (o < -N / 2) o += N;
      const a = Math.abs(o);
      const hide = narrow ? a > 1 : a > 2;
      c.style.transform = `translateX(${o * step}%) translateZ(${-a * 190}px) rotateY(${-o * 26}deg) scale(${1 - a * 0.06})`;
      c.style.zIndex = String(10 - a);
      c.style.opacity = hide ? '0' : String(1 - a * 0.12);
      c.style.pointerEvents = hide ? 'none' : '';
      c.classList.toggle('is-center', o === 0);
      c.tabIndex = o === 0 ? 0 : -1;
      c.setAttribute('aria-hidden', o === 0 ? 'false' : 'true');
    });
    dots.forEach((d, i) => d.setAttribute('aria-selected', String(i === cur)));
  };
  function go(i) { cur = (i + N) % N; layout(); restartAuto(); }
  const next = () => go(cur + 1);
  const prev = () => go(cur - 1);
  $('#cfNext').addEventListener('click', next);
  $('#cfPrev').addEventListener('click', prev);
  cf.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });

  function restartAuto() {
    clearInterval(autoTimer);
    if (reduceMotion) return;
    autoTimer = setInterval(() => { if (!hovering && cfVisible && !document.hidden) next(); }, 4200);
  }
  stage.addEventListener('pointerenter', () => { hovering = true; });
  stage.addEventListener('pointerleave', () => { hovering = false; });
  new IntersectionObserver(([e]) => { cfVisible = e.isIntersecting; }).observe(cf);

  // swipe / drag + click handling
  let downX = null;
  let dragged = false;
  stage.addEventListener('pointerdown', (e) => { downX = e.clientX; dragged = false; });
  stage.addEventListener('pointermove', (e) => { if (downX !== null && Math.abs(e.clientX - downX) > 8) dragged = true; });
  stage.addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) > 50) { dx < 0 ? next() : prev(); }
  });
  cfCards.forEach((c, i) => {
    c.addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); dragged = false; return; }
      if (i !== cur) { e.preventDefault(); go(i); }
    });
    c.addEventListener('dragstart', (e) => e.preventDefault());
  });
  layout();
  restartAuto();
  addEventListener('resize', layout);

  /* Design-Skills folders jump to the first matching project */
  $$('.folder').forEach((f) => f.addEventListener('click', () => {
    const tag = f.dataset.goto;
    const idx = cfCards.findIndex((c) => c.dataset.tags.split(' ').includes(tag));
    if (idx >= 0) go(idx);
    $('#work').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    toast(`Folder “${f.textContent.trim()}” đã mở`);
  }));

  /* ---------- Toast + copy ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 1800);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      t.remove();
    }
    toast(`Đã copy ${text}`);
  }
  $$('.swatch').forEach((s) => s.addEventListener('click', () => copy(s.dataset.hex)));
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy)));

  /* ---------- Lightbox ---------- */
  const lb = $('#lightbox');
  const lbImg = $('img', lb);
  const zoomables = $$('[data-zoom]');
  let idx = 0;
  let lastFocus = null;
  const show = (i) => {
    idx = (i + zoomables.length) % zoomables.length;
    const src = zoomables[idx];
    lbImg.src = src.currentSrc || src.src;
    lbImg.alt = src.alt;
  };
  const open = (i) => {
    lastFocus = document.activeElement;
    show(i);
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    $('.lightbox__close', lb).focus();
  };
  const close = () => {
    lb.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  };
  zoomables.forEach((img, i) => {
    const fig = img.closest('figure');
    const t = fig && fig.querySelectorAll('[data-zoom]').length === 1 ? fig : img;
    t.addEventListener('click', () => open(i));
  });
  $('.lightbox__close', lb).addEventListener('click', close);
  $('.lightbox__prev', lb).addEventListener('click', () => show(idx - 1));
  $('.lightbox__next', lb).addEventListener('click', () => show(idx + 1));
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
  });

  /* ---------- MEMOIRS draggable stickers ---------- */
  const board = $('#stickerBoard');
  if (board) {
    let z = 10;
    $$('.drag', board).forEach((el) => {
      let start = null;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        board.classList.add('touched');
        el.setPointerCapture(e.pointerId);
        el.classList.add('is-drag');
        el.style.zIndex = ++z;
        const b = board.getBoundingClientRect();
        start = { px: e.clientX, py: e.clientY, x: el.offsetLeft / b.width * 100, y: el.offsetTop / b.height * 100, w: b.width, h: b.height };
      });
      el.addEventListener('pointermove', (e) => {
        if (!start) return;
        const x = start.x + (e.clientX - start.px) / start.w * 100;
        const y = start.y + (e.clientY - start.py) / start.h * 100;
        el.style.setProperty('--x', clamp(x, -10, 92) + '%');
        el.style.setProperty('--y', clamp(y, -10, 92) + '%');
      });
      const end = () => { start = null; el.classList.remove('is-drag'); };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    });
  }

  /* ---------- Chapter windows: the mouse follows your cursor ---------- */
  if (!coarse && !reduceMotion) {
    $$('.chapter__window').forEach((w) => {
      const m = $('.chapter__mouse', w);
      w.addEventListener('pointermove', (e) => {
        const r = w.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        m.style.transform = `translate(${(x * 70).toFixed(1)}px, ${(y * 50).toFixed(1)}px) rotate(${(x * 24).toFixed(1)}deg)`;
      });
      w.addEventListener('pointerleave', () => { m.style.transform = ''; });
    });
  }
})();

/* ---- loading polish (added by build.py) ---- */
(() => {
  const done = (img) => img.classList.add('is-loaded');
  document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
    if (img.complete && img.naturalWidth) done(img); else img.addEventListener('load', () => done(img), { once: true });
    img.addEventListener('error', () => done(img), { once: true });
  });
  const bgs = document.querySelectorAll('[data-bg]');
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.style.backgroundImage = `url(${e.target.dataset.bg})`; io.unobserve(e.target);
  }), { rootMargin: '600px 0px' });
  bgs.forEach((el) => io.observe(el));
})();
