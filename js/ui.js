/* Lucky Castaway - HTML user interface: HUD, tabs, menus, shops, quests, popups */
(function () {
  const G = window.G;
  const D = G.DATA;
  const $ = (id) => document.getElementById(id);
  const ui = (G.ui = { dirty: true, queue: [], open: false });

  // ---------- HUD ----------
  ui.refresh = () => (ui.dirty = true);
  ui.flush = () => {
    if (!ui.dirty || !G.state) return;
    ui.dirty = false;
    const s = G.state;
    $('hud-coins').querySelector('span').textContent = G.fmt(s.coins);
    $('hud-gems').querySelector('span').textContent = G.fmt(s.gems);
    $('hud-level').textContent = s.level;
    $('hud-name').textContent = s.player.name;
    const need = D.xpFor(s.level);
    $('hud-xp').style.width = Math.min(100, (s.xp / need) * 100) + '%';
    $('hud-xptext').textContent = `${s.xp}/${need} XP`;
    document.querySelectorAll('#tabs button').forEach((b) => {
      const a = D.areas[b.dataset.tab];
      b.classList.toggle('locked', !!a && s.level < a.level);
      b.classList.toggle('active', b.dataset.tab === G.main.tab);
    });
    const ready = G.quests.readyCount();
    const badge = $('quest-badge');
    badge.textContent = ready;
    badge.style.display = ready ? '' : 'none';
    ui.renderActions();
  };
  ui.drawAvatar = () => {
    const c = $('hud-avatar-canvas'), x = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = 48 * dpr; c.height = 48 * dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, 48, 48);
    G.drawPerson(x, 24, 118, 1.15, G.playerLook({ noShadow: true, mood: 'happy' }));
  };

  ui.renderActions = () => {
    const el = $('actions');
    const tab = G.main.tab;
    let acts = [];
    if (tab === 'farm') acts = G.Farm.actions();
    if (tab === 'cafe' && G.state.cafe.built) acts = G.Cafe.actions();
    if (tab === 'aqua' && G.state.aqua.built) acts = G.Aqua.actions();
    const sig = tab + acts.map((a) => a.label + (a.level && G.state.level < a.level ? 'L' : '')).join();
    if (sig === ui._actSig) return;
    ui._actSig = sig;
    el.innerHTML = '';
    acts.forEach((a) => {
      const b = document.createElement('button');
      const locked = a.level && G.state.level < a.level;
      b.className = 'act' + (locked ? ' locked' : '');
      b.innerHTML = `<span class="ai">${a.icon}</span><span>${locked ? '🔒 Lv ' + a.level : a.label}</span>`;
      b.onclick = (e) => { e.stopPropagation(); G.sfx('tap'); if (locked) return ui.toast(`${a.label} unlocks at level ${a.level}`); a.f(); };
      el.appendChild(b);
    });
  };

  // ---------- toasts ----------
  ui.toast = (msg) => {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toasts').appendChild(el);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => el.classList.add('out'), 2300);
    setTimeout(() => el.remove(), 2800);
  };

  // ---------- modal system ----------
  ui.modal = (opts) => {
    if (ui.open && opts.queue) { ui.queue.push(opts); return; }
    ui.open = true;
    ui._cur = opts;
    $('modal-title').textContent = opts.title || '';
    $('modal-body').innerHTML = opts.body || '';
    const foot = $('modal-foot');
    foot.innerHTML = '';
    (opts.buttons || []).forEach((b) => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || '');
      btn.innerHTML = b.label;
      btn.onclick = () => { G.sfx('tap'); if (!b.keep) ui.close(); b.f && b.f(); };
      foot.appendChild(btn);
    });
    foot.style.display = (opts.buttons || []).length ? '' : 'none';
    $('modal').classList.remove('hidden');
    $('modal').classList.toggle('center', !!opts.center);
    $('modal-sheet').scrollTop = 0;
    opts.onMount && opts.onMount($('modal-body'));
  };
  ui.close = () => {
    if (!ui.open) return;
    const cur = ui._cur;
    ui.open = false; ui._cur = null;
    clearInterval(ui._timer);
    $('modal').classList.add('hidden');
    cur && cur.onClose && cur.onClose();
    if (ui.queue.length) setTimeout(() => ui.modal(ui.queue.shift()), 150);
  };
  ui.confirm = (title, html, okLabel, onOk) =>
    ui.modal({ title, body: `<div class="center-text">${html}</div>`, center: true, buttons: [{ label: 'Cancel', cls: 'ghost' }, { label: okLabel, cls: 'primary', f: onOk }] });

  function cardsHtml(list) { return `<div class="cards">${list.join('')}</div>`; }

  // ---------- pickers & shops ----------
  ui.seedPicker = (cb, toolMode) => {
    const s = G.state;
    const cards = D.crops.map((c) => {
      const locked = s.level < c.level;
      return `<button class="card ${locked ? 'locked' : ''}" data-id="${c.id}">
        <div class="ic">${c.icon}</div><div class="nm">${c.name}</div>
        <div class="meta">🪙 ${c.cost} · ⏱ ${G.fmtTime(c.time)}</div>
        <div class="meta">➜ ${c.yield}${c.icon} · +${c.xp} XP</div>
        ${locked ? `<div class="lock">🔒 Lv ${c.level}</div>` : ''}</button>`;
    });
    const top = toolMode ? `<label class="check"><input type="checkbox" id="plant-all"> Plant on <b>all</b> empty plots</label>` : '';
    ui.modal({
      title: '🌱 Choose a seed', body: top + cardsHtml(cards),
      onMount: (el) => el.querySelectorAll('.card').forEach((b) => (b.onclick = () => {
        const c = D.crop(b.dataset.id);
        if (s.level < c.level) { G.sfx('error'); return ui.toast(`${c.name} unlocks at level ${c.level}`); }
        const all = toolMode && $('plant-all') && $('plant-all').checked;
        ui.close();
        if (all) { G.Farm.plantAll(c.id); G.Farm.setTool({ type: 'seed', id: c.id }); }
        else { cb(c.id); if (toolMode) ui.toast(`Tap empty plots to plant ${c.icon}`); }
      })),
    });
  };

  ui.dishPicker = (cb) => {
    const s = G.state;
    const cards = D.dishes.map((d) => {
      const locked = s.level < d.level;
      const ing = Object.keys(d.ing).map((k) => `<span class="${G.count(k) >= d.ing[k] ? 'ok' : 'no'}">${D.item(k).icon}${G.count(k)}/${d.ing[k]}</span>`).join(' ');
      const can = !locked && G.hasItems(d.ing);
      return `<button class="card ${locked ? 'locked' : ''} ${cb && !can && !locked ? 'dim' : ''}" data-id="${d.id}">
        <div class="ic">${d.icon}</div><div class="nm">${d.name}</div>
        <div class="meta ing">${ing}</div>
        <div class="meta">⏱ ${G.fmtTime(d.time)} · ${d.servings} servings</div>
        <div class="meta">🪙 ${d.price} each · +${d.xp} XP</div>
        ${locked ? `<div class="lock">🔒 Lv ${d.level}</div>` : ''}</button>`;
    });
    ui.modal({
      title: cb ? '🍳 What should we cook?' : '📖 Recipe Book', body: cardsHtml(cards),
      onMount: (el) => el.querySelectorAll('.card').forEach((b) => (b.onclick = () => {
        const d = D.dish(b.dataset.id);
        if (s.level < d.level) { G.sfx('error'); return ui.toast(`${d.name} unlocks at level ${d.level}`); }
        if (!cb) return ui.toast(`Tap an empty stove to cook ${d.icon}`);
        if (!G.hasItems(d.ing)) { G.sfx('error'); return ui.toast(`Need ${G.missingText(d.ing)} more. Check the farm!`); }
        ui.close(); cb(d.id);
      })),
    });
  };

  ui.fishShop = () => {
    const s = G.state;
    const cards = D.fish.map((f) => {
      const locked = s.level < f.level;
      return `<button class="card ${locked ? 'locked' : ''}" data-id="${f.id}">
        <div class="ic">${f.icon}</div><div class="nm">${f.name}</div>
        <div class="meta">🪙 ${G.fmt(f.cost)}</div>
        <div class="meta">Drops up to ${f.coin}🪙 / ${G.fmtTime(f.interval)}</div>
        ${locked ? `<div class="lock">🔒 Lv ${f.level}</div>` : ''}</button>`;
    });
    ui.modal({
      title: `🐠 Fish Shop (${s.aqua.fish.length}/${D.tankCap[s.aqua.cap]})`,
      body: `<p class="hint">Feed fish to grow them: baby ➜ teen ➜ adult. Adults drop the most coins!</p>` + cardsHtml(cards),
      onMount: (el) => el.querySelectorAll('.card').forEach((b) => (b.onclick = () => {
        const f = D.fishType(b.dataset.id);
        if (s.level < f.level) { G.sfx('error'); return ui.toast(`${f.name} unlocks at level ${f.level}`); }
        ui.close(); G.Aqua.buyFish(f.id);
      })),
    });
  };
  ui.islandDecorShop = () => {
    const s=G.state;
    const cards=D.islandDecor.map(d=>{
      const owned=s.decorInventory[d.id]||0,placed=s.islandDecorations.filter(x=>x.id===d.id).length,locked=s.level<d.level;
      const action=owned?'📦 Place from storage ×'+owned:'🪙 '+G.fmt(d.cost);
      return '<button class="card '+(locked?'locked':'')+'" data-id="'+d.id+'"><div class="ic">'+d.icon+'</div><div class="nm">'+d.name+'</div><div class="meta">'+action+'</div><div class="meta">Placed: '+placed+'</div>'+(locked?'<div class="lock">🔒 Lv '+d.level+'</div>':'')+'</button>';
    });
    ui.modal({title:'🌴 Island Decoration Shop',body:'<p class="hint">Buy a piece, then drag it onto an open patch of island. In Edit Island mode, drag placed decorations to move them or tap one to pick it up.</p>'+cardsHtml(cards),
      onMount:el=>el.querySelectorAll('.card').forEach(b=>b.onclick=()=>{
        const d=D.islandDecor.find(x=>x.id===b.dataset.id);if(!d)return;
        if(s.level<d.level)return ui.toast(d.name+' unlocks at level '+d.level+'.');
        ui.close();
        if((s.decorInventory[d.id]||0)>0)G.Garden.beginPlace(d.id);else G.Garden.buy(d.id);
      })
    });
  };
  ui.decorItemMenu = (index) => {
    const item=G.state.islandDecorations[index],d=item&&D.islandDecor.find(x=>x.id===item.id);if(!d)return;
    ui.modal({title:d.name,body:'<div class="center-text"><div class="big-emoji">'+d.icon+'</div>Pick this decoration up and return it to storage?</div>',
      buttons:[{label:'Keep it',cls:'ghost'},{label:'Pick up',cls:'primary',f:()=>G.Garden.pickup(index)}]
    });
  };

  ui.decorShop = () => {
    const s = G.state;
    const cards = D.decor.map((d) => {
      const locked = s.level < d.level, owned = s.aqua.decor.includes(d.id);
      return `<button class="card ${locked ? 'locked' : ''} ${owned ? 'owned' : ''}" data-id="${d.id}">
        <div class="ic">${d.icon}</div><div class="nm">${d.name}</div>
        <div class="meta">${owned ? '✅ Placed' : '🪙 ' + G.fmt(d.cost)}</div>
        <div class="meta">+${d.bonus}% fish coins</div>
        ${locked ? `<div class="lock">🔒 Lv ${d.level}</div>` : ''}</button>`;
    });
    ui.modal({
      title: '🍄 Fish Pond Decorations', body: cardsHtml(cards),
      onMount: (el) => el.querySelectorAll('.card').forEach((b) => (b.onclick = () => {
        const d = D.decorType(b.dataset.id);
        if (s.level < d.level) { G.sfx('error'); return ui.toast(`${d.name} unlocks at level ${d.level}`); }
        ui.close(); G.Aqua.buyDecor(d.id);
      })),
    });
  };

  ui.timerModal = (icon, name, endsAt, onSkip) => {
    const left = () => Math.max(0, (endsAt - G.now()) / 1000);
    const cost = G.skipCost(left());
    ui.modal({
      title: name, center: true,
      body: `<div class="center-text"><div class="big-emoji">${icon}</div>Ready in <b id="tm-left">${G.fmtTime(left())}</b></div>`,
      buttons: [{ label: 'OK', cls: 'ghost' }, { label: `Finish now ${cost} 💎`, cls: 'gem', f: () => { if (G.spendGems(G.skipCost(left()))) { onSkip(); G.sfx('ding'); } } }],
      onMount: () => { ui._timer = setInterval(() => { const e = $('tm-left'); if (e) e.textContent = G.fmtTime(left()); if (left() <= 0) ui.close(); }, 250); },
    });
  };

  // ---------- storage / market ----------
  ui.storage = () => {
    const s = G.state;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0);
    const cards = ids.map((id) => { const it = D.item(id); return `<button class="card" data-id="${id}"><div class="ic">${it.icon}</div><div class="nm">${it.name}</div><div class="meta big">×${s.inv[id]}</div><div class="meta">Sell: ${Math.round(it.sell * 1.35)}🪙 each</div></button>`; });
    const counter = Object.keys(s.cafe.counter).filter((k) => s.cafe.counter[k] > 0).map((k) => `${D.dish(k).icon}×${s.cafe.counter[k]}`).join('  ');
    ui.modal({
      title: '📦 Storage Barn',
      body: (ids.length ? `<p class="hint">Tap an item to sell it at the village market.</p>` + cardsHtml(cards) : '<p class="center-text">Your barn is empty. Go harvest something! 🌾</p>') +
        (counter ? `<h3>☕ On the café counter</h3><p class="counter-line">${counter}</p>` : ''),
      onMount: (el) => el.querySelectorAll('.card').forEach((b) => (b.onclick = () => ui.sell(b.dataset.id))),
    });
  };
  ui.sell = (id) => {
    const it = D.item(id), have = G.count(id);
    const sellN = (n) => { n = Math.min(n, G.count(id)); if (n <= 0) return; const payout = Math.round(n * it.sell * 1.35); G.state.inv[id] -= n; G.addCoins(payout); G.track('sell', id, n); G.sfx('coin'); ui.toast(`Sold ${n} ${it.icon} for ${payout} 🪙`); ui.storage(); };
    ui.modal({
      title: `Sell ${it.name}`, center: true,
      body: `<div class="center-text"><div class="big-emoji">${it.icon}</div>You have <b>${have}</b>. Market price: <b>${Math.round(it.sell * 1.35)} 🪙</b> each.<br><small>Tip: cooking dishes earns much more!</small></div>`,
      buttons: [{ label: 'Back', cls: 'ghost', f: () => ui.storage() }, { label: `Sell 1`, f: () => sellN(1) }, { label: `Sell all (${Math.round(have * it.sell * 1.35)}🪙)`, cls: 'primary', f: () => sellN(have) }],
    });
  };

  // ---------- quests ----------
  function goalText(g) {
    const n = g.n;
    if (g.t === 'harvest') return `Harvest ${n} ${D.item(g.id).icon} ${D.item(g.id).name}`;
    if (g.t === 'collect') return `Collect ${n} ${D.item(g.id).icon} ${D.item(g.id).name}`;
    if (g.t === 'cook') return `Cook ${D.dish(g.id).icon} ${D.dish(g.id).name} ×${n}`;
    if (g.t === 'serve') return `Serve ${n} customers 🍽️`;
    if (g.t === 'feed') return `Feed fish ${n} times 🍤`;
    if (g.t === 'buyFish') return `Buy ${n} fish 🐠`;
    if (g.t === 'level') return `Reach level ${n} ⭐`;
    if (g.t === 'fishcoins') return `Collect ${n} 🪙 from fish`;
    if (g.t === 'sell') return `Sell ${n} ${g.id ? D.item(g.id).icon+' '+D.item(g.id).name : 'items'}`;
    if (g.t === 'water') return `Water ${n} growing crops 💧`;
    if (g.t === 'buy') {
      const names = { plot: 'Clear a farm plot 🪓', cafe: 'Rebuild the Café ☕', aqua: 'Restore the Fish Pond 🌊', stove: 'Buy a new stove 🔥', table: 'Buy a new table 🪑', decor: 'Buy fish pond decorations 🍄', tank: 'Expand the Fish Pond 🌊', waiter: 'Hire a waiter 🤵' };
      const p = D.prod(g.id);
      return (p ? `Build the ${p.name} ${p.icon}` : names[g.id] || g.id) + (n > 1 ? ` ×${n}` : '');
    }
    return g.t;
  }
  ui.quests = () => {
    const Q = G.state.quests;
    const html = Q.active.map((qa) => {
      const q = G.quests.def(qa), v = D.villagers[q.giver];
      const done = G.quests.complete(q);
      const goals = q.goals.map((g) => { const p = G.quests.progress(q, g); return `<div class="goal ${p >= g.n ? 'ok' : ''}"><span>${goalText(g)}</span><span class="gp">${Math.max(0, p)}/${g.n}</span><div class="gbar"><div style="width:${(Math.max(0, p) / g.n) * 100}%"></div></div></div>`; }).join('');
      const r = q.reward;
      return `<div class="quest ${done ? 'done' : ''}"><div class="qhead"><div class="qv">${v.icon}</div><div><div class="qt">${q.title}</div><div class="qg">${v.name}</div></div></div>
        <p class="qtext">${q.text}</p>${goals}
        <div class="qfoot"><span class="reward">🎁 ${r.coins ? r.coins + '🪙 ' : ''}${r.gems ? r.gems + '💎 ' : ''}${r.xp}XP</span>
        ${done ? `<button class="btn primary claim" data-id="${qa.id}">Claim!</button>` : ''}</div></div>`;
    }).join('');
    ui.modal({
      title: '📜 Island Tasks', body: html || '<p class="center-text">No tasks right now. Level up to unlock more!</p>',
      onMount: (el) => el.querySelectorAll('.claim').forEach((b) => (b.onclick = () => { G.quests.claim(b.dataset.id); if (ui.open && ui._cur && ui._cur.title === '📜 Island Tasks') ui.quests(); })),
    });
  };
  ui.questIntro = (q) => {
    const v = D.villagers[q.giver];
    G.speak(q.text,{gender:v.gender||'male',rate:q.giver==='kiko'?.96:.90});
    ui.modal({
      queue: true, center: true, title: '📜 New Task',
      body: `<div class="center-text"><div class="big-emoji bob">${v.icon}</div><b>${v.name}</b><div class="speech">“${q.text}”</div><div class="qt">${q.title}</div>${q.goals.map((g) => `<div class="goal-mini">• ${goalText(g)}</div>`).join('')}</div>`,
      buttons: [{ label: "Let's do it!", cls: 'primary' }],
    });
  };

  // ---------- level up ----------
  ui.levelUp = (lv, coins, gems) => {
    G.sfx('levelup');
    G.fx.confetti(G.main.w, G.main.h, 100);
    const un = [
      ...D.crops.filter((x) => x.level === lv), ...D.dishes.filter((x) => x.level === lv), ...D.producers.filter((x) => x.level === lv),
      ...D.fish.filter((x) => x.level === lv), ...D.decor.filter((x) => x.level === lv),
    ];
    if (D.areas.cafe.level === lv) un.push({ icon: '☕', name: 'Beach Café' });
    if (D.areas.aqua.level === lv) un.push({ icon: '🌊', name: 'Fish Pond' });
    if (D.waiter.level === lv) un.push({ icon: '🤵', name: 'Waiter' });
    if (lv === 3) un.push({ icon: '🧺', name: 'Harvest All' });
    ui.modal({
      queue: true, center: true, title: '',
      body: `<div class="center-text"><div class="lvl-burst">⭐<span>${lv}</span></div><h2 class="lvl-title">LEVEL UP!</h2>
        <div class="rewards"><span>+${coins} 🪙</span><span>+${gems} 💎</span></div>
        ${un.length ? `<h3>New unlocks</h3><div class="unlocks">${un.map((u) => `<div><div class="ic">${u.icon}</div>${u.name}</div>`).join('')}</div>` : ''}</div>`,
      buttons: [{ label: 'Awesome!', cls: 'primary' }],
    });
  };

  // ---------- daily bonus ----------
  ui.daily = () => {
    const s = G.state;
    const day = (d) => d.toISOString().slice(0, 10);
    const today = day(new Date()), yest = day(new Date(Date.now() - 864e5));
    if (s.daily.last === today) return;
    s.daily.streak = s.daily.last === yest ? s.daily.streak + 1 : 1;
    s.daily.last = today;
    const k = ((s.daily.streak - 1) % 7) + 1;
    const coins = 25 * k, gems = k === 7 ? 5 : 0;
    G.addCoins(coins); if (gems) G.addGems(gems);
    const days = [1, 2, 3, 4, 5, 6, 7].map((d) => `<div class="day ${d < k ? 'got' : d === k ? 'today' : ''}">Day ${d}<br>${d === 7 ? '💎' : '🪙'}</div>`).join('');
    ui.modal({ queue: true, center: true, title: '🎁 Daily Island Gift', body: `<div class="center-text"><div class="days">${days}</div>Day ${k} streak reward:<div class="rewards"><span>+${coins} 🪙</span>${gems ? `<span>+${gems} 💎</span>` : ''}</div><small>Come back tomorrow for more!</small></div>`, buttons: [{ label: 'Collect', cls: 'primary', f: () => G.sfx('coin') }] });
  };

  // ---------- settings ----------
  ui.settings = () => {
    const s = G.state;
    ui.modal({
      title: '⚙️ Settings',
      body: `<div class="settings">
        <label>Name <input id="set-name" maxlength="14" value="${G.esc(s.player.name)}"></label>
        <button class="btn primary" id="set-wardrobe">👗 Character Wardrobe &amp; Customization</button>
        <button class="btn" id="set-sound">${s.settings.mute ? '🔇 Sound: OFF' : '🔊 Sound: ON'}</button>
        <button class="btn" id="set-voice">${s.settings.voice ? '🗣️ Character Voices: ON' : '🔕 Character Voices: OFF'}</button>
        <p class="hint">Character voices use your device's built-in speech engine. Available voices and accents vary by browser and phone.</p>
        <button class="btn" id="set-intro">🎬 Replay the story</button>
        <button class="btn" id="set-export">💾 Copy save code</button>
        <button class="btn" id="set-import">📥 Load save code</button>
        <button class="btn danger" id="set-reset">🗑️ Start over</button>
        <p class="hint">Your game saves automatically on this device. Use a save code to move your island to another device.</p>
        <p class="hint">Lucky Castaway v1.0</p></div>`,
      onMount: () => {
        $('set-name').onchange = (e) => { s.player.name = e.target.value.trim().slice(0, 14) || s.player.name; ui.refresh(); G.save(); };
        $('set-wardrobe').onclick = () => ui.wardrobe();
        $('set-sound').onclick = () => {
          s.settings.mute = !s.settings.mute;
          $('set-sound').textContent = s.settings.mute ? '🔇 Sound: OFF' : '🔊 Sound: ON';
          G.setMusicEnabled(!s.settings.mute);
          if (!s.settings.mute) G.unlockAudio();
        };
        $('set-voice').onclick = () => {
          s.settings.voice = !s.settings.voice;
          $('set-voice').textContent = s.settings.voice ? '🗣️ Character Voices: ON' : '🔕 Character Voices: OFF';
          if (s.settings.voice) { G.unlockAudio(); G.speak('Hello! Welcome back to our island!'); }
          G.save();
        };
        $('set-intro').onclick = () => { ui.close(); G.Story.play(G.Story.intro(), () => G.main.enterGame()); };
        $('set-export').onclick = () => {
          const code = G.exportSave();
          ui.modal({ title: '💾 Save code', body: `<p class="hint">Copy this code and paste it on another device (Settings ➜ Load save code).</p><textarea class="code" readonly>${code}</textarea>`, buttons: [{ label: 'Copy', cls: 'primary', keep: true, f: () => { navigator.clipboard && navigator.clipboard.writeText(code); ui.toast('Copied!'); } }, { label: 'Close', cls: 'ghost' }] });
        };
        $('set-import').onclick = () => {
          ui.modal({ title: '📥 Load save code', body: `<textarea class="code" id="imp" placeholder="Paste your save code here"></textarea>`, buttons: [{ label: 'Cancel', cls: 'ghost' }, { label: 'Load', cls: 'primary', f: () => { try { G.importSave($('imp').value); location.reload(); } catch (e) { ui.toast('That save code is not valid 😕'); } } }] });
          // value must be read before close; keep reference
          const ta = $('imp'); ta.oninput = () => (ta.dataset.v = ta.value);
        };
        $('set-reset').onclick = () => ui.confirm('Start over?', '<div class="big-emoji">⚠️</div>This deletes your island forever!', 'Delete everything', () => { G.state = null; G.wipeSave(); location.reload(); });
      },
    });
  };

  // Character wardrobe with persistent unlocks and a live player preview.
  ui.wardrobe = (category) => {
    const s=G.state,p=s.player,active=category||ui._wardrobeCategory||'hairStyle';ui._wardrobeCategory=active;
    const tabs=D.cosmeticCategories.map(c=>'<button class="wardrobe-tab '+(c.id===active?'active':'')+'" data-cat="'+c.id+'">'+c.label+'</button>').join('');
    const items=D.cosmetics.filter(x=>x.category===active).map(item=>{const owned=p.unlockedCosmetics.includes(item.id),selected=p[active]===item.value,locked=s.level<item.level;const status=selected?'Equipped':owned?'Owned':locked?'🔒 Level '+item.level:'🪙 '+G.fmt(item.cost);return '<button class="wardrobe-item '+(selected?'selected ':'')+(!owned?'not-owned':'')+'" data-item="'+item.id+'"><span class="wardrobe-icon">'+item.icon+'</span><b>'+item.label+'</b><small>'+status+'</small></button>';}).join('');
    ui.modal({title:'✨ Character Wardrobe',body:'<div class="wardrobe-preview"><canvas id="wardrobe-preview" width="180" height="210"></canvas><div><b>'+G.esc(p.name)+'</b><p class="hint">Mix and match your island look. Unlock new styles as you level up.</p></div></div><div class="wardrobe-tabs">'+tabs+'</div><div class="wardrobe-grid">'+items+'</div>',
      onMount:(el)=>{const canvas=el.querySelector('#wardrobe-preview'),ctx=canvas.getContext('2d');const draw=()=>{const dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=180*dpr;canvas.height=210*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,180,210);ctx.fillStyle='#dff4ed';ctx.beginPath();ctx.ellipse(90,185,65,12,0,0,Math.PI*2);ctx.fill();G.drawPerson(ctx,90,185,1.35,G.playerLook({t:G.main.t,mood:'happy'}));};draw();
        el.querySelectorAll('.wardrobe-tab').forEach(b=>b.onclick=()=>ui.wardrobe(b.dataset.cat));
        el.querySelectorAll('.wardrobe-item').forEach(b=>b.onclick=()=>{const item=D.cosmetics.find(x=>x.id===b.dataset.item);if(!item)return;const owned=p.unlockedCosmetics.includes(item.id);if(!owned){if(s.level<item.level)return ui.toast(item.label+' unlocks at level '+item.level+'.');if(!G.spendCoins(item.cost))return;p.unlockedCosmetics.push(item.id);G.sfx('coin');}p[item.category]=item.value;if(item.category==='outfitColor')p.shirt=item.value;G.save();G.ui.drawAvatar();G.ui.refresh();G.fx.sparkle(G.main.w/2,G.main.h/2,12);ui.wardrobe(active);ui.toast(item.label+(owned?' equipped':' unlocked and equipped')+'! ✨');});
      }
    });
  };
  // ---------- wire static buttons ----------
  ui.init = () => {
    $('modal-x').onclick = () => { G.sfx('tap'); ui.close(); };
    $('modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') ui.close(); });
    $('btn-settings').onclick = () => { G.sfx('tap'); ui.settings(); };
    $('hud-coins').onclick = () => ui.toast('🪙 Earn coins by serving customers, collecting from fish and selling crops.');
    $('hud-gems').onclick = () => ui.toast('💎 Gems come from level-ups, tasks and daily gifts. Use them to finish timers instantly!');
    document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); G.sfx('tap');
      const t = b.dataset.tab;
      if (t === 'quests') return ui.quests();
      if (t === 'storage') return ui.storage();
      G.main.switchTab(t);
    }));
  };
})();
