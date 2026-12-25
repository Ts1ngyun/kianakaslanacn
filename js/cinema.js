(() => {
  'use strict';
  // V4 cinema layer: floating header, reel progress, hero petals + HUD clock,
  // the scroll-played Chronicle film, and the end-credit roll.
  const root = document.documentElement;
  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionOn = () => (typeof window.kianaMotionEnabled === 'function' ? window.kianaMotionEnabled() : !reduced.matches);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const rand = (a, b) => a + Math.random() * (b - a);
  const dprCap = () => Math.min(window.devicePixelRatio || 1, 1.5);
  const timecode = (seconds) => {
    const f = Math.floor(seconds * 24);
    const pad = n => String(n).padStart(2, '0');
    return pad(Math.floor(f / 86400)) + ':' + pad(Math.floor(f / 1440) % 60) + ':' + pad(Math.floor(f / 24) % 60) + ':' + pad(f % 24);
  };

  /* ── Chrome: floating header + reel progress + scroll-spy ────────────────── */
  const header = document.getElementById('site-header');
  const reel = document.getElementById('reel-progress');
  const navLinks = [...document.querySelectorAll('.header-chapters a[href^="#"]')];
  const spySections = navLinks.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  let activeSpy = '';
  function updateSpy() {
    const marker = window.scrollY + Math.min(window.innerHeight * .32, 260);
    let currentId = '';
    for (const sec of spySections) {
      if (sec.getBoundingClientRect().top + window.scrollY <= marker) currentId = sec.id;
    }
    if (currentId !== activeSpy) {
      activeSpy = currentId;
      navLinks.forEach(a => {
        const hit = a.getAttribute('href') === '#' + currentId;
        a.classList.toggle('is-active', hit);
        if (hit) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }
  }
  let chromeQueued = false;
  function updateChrome() {
    chromeQueued = false;
    const y = window.scrollY;
    header.classList.toggle('is-floating', y > 80);
    const max = root.scrollHeight - window.innerHeight;
    reel.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max) : 0).toFixed(4) + ')';
    updateSpy();
  }
  const queueChrome = () => { if (!chromeQueued) { chromeQueued = true; requestAnimationFrame(updateChrome); } };

  /* ── Sprites shared by the hero and the film ─────────────────────────────── */
  function sprite(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  }
  const glow = (color, core = .18) => sprite(64, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, '#ffffff'); r.addColorStop(core, color); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  });
  const petal = (inner, outer) => sprite(64, (g, s) => {
    g.translate(s / 2, s / 2);
    const r = g.createLinearGradient(0, -26, 0, 26);
    r.addColorStop(0, inner); r.addColorStop(1, outer);
    g.fillStyle = r; g.shadowColor = outer; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(0, -26);
    g.bezierCurveTo(15, -14, 13, 14, 0, 26);
    g.bezierCurveTo(-13, 14, -15, -14, 0, -26);
    g.fill();
  });
  const shard = color => sprite(64, (g, s) => {
    g.translate(s / 2, s / 2);
    g.shadowColor = color; g.shadowBlur = 12;
    g.fillStyle = 'rgba(210,180,255,.18)'; g.strokeStyle = color; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -24); g.lineTo(12, 6); g.lineTo(-3, 22); g.lineTo(-11, -2); g.closePath();
    g.fill(); g.stroke();
  });
  let sprites = null;
  const getSprites = () => sprites || (sprites = {
    star: glow('rgba(225,214,255,.9)', .12),
    finality: petal('rgba(255,255,255,.95)', 'rgba(190,160,255,.75)'),
    sakura: petal('rgba(255,244,248,.95)', 'rgba(255,170,200,.8)'),
    shard: shard('rgba(196,150,255,.95)'),
    ember: glow('rgba(255,150,60,.9)', .22),
    dust: glow('rgba(235,226,255,.85)', .1),
    mote: glow('rgba(255,214,160,.8)', .14)
  });

  /* ── Hero: drifting Finality petals, backdrop parallax, HUD clock ─────────── */
  const hero = document.getElementById('welcome');
  const petalCanvas = document.getElementById('petals');
  const pctx = petalCanvas && petalCanvas.getContext('2d');
  const hudClock = document.getElementById('hud-clock');
  let heroW = 0, heroH = 0, heroRaf = 0, heroVisible = true, heroLast = 0, heroStart = performance.now();
  const pointer = { x: -9999, y: -9999 };
  let heroPetals = [];
  function seedHero() {
    const count = heroW < 760 ? 16 : 34;
    heroPetals = Array.from({ length: count }, () => newHeroPetal(true));
  }
  function newHeroPetal(anywhere) {
    return {
      x: anywhere ? rand(0, heroW) : heroW + rand(10, 120),
      y: anywhere ? rand(0, heroH) : rand(-heroH * .2, heroH * .7),
      vx: rand(-26, -10), vy: rand(6, 20), size: rand(7, 17),
      rot: rand(0, Math.PI * 2), vr: rand(-1.2, 1.2), sway: rand(0, Math.PI * 2),
      alpha: rand(.25, .75), depth: rand(.5, 1.3)
    };
  }
  function resizeHero() {
    if (!pctx) return;
    heroW = hero.clientWidth; heroH = hero.clientHeight;
    const dpr = dprCap();
    petalCanvas.width = Math.round(heroW * dpr); petalCanvas.height = Math.round(heroH * dpr);
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedHero();
  }
  function heroFrame(now) {
    heroRaf = requestAnimationFrame(heroFrame);
    const dt = Math.min(.05, (now - (heroLast || now)) / 1000);
    heroLast = now;
    if (hudClock) hudClock.textContent = timecode((now - heroStart) / 1000);
    const s = getSprites().finality;
    pctx.clearRect(0, 0, heroW, heroH);
    for (const p of heroPetals) {
      p.sway += dt * 1.3;
      p.x += (p.vx + Math.sin(p.sway) * 8) * dt * p.depth;
      p.y += (p.vy + Math.cos(p.sway * .7) * 6) * dt * p.depth;
      p.rot += p.vr * dt;
      const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
      if (d2 < 16000) { const f = (1 - d2 / 16000) * 90 * dt; p.x += dx * f / 60; p.y += dy * f / 60; }
      if (p.x < -40 || p.y > heroH + 40) Object.assign(p, newHeroPetal(false));
      pctx.save();
      pctx.globalAlpha = p.alpha;
      pctx.translate(p.x, p.y); pctx.rotate(p.rot);
      pctx.scale(1, .55 + Math.abs(Math.sin(p.sway)) * .45);
      pctx.drawImage(s, -p.size, -p.size, p.size * 2, p.size * 2);
      pctx.restore();
    }
  }
  function updateHeroLoop() {
    cancelAnimationFrame(heroRaf); heroRaf = 0; heroLast = 0;
    if (!pctx) return;
    pctx.clearRect(0, 0, heroW, heroH);
    if (motionOn() && heroVisible && !document.hidden) heroRaf = requestAnimationFrame(heroFrame);
  }
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    if (!motionOn() || !fine.matches) return;
    hero.style.setProperty('--bx', ((e.clientX / r.width - .5) * -18).toFixed(1) + 'px');
    hero.style.setProperty('--by', (((e.clientY - r.top) / r.height - .5) * -10).toFixed(1) + 'px');
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    pointer.x = pointer.y = -9999;
    hero.style.setProperty('--bx', '0px'); hero.style.setProperty('--by', '0px');
  });

  /* ── Chronicle film ───────────────────────────────────────────────────────── */
  const film = document.getElementById('film');
  const viewport = document.getElementById('film-viewport');
  const scenes = [...film.querySelectorAll('.film-scene')];
  const N = scenes.length;
  const HOLD = .55;              // share of each scene step spent fully on screen
  const SPAN = N - .42;          // scroll maps to [0, SPAN]; the final scene keeps a short hold
  const RUNTIME = 250;           // fictional runtime for the timecode, in seconds
  const AUTO_SECONDS = 36;       // auto-play duration across all 8 animated shorts
  const CUT_LEAKS = [
    ['#ffb77db0', '#ff6f6188'],
    ['#f5c878b0', '#9f6cff99'],
    ['#ff8a6bb8', '#ff4d4d99'],
    ['#9fd0ffb0', '#c8a8ff99'],
    ['#ff8eb8b0', '#a66cff99'],
    ['#a8f0eab0', '#8fa8ff99'],
    ['#ffcf87b0', '#d9b5ff99']
  ];
  const fxCanvas = document.getElementById('film-fx');
  const fctx = fxCanvas.getContext('2d');
  const tc = document.getElementById('film-timecode');
  const sceneLabel = document.getElementById('film-scene-label');
  const meter = document.getElementById('film-meter');
  const meterTrack = document.getElementById('film-meter-track');
  const autoPlayBtn = document.getElementById('film-autoplay');
  const soundBtn = document.getElementById('film-sound');
  const soundLabel = document.getElementById('film-sound-label');
  const indexButtons = [...document.querySelectorAll('#film-index [data-goto]')];
  const labels = scenes.map(s => s.dataset.label || s.querySelector('.scene-act').textContent.split('·')[0].trim());
  let cinematic = false, filmVisible = false, filmRaf = 0, filmLast = 0;
  let target = 0, current = 0, raw = 0, fw = 0, fh = 0, activeIndex = -1;
  let autoRaf = 0, autoLast = 0, autoY = 0;
  const weights = new Array(N).fill(0);

  function filmBounds() {
    return {
      top: film.getBoundingClientRect().top + window.scrollY,
      travel: Math.max(1, film.offsetHeight - window.innerHeight)
    };
  }
  function seekFilm(ratio, behavior = 'instant') {
    const { top, travel } = filmBounds();
    window.scrollTo({ top: top + clamp(ratio) * travel, behavior });
  }
  function readScroll() {
    const r = film.getBoundingClientRect();
    const travel = Math.max(1, r.height - window.innerHeight);
    raw = clamp(-r.top / travel);
    target = raw * SPAN;
    const vh = window.innerHeight;
    const bars = smooth(0, 1, (vh - r.top) / vh) * smooth(0, 1, r.bottom / vh);
    film.style.setProperty('--bars', bars.toFixed(3));
    body.classList.toggle('in-film', r.top <= 2 && r.bottom >= vh - 2);
  }

  function render() {
    const pos = Math.min(current, N - 1 + HOLD * .999);
    let leak = 0;
    let leakCut = -1;
    scenes.forEach((scene, i) => {
      const uIn = i === 0 ? 1 : easeInOut(clamp((pos - (i - 1) - HOLD) / (1 - HOLD)));
      const uOut = i === N - 1 ? 0 : easeInOut(clamp((pos - i - HOLD) / (1 - HOLD)));
      const op = uIn * (1 - uOut);
      weights[i] = op;
      const local = pos - i;
      const zoom = 1.16 - .12 * clamp((local + 1) / 2);
      const pan = (i % 2 ? 1 : -1) * clamp(local, -1, 1) * 1.6;
      const copyIn = i === 0 ? 1 : smooth(-.36, -.04, local);
      const copyOut = i === N - 1 ? 0 : smooth(HOLD - .04, HOLD + .14, local);
      const subIn = smooth(-.22, .02, local);
      const subOut = i === N - 1 ? 0 : smooth(HOLD - .06, HOLD + .08, local);
      scene.style.opacity = op.toFixed(3);
      scene.style.visibility = op > .002 ? 'visible' : 'hidden';
      scene.style.setProperty('--zoom', zoom.toFixed(4));
      scene.style.setProperty('--pan', pan.toFixed(3) + '%');
      scene.style.setProperty('--copy', (copyIn * (1 - copyOut)).toFixed(3));
      scene.style.setProperty('--sub', (subIn * (1 - subOut)).toFixed(3));
      if (i < N - 1) {
        const t = (pos - i - HOLD) / (1 - HOLD);
        if (t > 0 && t < 1) {
          const strength = Math.sin(Math.PI * t) * .55;
          if (strength > leak) { leak = strength; leakCut = i; }
        }
      }
    });
    if (leakCut >= 0) {
      const pair = CUT_LEAKS[leakCut % CUT_LEAKS.length];
      film.style.setProperty('--leak-a', pair[0]);
      film.style.setProperty('--leak-b', pair[1]);
    }
    film.style.setProperty('--leak', leak.toFixed(3));
    const idx = clamp(Math.round(pos - HOLD * .5 + .25), 0, N - 1) | 0;
    if (idx !== activeIndex) {
      activeIndex = idx;
      sceneLabel.textContent = labels[idx];
      indexButtons.forEach((b, i) => b.setAttribute('aria-current', String(i === idx)));
      scenes.forEach((scene, i) => {
        const active = i === idx;
        scene.classList.toggle('is-active', active);
        const link = scene.querySelector('.scene-link');
        if (link) link.tabIndex = (cinematic && !active) ? -1 : 0;
      });
    }
    tc.textContent = timecode(raw * RUNTIME);
    meter.style.transform = 'scaleX(' + raw.toFixed(4) + ')';
    if (meterTrack) {
      const pct = Math.round(raw * 100);
      meterTrack.setAttribute('aria-valuenow', String(pct));
      meterTrack.setAttribute('aria-valuetext', pct + '% · ' + labels[idx]);
    }
  }

  // Particle pools, one per scene mood; drawn with the weight of their scene.
  const pools = {};
  const fxSpec = {
    stars:    { n: 90, make: () => ({ x: rand(0, fw), y: rand(0, fh), s: rand(1, 3.4), ph: rand(0, 6.3), sp: rand(.6, 2) }) },
    petals:   { n: 46, make: top => ({ x: rand(-fw * .2, fw), y: top ? rand(-60, -10) : rand(0, fh), vx: rand(20, 55), vy: rand(28, 60), s: rand(6, 13), r: rand(0, 6.3), vr: rand(-2, 2), ph: rand(0, 6.3) }) },
    shards:   { n: 28, make: top => ({ x: rand(0, fw), y: top ? fh + rand(10, 80) : rand(0, fh), vy: -rand(8, 24), vx: rand(-6, 6), s: rand(8, 22), r: rand(0, 6.3), vr: rand(-.6, .6), a: rand(.35, .85) }) },
    embers:   { n: 90, make: top => ({ x: rand(0, fw), y: top ? fh + rand(5, 60) : rand(0, fh), vy: -rand(30, 90), vx: rand(-14, 14), s: rand(2, 6), ph: rand(0, 6.3), a: rand(.4, 1) }) },
    stardust: { n: 80, make: top => ({ x: rand(0, fw), y: top ? rand(-40, -5) : rand(0, fh), vy: rand(8, 26), vx: rand(-4, 4), s: rand(1.5, 4.5), ph: rand(0, 6.3), cross: Math.random() < .12 }) },
    motes:    { n: 50, make: () => ({ x: rand(0, fw), y: rand(0, fh), vx: rand(-6, 10), vy: rand(-6, 4), s: rand(2, 6), ph: rand(0, 6.3) }) }
  };
  function pool(name) {
    if (!pools[name]) pools[name] = Array.from({ length: fw < 760 ? Math.round(fxSpec[name].n * .55) : fxSpec[name].n }, () => fxSpec[name].make(false));
    return pools[name];
  }
  function drawFx(dt, now) {
    fctx.clearRect(0, 0, fw, fh);
    const S = getSprites();
    scenes.forEach((scene, i) => {
      const w = weights[i];
      if (w < .01) return;
      const kind = scene.dataset.fx;
      const list = pool(kind);
      const t = now / 1000;
      fctx.globalCompositeOperation = kind === 'embers' || kind === 'motes' || kind === 'stars' ? 'lighter' : 'source-over';
      for (const p of list) {
        switch (kind) {
          case 'stars': {
            fctx.globalAlpha = w * (.25 + .75 * Math.abs(Math.sin(t * p.sp + p.ph)));
            fctx.drawImage(S.star, p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4);
            break;
          }
          case 'petals': {
            p.ph += dt * 1.6; p.x += (p.vx + Math.sin(p.ph) * 18) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
            if (p.y > fh + 30 || p.x > fw + 30) Object.assign(p, fxSpec.petals.make(true));
            fctx.save(); fctx.globalAlpha = w * .9; fctx.translate(p.x, p.y); fctx.rotate(p.r);
            fctx.scale(1, .5 + Math.abs(Math.cos(p.ph)) * .5);
            fctx.drawImage(S.sakura, -p.s, -p.s, p.s * 2, p.s * 2); fctx.restore();
            break;
          }
          case 'shards': {
            p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
            if (p.y < -40) Object.assign(p, fxSpec.shards.make(true));
            fctx.save(); fctx.globalAlpha = w * p.a; fctx.translate(p.x, p.y); fctx.rotate(p.r);
            fctx.drawImage(S.shard, -p.s, -p.s, p.s * 2, p.s * 2); fctx.restore();
            break;
          }
          case 'embers': {
            p.ph += dt * 3; p.x += (p.vx + Math.sin(p.ph) * 12) * dt; p.y += p.vy * dt;
            if (p.y < -20) Object.assign(p, fxSpec.embers.make(true));
            fctx.globalAlpha = w * p.a * (.55 + .45 * Math.sin(p.ph * 2.3));
            fctx.drawImage(S.ember, p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4);
            break;
          }
          case 'stardust': {
            p.ph += dt * 2; p.x += (p.vx + Math.sin(p.ph) * 3) * dt; p.y += p.vy * dt;
            if (p.y > fh + 20) Object.assign(p, fxSpec.stardust.make(true));
            const a = w * (.4 + .6 * Math.abs(Math.sin(p.ph)));
            fctx.globalAlpha = a;
            fctx.drawImage(S.dust, p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4);
            if (p.cross) {
              fctx.strokeStyle = 'rgba(240,232,255,' + (a * .7).toFixed(3) + ')'; fctx.lineWidth = .8;
              fctx.beginPath(); fctx.moveTo(p.x - p.s * 3, p.y); fctx.lineTo(p.x + p.s * 3, p.y);
              fctx.moveTo(p.x, p.y - p.s * 3); fctx.lineTo(p.x, p.y + p.s * 3); fctx.stroke();
            }
            break;
          }
          case 'motes': {
            p.ph += dt * .8; p.x += (p.vx + Math.sin(p.ph) * 5) * dt; p.y += (p.vy + Math.cos(p.ph) * 4) * dt;
            if (p.x < -20) p.x = fw + 10; if (p.x > fw + 20) p.x = -10;
            if (p.y < -20) p.y = fh + 10; if (p.y > fh + 20) p.y = -10;
            fctx.globalAlpha = w * (.3 + .4 * Math.abs(Math.sin(p.ph * 1.7)));
            fctx.drawImage(S.mote, p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4);
            break;
          }
        }
      }
    });
    fctx.globalAlpha = 1;
    fctx.globalCompositeOperation = 'source-over';
  }
  function resizeFilm() {
    fw = viewport.clientWidth; fh = viewport.clientHeight;
    const dpr = dprCap();
    fxCanvas.width = Math.round(fw * dpr); fxCanvas.height = Math.round(fh * dpr);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.keys(pools).forEach(k => delete pools[k]);
  }
  function filmFrame(now) {
    filmRaf = requestAnimationFrame(filmFrame);
    const dt = Math.min(.05, (now - (filmLast || now)) / 1000);
    filmLast = now;
    current += (target - current) * Math.min(1, dt * 7.5);
    if (Math.abs(target - current) < .0004) current = target;
    render();
    drawFx(dt, now);
  }
  function updateFilmLoop() {
    cancelAnimationFrame(filmRaf); filmRaf = 0; filmLast = 0;
    if (cinematic && filmVisible && !document.hidden) filmRaf = requestAnimationFrame(filmFrame);
  }
  function setCinematic(on) {
    cinematic = on;
    film.classList.toggle('is-cinematic', on);
    if (!on) {
      stopAutoPlay();
      activeIndex = -1;
      film.style.setProperty('--cx', '0px');
      film.style.setProperty('--cy', '0px');
      scenes.forEach(s => {
        s.removeAttribute('style');
        s.classList.remove('is-active');
        const link = s.querySelector('.scene-link');
        if (link) link.tabIndex = 0;
      });
      body.classList.remove('in-film');
      fctx.clearRect(0, 0, fw, fh);
    } else {
      activeIndex = -1;
      resizeFilm(); readScroll(); current = target; render();
    }
    updateFilmLoop();
  }
  function goToScene(i, behavior = 'smooth') {
    stopAutoPlay();
    const clamped = clamp(i, 0, N - 1) | 0;
    if (!cinematic) { scenes[clamped].scrollIntoView({ block: 'center', behavior }); return; }
    const { top, travel } = filmBounds();
    const pos = clamped === 0 ? 0 : clamped + HOLD * .3;
    window.scrollTo({ top: top + (pos / SPAN) * travel, behavior });
  }
  indexButtons.forEach(button => {
    button.addEventListener('click', () => goToScene(Number(button.dataset.goto)));
    button.addEventListener('keydown', e => {
      const i = Number(button.dataset.goto);
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        const next = clamp(i + 1, 0, N - 1) | 0;
        indexButtons[next].focus(); goToScene(next);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = clamp(i - 1, 0, N - 1) | 0;
        indexButtons[prev].focus(); goToScene(prev);
      }
    });
  });

  // 2.5D pointer drift inside the active cinema frame.
  viewport.addEventListener('pointermove', e => {
    if (!cinematic || !motionOn() || !fine.matches) return;
    const r = viewport.getBoundingClientRect();
    film.style.setProperty('--cx', ((e.clientX / r.width - .5) * -28).toFixed(1) + 'px');
    film.style.setProperty('--cy', (((e.clientY - r.top) / r.height - .5) * -16).toFixed(1) + 'px');
  }, { passive: true });
  viewport.addEventListener('pointerleave', () => {
    film.style.setProperty('--cx', '0px');
    film.style.setProperty('--cy', '0px');
  });

  /* ── Auto-play screening ─────────────────────────────────────────────────── */
  function syncAutoBtn(playing) {
    if (!autoPlayBtn) return;
    autoPlayBtn.setAttribute('aria-pressed', String(playing));
    autoPlayBtn.innerHTML = playing
      ? '<span aria-hidden="true">Ⅱ</span> 暂停放映'
      : '<span aria-hidden="true">▷</span> 自动放映';
  }
  function stopAutoPlay() {
    if (!autoRaf) return;
    cancelAnimationFrame(autoRaf);
    autoRaf = 0; autoLast = 0;
    syncAutoBtn(false);
  }
  function autoStep(now) {
    if (!autoRaf) return;
    const dt = Math.min(.05, (now - (autoLast || now)) / 1000);
    autoLast = now;
    const { top, travel } = filmBounds();
    const endY = top + travel;
    autoY = Math.min(endY, autoY + (travel / AUTO_SECONDS) * dt);
    window.scrollTo({ top: autoY, behavior: 'instant' });
    readScroll();
    if (autoY >= endY - 1) { stopAutoPlay(); return; }
    autoRaf = requestAnimationFrame(autoStep);
  }
  function startAutoPlay() {
    if (!cinematic || !motionOn()) return;
    const { top, travel } = filmBounds();
    if (window.scrollY < top || window.scrollY >= top + travel - 4) {
      autoY = top;
      window.scrollTo({ top: autoY, behavior: 'instant' });
      readScroll();
    } else {
      autoY = window.scrollY;
    }
    autoLast = 0;
    syncAutoBtn(true);
    autoRaf = requestAnimationFrame(autoStep);
  }
  if (autoPlayBtn) autoPlayBtn.addEventListener('click', () => (autoRaf ? stopAutoPlay() : startAutoPlay()));
  window.addEventListener('wheel', stopAutoPlay, { passive: true });
  window.addEventListener('touchstart', stopAutoPlay, { passive: true });
  window.addEventListener('keydown', e => {
    if (autoRaf && ['Escape', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(e.key)) stopAutoPlay();
  });

  /* ── Scrubbable film progress meter ──────────────────────────────────────── */
  if (meterTrack) {
    let scrubbing = false;
    const ratioFromEvent = e => {
      const r = meterTrack.getBoundingClientRect();
      return clamp((e.clientX - r.left) / Math.max(1, r.width));
    };
    meterTrack.addEventListener('pointerdown', e => {
      if (!cinematic) return;
      stopAutoPlay();
      scrubbing = true;
      if (meterTrack.setPointerCapture) meterTrack.setPointerCapture(e.pointerId);
      seekFilm(ratioFromEvent(e), 'instant');
    });
    meterTrack.addEventListener('pointermove', e => {
      if (!scrubbing || !cinematic) return;
      seekFilm(ratioFromEvent(e), 'instant');
    });
    const endScrub = () => { scrubbing = false; };
    meterTrack.addEventListener('pointerup', endScrub);
    meterTrack.addEventListener('pointercancel', endScrub);
    meterTrack.addEventListener('keydown', e => {
      if (!cinematic) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); stopAutoPlay(); seekFilm(raw + .08, 'smooth'); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); stopAutoPlay(); seekFilm(raw - .08, 'smooth'); }
      else if (e.key === 'Home') { e.preventDefault(); stopAutoPlay(); seekFilm(0, 'smooth'); }
      else if (e.key === 'End') { e.preventDefault(); stopAutoPlay(); seekFilm(1, 'smooth'); }
    });
  }

  /* ── Optional soundtrack sync & music mood tint ──────────────────────────── */
  const audio = document.getElementById('music-audio');
  const musicPlayBtn = document.getElementById('music-play');
  const musicAtmosphere = document.querySelector('.music-atmosphere');
  const musicMoodTag = document.getElementById('music-mood-tag');
  const playlist = document.querySelector('.music-playlist');
  const trackButtons = [...document.querySelectorAll('.music-playlist [data-track]')];
  const trackNames = trackButtons.map(b => b.textContent.replace(/^\s*\d+\s*/, '').trim());
  const MOODS = [
    'GRADUATION TRIP · 毕业旅行',
    'WINGS OVER THE SEA · 澄澈星海',
    'EVERLASTING FLAMES · 薪炎永燃',
    'METEORIC SALVATION · 天穹流星'
  ];
  function activeTrackIndex() {
    const idx = trackButtons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    return idx >= 0 ? idx : 0;
  }
  function syncMusicMood() {
    const idx = activeTrackIndex();
    if (musicAtmosphere) musicAtmosphere.dataset.mood = String(idx);
    if (musicMoodTag) musicMoodTag.textContent = MOODS[idx % MOODS.length];
    syncFilmSound();
  }
  function syncFilmSound() {
    if (!soundBtn || !soundLabel || !audio) return;
    const playing = !audio.paused && !audio.ended;
    soundBtn.setAttribute('aria-pressed', String(playing));
    soundLabel.textContent = playing ? '暂停 · ' + trackNames[activeTrackIndex()] : '开启配乐';
  }
  if (soundBtn && musicPlayBtn) soundBtn.addEventListener('click', () => musicPlayBtn.click());
  if (audio) ['playing', 'pause', 'ended', 'error', 'waiting'].forEach(ev => audio.addEventListener(ev, syncFilmSound));
  if (playlist && 'MutationObserver' in window) {
    new MutationObserver(syncMusicMood).observe(playlist, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  }
  syncMusicMood();

  /* ── Secret code gate for FlyMe2theMoon (↑↑↓↓←→←→ABAB) ────────────────────── */
  const moonSection = document.getElementById('moon-run');
  const gameGate = document.getElementById('game-gate');
  const gamePanel = document.getElementById('game-panel');
  const codeSlotsWrap = document.getElementById('code-slots');
  const codeSlots = codeSlotsWrap ? [...codeSlotsWrap.querySelectorAll('i')] : [];
  const gateFeedback = document.getElementById('gate-feedback');
  const SECRET = [
    'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
    'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
    'KeyA', 'KeyB', 'KeyA', 'KeyB'
  ];
  let matched = 0;
  let unlocked = false;
  let wrongTimer = 0;
  function nextMatched(cur, code) {
    if (code === SECRET[cur]) return cur + 1;
    // Longest proper suffix matching a prefix of SECRET so repeated ↑ won't break entry.
    const seq = SECRET.slice(0, cur).concat(code);
    for (let len = Math.min(cur, SECRET.length); len > 0; len--) {
      let ok = true;
      for (let i = 0; i < len; i++) {
        if (seq[seq.length - len + i] !== SECRET[i]) { ok = false; break; }
      }
      if (ok) return len;
    }
    return 0;
  }
  function paintSlots() {
    const hitCount = Math.min(matched, codeSlots.length);
    const chargeCount = matched > codeSlots.length ? (matched - codeSlots.length) * 2 : 0;
    codeSlots.forEach((slot, i) => {
      slot.classList.toggle('is-hit', i < hitCount);
      slot.classList.toggle('is-charge', i < chargeCount);
    });
  }
  function unlockGame() {
    if (unlocked) return;
    unlocked = true;
    if (moonSection) moonSection.classList.remove('is-locked');
    if (gameGate) gameGate.hidden = true;
    if (gamePanel) {
      gamePanel.hidden = false;
      gamePanel.classList.add('is-just-unlocked');
    }
    // Notify js/game.js to measure the newly visible stage and render the canvas.
    window.dispatchEvent(new Event('resize'));
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      const startBtn = document.getElementById('start-button');
      if (startBtn) startBtn.focus({ preventScroll: true });
    });
  }
  function feedCode(code) {
    if (unlocked) return;
    const prev = matched;
    const next = nextMatched(matched, code);
    matched = next;
    paintSlots();
    if (matched === SECRET.length) {
      if (gateFeedback) gateFeedback.textContent = '已解锁';
      unlockGame();
      return;
    }
    if (next > prev) {
      if (gateFeedback) gateFeedback.textContent = `进度 ${matched}/${SECRET.length}`;
    } else if (prev > 0) {
      if (codeSlotsWrap) {
        codeSlotsWrap.classList.remove('is-wrong');
        void codeSlotsWrap.offsetWidth;
        codeSlotsWrap.classList.add('is-wrong');
        clearTimeout(wrongTimer);
        wrongTimer = setTimeout(() => codeSlotsWrap.classList.remove('is-wrong'), 420);
      }
      if (gateFeedback) gateFeedback.textContent = '未匹配';
    }
  }
  window.addEventListener('keydown', e => {
    if (unlocked || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (root.classList.contains('intro-boot')) return;
    const targetEl = e.target;
    if (targetEl && targetEl.closest && targetEl.closest('input, textarea, select, [contenteditable]')) return;
    const code = e.code || (e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key);
    const insideGate = gameGate && gameGate.contains(targetEl);
    if (insideGate && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyB'].includes(code)) {
      feedCode(code);
    } else if (matched > 0 && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) {
      feedCode(code);
    }
  });

  /* ── End credits roll & pause toggle ─────────────────────────────────────── */
  const credits = document.getElementById('credits');
  const creditsToggle = document.getElementById('credits-toggle');
  if (creditsToggle && credits) {
    creditsToggle.addEventListener('click', () => {
      const paused = credits.classList.toggle('is-paused');
      creditsToggle.setAttribute('aria-pressed', String(paused));
      creditsToggle.textContent = paused ? '继续滚动' : '暂停字幕';
    });
  }

  /* ── Wiring ───────────────────────────────────────────────────────────────── */
  function applyMotion() {
    setCinematic(motionOn() && CSS.supports('position', 'sticky'));
    updateHeroLoop();
    if (!motionOn()) { stopAutoPlay(); credits.classList.remove('is-rolling'); }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { heroVisible = entries[0].isIntersecting; updateHeroLoop(); }).observe(hero);
    new IntersectionObserver(entries => { filmVisible = entries[0].isIntersecting; updateFilmLoop(); }, { rootMargin: '200px 0px' }).observe(film);
    new IntersectionObserver(entries => { credits.classList.toggle('is-rolling', entries[0].isIntersecting && motionOn()); }, { threshold: .25 }).observe(credits);
  } else { filmVisible = true; }

  window.addEventListener('scroll', () => { queueChrome(); if (cinematic) readScroll(); }, { passive: true });
  window.addEventListener('resize', () => { queueChrome(); resizeHero(); if (cinematic) { resizeFilm(); readScroll(); } }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAutoPlay();
    updateHeroLoop(); updateFilmLoop();
  });
  window.addEventListener('kiana:motion', applyMotion);
  window.addEventListener('pagehide', () => { stopAutoPlay(); cancelAnimationFrame(heroRaf); cancelAnimationFrame(filmRaf); });
  window.addEventListener('pageshow', () => { updateHeroLoop(); updateFilmLoop(); });

  // Return visits skip the train, so give the hero its own entrance.
  if (motionOn() && !root.classList.contains('intro-boot')) {
    body.classList.add('hero-enter');
    setTimeout(() => body.classList.remove('hero-enter'), 2400);
  }
  resizeHero();
  updateChrome();
  applyMotion();
})();
