/* Lucky Castaway - boot, game loop, input, screens */
(function () {
  const G = window.G;
  const D = G.DATA;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');

  const main = (G.main = { mode: 'title', tab: 'farm', w: 0, h: 0, t: 0 });

  // ---------- sizing ----------
  function resize() {
    const viewport = window.visualViewport;
    main.w = Math.max(1, Math.round(viewport ? viewport.width : window.innerWidth));
    main.h = Math.max(1, Math.round(viewport ? viewport.height : window.innerHeight));
    const smallScreen = Math.min(main.w, main.h) < 700;
    const memoryLimited = (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    // Avoid enormous high-DPI backing buffers on phones and modest laptops.
    G.lowPower = smallScreen || memoryLimited;
    const dprCap = G.lowPower ? 1.1 : 1.35;
    G.dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(main.w * G.dpr));
    canvas.height = Math.max(1, Math.round(main.h * G.dpr));
    canvas.style.width = main.w + 'px';
    canvas.style.height = main.h + 'px';
    document.documentElement.style.setProperty('--app-height', main.h + 'px');
    const fitted = main.w + 'x' + main.h + 'x' + (G.state && G.state.level || 1) + 'x' + (G.state && G.state.islandExpansions || 0);
    if (main.mode === 'game' && G.Farm.fitted !== fitted) {
      G.Farm.fit(main.w, main.h);
      G.Farm.fitted = fitted;
    }
  }
  window.addEventListener('resize', resize, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize, { passive: true });

  // ---------- modes ----------
  main.setMode = (m) => {
    main.mode = m;
    document.body.dataset.mode = m;
    $('screen-title').classList.toggle('hidden', m !== 'title');
    $('screen-create').classList.toggle('hidden', m !== 'create');
    $('story-ui').classList.toggle('hidden', m !== 'story');
    ['hud', 'tabs', 'actions', 'world-clock'].forEach((id) => $(id).classList.toggle('hidden', m !== 'game'));
    if (m !== 'game') { G.Farm.setTool && G.Farm.setTool(null); G.ui.close(); }
  };

  main.switchTab = (tab) => {
    const a = D.areas[tab];
    if (a && G.state.level < a.level) { G.sfx('error'); return G.ui.toast(`🔒 ${a.name} unlocks at level ${a.level}`); }
    if (tab !== 'farm') G.Farm.setTool(null);
    main.tab = tab;
    if (tab === 'cafe' && G.state.cafe.built && G.Cafe && G.Cafe.customers.length === 0) G.Cafe.spawnIn = Math.min(G.Cafe.spawnIn, 0.25);
    G.ui._actSig = null;
    G.ui.refresh();
  };

  main.enterGame = () => {
    G.state.introDone = true;
    main.setMode('game');
    G.Farm.fit(main.w, main.h);
    G.Farm.fitted = main.w + 'x' + main.h;
    main.tab = 'farm';
    G.ui.drawAvatar();
    G.ui._actSig = null;
    G.ui.refresh();
    G.quests.refill();
    G.ui.daily();
    G.save();
  };

  // ---------- title screen ----------
  function showTitle() {
    main.setMode('title');
    $('btn-continue').classList.toggle('hidden', !G.hasSave());
  }
  $('btn-new').onclick = () => {
    G.unlockAudio(); G.sfx('tap');
    if (G.hasSave()) return G.ui.confirm('New game?', '<div class="big-emoji">⚠️</div>This replaces your current island.', 'Start new', startCreate);
    startCreate();
  };
  $('btn-continue').onclick = () => {
    G.unlockAudio(); G.sfx('tap');
    const s = G.load();
    if (!s) { G.ui.toast('Could not load save 😕'); return; }
    G.state = s;
    if (!s.introDone) G.Story.play(G.Story.intro(), () => main.enterGame());
    else main.enterGame();
  };

  // ---------- character creation ----------
  G.draftPlayer = { name: '', gender: 'male', skin: G.SKINS[1], hair: G.HAIRS[0] };
  function startCreate() {
    main.setMode('create');
    renderCreate();
  }
  function renderCreate() {
    const p = G.draftPlayer;
    ['male', 'female'].forEach((g) => {
      const c = $('pv-' + g), x = c.getContext('2d');
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = 120 * dpr; c.height = 150 * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, 120, 150);
      G.drawPerson(x, 60, 140, 1.0, { gender: g, skin: p.skin, hair: p.hair, shirt: g === 'male' ? '#3b82f6' : '#ec4899', mood: p.gender === g ? 'joy' : 'happy', t: main.t });
      $('pick-' + g).classList.toggle('sel', p.gender === g);
    });
    $('skins').innerHTML = G.SKINS.map((c) => `<button class="sw ${c === p.skin ? 'sel' : ''}" style="background:${c}" data-c="${c}"></button>`).join('');
    $('hairs').innerHTML = G.HAIRS.map((c) => `<button class="sw ${c === p.hair ? 'sel' : ''}" style="background:${c}" data-c="${c}"></button>`).join('');
    $('skins').querySelectorAll('.sw').forEach((b) => (b.onclick = () => { p.skin = b.dataset.c; G.sfx('tap'); renderCreate(); }));
    $('hairs').querySelectorAll('.sw').forEach((b) => (b.onclick = () => { p.hair = b.dataset.c; G.sfx('tap'); renderCreate(); }));
  }
  $('pick-male').onclick = () => { G.draftPlayer.gender = 'male'; G.sfx('tap'); renderCreate(); };
  $('pick-female').onclick = () => { G.draftPlayer.gender = 'female'; G.sfx('tap'); renderCreate(); };
  $('btn-start').onclick = () => {
    const name = $('in-name').value.trim().slice(0, 14);
    if (!name) { $('in-name').focus(); $('in-name').classList.add('shake'); setTimeout(() => $('in-name').classList.remove('shake'), 500); return G.ui.toast('What\'s your name, castaway?'); }
    G.draftPlayer.name = name;
    G.unlockAudio();
    G.wipeSave();
    G.state = G.newState({ ...G.draftPlayer });
    G.save();
    G.Story.play(G.Story.intro(), () => main.enterGame());
  };
  $('btn-back').onclick = () => showTitle();

  // ---------- story controls ----------
  $('story-ui').addEventListener('click', () => G.Story.advance());
  $('story-skip').addEventListener('click', (e) => { e.stopPropagation(); G.Story.finish(); });

  // ---------- areas not built yet ----------
  function drawUnbuilt(ctx, w, h, area) {
    const s = G.state, a = D.areas[area], t = main.t;
    if (area === 'cafe') {
      const sea=ctx.createLinearGradient(0,0,0,h);
      sea.addColorStop(0,'#38bdf8');sea.addColorStop(.52,'#a5e8dc');sea.addColorStop(.53,'#f4d28c');sea.addColorStop(1,'#d5a66a');
      ctx.fillStyle=sea;ctx.fillRect(0,0,w,h);
      const cx=w/2,cy=h*.58,S=Math.min(w/520,h/700);
      ctx.save();ctx.translate(cx,cy);ctx.scale(S,S);
      // Open-air garden restaurant under construction: no walls and no roof.
      ctx.fillStyle='#6c9c4e';ctx.beginPath();ctx.ellipse(0,18,220,105,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#c99558';ctx.beginPath();ctx.ellipse(0,8,182,78,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#80502d';ctx.lineWidth=13;ctx.lineCap='round';
      for(const x of [-155,155]){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,-220);ctx.stroke();}
      ctx.beginPath();ctx.moveTo(-160,-220);ctx.lineTo(160,-220);ctx.stroke();
      ctx.strokeStyle='#d6a66b';ctx.lineWidth=6;
      for(let x=-140;x<=140;x+=42){ctx.beginPath();ctx.moveTo(x,-220);ctx.lineTo(x+14,-165);ctx.stroke();}
      for(const x of [-185,185]){G.drawEmoji(ctx,'🌴',x,-105,88);G.drawEmoji(ctx,'🌺',x*.72,28,38);}
      for(const x of [-85,0,85]){
        ctx.fillStyle='#80502d';ctx.beginPath();ctx.ellipse(x,10,34,14,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#d6a66b';ctx.beginPath();ctx.ellipse(x,5,35,13,0,0,Math.PI*2);ctx.fill();
        G.drawEmoji(ctx,'🌼',x,0,22);
      }
      for(let x=-125;x<=125;x+=42){const glow=.6+.4*Math.sin(t*2+x);ctx.fillStyle='rgba(255,224,140,.35)';ctx.beginPath();ctx.arc(x,-190+Math.sin(x*.03)*10,12,0,Math.PI*2);ctx.fill();ctx.fillStyle=glow>.7?'#fff1b8':'#fbbf24';ctx.beginPath();ctx.arc(x,-190+Math.sin(x*.03)*10,4,0,Math.PI*2);ctx.fill();}
      G.drawEmoji(ctx,'🚧',-105,90,42);G.drawEmoji(ctx,'🚧',105,90,42);
      ctx.fillStyle='#fff7df';ctx.font='900 28px system-ui';ctx.textAlign='center';ctx.fillText('GARDEN RESTO & BAR',0,-260);
      ctx.fillStyle='#78350f';ctx.font='700 18px system-ui';ctx.fillText('A little island paradise is growing here',0,150);
      ctx.restore();    } else {
      ctx.fillStyle = '#86efac'; ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.5, S = Math.min(w / 500, h / 700);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(S, S);
      ctx.fillStyle = '#a8a29e'; ctx.beginPath(); ctx.ellipse(0, 0, 210, 120, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#78716c'; ctx.beginPath(); ctx.ellipse(0, 6, 185, 100, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#57534e'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(Math.cos(i * 2.1) * 110, Math.sin(i * 1.3) * 50, 22, 10, 0, 0, 7); ctx.fill(); }
      G.drawEmoji(ctx, '🦴', -60, 10, 40, { rot: 0.4 }); G.drawEmoji(ctx, '🥾', 70, -20, 36);
      G.drawEmoji(ctx, '🚧', -200, -90, 56); G.drawEmoji(ctx, '🚧', 200, -90, 56);
      ctx.restore();
    }
    const unlocked = s.level >= a.level;
    const by = h * 0.72 + Math.sin(t * 3) * 4;
    ctx.save();
    const text = unlocked ? `${area === 'cafe' ? '🔨 Rebuild' : '🧽 Restore'} for ${a.buildCost} 🪙` : `🔒 Unlocks at level ${a.level}`;
    ctx.font = '800 20px system-ui';
    const tw = ctx.measureText(text).width + 40;
    G.rr(ctx, w / 2 - tw / 2, by - 26, tw, 52, 26);
    ctx.fillStyle = unlocked ? '#16a34a' : '#475569'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    G.outlinedText(ctx, text, w / 2, by, 20);
    G.outlinedText(ctx, area === 'cafe' ? "Lola's Beach Café" : "Tomas' Fish Pond", w / 2, h * 0.2, 28, '#fff');
    G.outlinedText(ctx, unlocked ? 'Tap anywhere to start!' : 'Keep farming and finishing tasks!', w / 2, h * 0.2 + 34, 15, '#fff');
  }

  // ---------- title background ----------
  const titleState = { t: 0, lt: 0, li: 8, flags: { a2: -100, a3: -100, a5: -100 } };
  let titleScenes = null;

  // ---------- input ----------
  // Track gestures from the canvas, but listen for release on window. This avoids
  // losing taps when the browser cancels pointer capture or the finger leaves canvas.
  const pointers = new Map();
  let pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    G.unlockAudio();
    const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, maxTravel: 0, moved: false, multi: pointers.size > 0 };
    if (p.multi) for (const q of pointers.values()) q.multi = true;
    pointers.set(e.pointerId, p);
    if (main.mode === 'game' && main.tab === 'farm' && G.Garden && G.Garden.editing) { p.edit=true; G.Garden.pointerDown(e.clientX,e.clientY); return; }
    if (main.mode === 'game' && main.tab === 'farm') p.pan=true;
    if (main.mode === 'game' && main.tab === 'cafe' && G.state.cafe.built && G.Cafe && G.Cafe.pointerDown(e.clientX,e.clientY)) { p.cafeDrag=true; return; }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    }
  });
  window.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.maxTravel = Math.max(p.maxTravel, Math.hypot(p.x - p.sx, p.y - p.sy));
    if (p.maxTravel > (p.edit || p.pan ? 6 : 18)) p.moved = true;
    if(p.edit&&G.Garden){G.Garden.pointerMove(e.clientX,e.clientY,p.moved);return;}
    if(p.cafeDrag&&G.Cafe){if(p.moved)G.Cafe.pointerMove(e.clientX,e.clientY);return;}
    const onFarm = main.mode === 'game' && main.tab === 'farm';
    if (!onFarm) return;
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      G.Farm.zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch.d = d;
    } else if (p.pan && pointers.size === 1 && p.moved) {
      G.Farm.pan(dx, dy);
    }
  });
  const finishPointer = (e, cancelled) => {
    const p = pointers.get(e.pointerId); if (!p) return;
    p.maxTravel = Math.max(p.maxTravel, Math.hypot(e.clientX - p.sx, e.clientY - p.sy));
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if(p.edit&&G.Garden){if(!cancelled)G.Garden.pointerUp(e.clientX,e.clientY,p.maxTravel>6);return;}
    if(p.cafeDrag&&G.Cafe){G.Cafe.pointerUp(!cancelled&&p.maxTravel>18);return;}
    if (!cancelled && !p.multi && !p.moved && p.maxTravel <= 18 && pointers.size === 0) tap(e.clientX, e.clientY);
    if (pinch === null) for (const q of pointers.values()) q.moved = true;
  };
  window.addEventListener('pointerup', (e) => finishPointer(e, false));
  window.addEventListener('pointercancel', (e) => finishPointer(e, true));
  window.addEventListener('blur', () => { pointers.clear(); pinch = null; });
  canvas.addEventListener('wheel', (e) => {
    if (main.mode === 'game' && main.tab === 'farm') { e.preventDefault(); G.Farm.zoomAt(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY); }
  }, { passive: false });

  function tap(x, y) {
    if (main.mode !== 'game' || G.ui.open) return;
    const tab = main.tab, s = G.state;
    if (tab === 'farm') return G.Farm.onTap(x, y);
    if (tab === 'cafe') return s.cafe.built ? G.Cafe.onTap(x, y) : G.Cafe.build();
    if (tab === 'aqua') return s.aqua.built ? G.Aqua.onTap(x, y) : G.Aqua.build();
  }

  // keyboard (laptop): Space/Enter advances story, Esc closes popups
  window.addEventListener('keydown', (e) => {
    if (main.mode === 'story' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); G.Story.advance(); }
    if (e.key === 'Escape') G.ui.close();
  });

  // ---------- main loop ----------
  let last = performance.now();
  let lastRender = 0;
  let lastFrameError = '';
  const smallScreen = Math.min(window.innerWidth || 0, window.innerHeight || 0) < 700;
  const memoryLimited = (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  // A steady 30 fps on phones avoids rendering hundreds of animated canvas
  // details 60 times per second; desktop keeps a smoother 45 fps target.
  const frameInterval = 1000 / (smallScreen || memoryLimited ? 30 : 45);
  let worldClockRefresh = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; lastRender = now; return; }
    if (now - lastRender < frameInterval) return;
    try {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    lastRender = now;
    main.t += dt;
    if (main.mode === 'game') {
      if (G.World) G.World.update(dt);
      if (now - worldClockRefresh > 500 && G.World) {
        worldClockRefresh = now;
        const clock = G.World.display();
        $('world-clock-time').textContent = clock.time;
        $('world-clock-meta').textContent = `Day ${clock.day} · ${clock.season} · ${clock.weather}`;
      }
      if (main.tab === 'farm') G.Farm.update(dt);
      else if (main.tab === 'cafe') G.Cafe.update(dt);
      else if (main.tab === 'aqua') G.Aqua.update(dt);
    }
    if (main.mode === 'story') G.Story.update(dt);
    G.fx.update(dt);

    const { w, h } = main;
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.save();
    if (G.fx.shake > 0) ctx.translate(G.rand(-1, 1) * G.fx.shake * 12, G.rand(-1, 1) * G.fx.shake * 12);
    if (main.mode === 'story') G.Story.draw(ctx, w, h);
    else if (main.mode === 'game') {
      const s = G.state;
      if (main.tab === 'farm') G.Farm.draw(ctx, w, h);
      else if (main.tab === 'cafe') s.cafe.built ? G.Cafe.draw(ctx, w, h) : drawUnbuilt(ctx, w, h, 'cafe');
      else if (main.tab === 'aqua') s.aqua.built ? G.Aqua.draw(ctx, w, h) : drawUnbuilt(ctx, w, h, 'aqua');
      if (G.World) G.World.drawOverlay(ctx, w, h);
    } else {
      // title + create: animated island in the background
      titleScenes = titleScenes || G.Story.intro();
      titleState.t += dt;
      const S = Math.min(w / 580, h / 640);
      ctx.save(); ctx.translate(w / 2, h * 0.5); ctx.scale(S, S); ctx.translate(-400, -300);
      titleScenes[5].draw(ctx, titleState);
      ctx.restore();
      ctx.fillStyle = 'rgba(8,47,73,.25)'; ctx.fillRect(0, 0, w, h);
      if (main.mode === 'create' && Math.floor(main.t * 4) !== main._lastPv) { main._lastPv = Math.floor(main.t * 4); renderCreatePreviewsOnly(); }
    }
    ctx.restore();
    G.fx.draw(ctx, w, h);
    G.ui.flush();
    lastFrameError = '';
    } catch (error) {
      const message = error && error.stack ? error.stack : String(error);
      if (message !== lastFrameError) console.error('Lucky Castaway frame error:', error);
      lastFrameError = message;
    }
  }
  function renderCreatePreviewsOnly() {
    const p = G.draftPlayer;
    ['male', 'female'].forEach((g) => {
      const c = $('pv-' + g), x = c.getContext('2d');
      x.clearRect(0, 0, 120, 150);
      G.drawPerson(x, 60, 140, 1.0, { gender: g, skin: p.skin, hair: p.hair, shirt: g === 'male' ? '#3b82f6' : '#ec4899', mood: p.gender === g ? 'joy' : 'happy', t: main.t, armR: p.gender === g ? 2.4 + Math.sin(main.t * 6) * 0.3 : null });
    });
  }

  // ---------- saving ----------
  setInterval(() => { if (main.mode === 'game') G.save(); }, 4000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state) G.save(); });
  window.addEventListener('pagehide', () => G.state && G.save());

  // ---------- boot ----------
  G.ui.init();
  resize();
  showTitle();
  requestAnimationFrame(frame);

  // offline support / installable app
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
