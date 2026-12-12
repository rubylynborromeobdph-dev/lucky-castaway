/* Lucky Castaway - game state, saving, economy helpers */
(function () {
  const G = window.G;
  const D = G.DATA;
  const SAVE_KEY = 'luckyCastaway_save_v1';

  G.newState = (player) => {
    const s = {
      v: 1,
      created: Date.now(),
      player: Object.assign({hairStyle:'swept',faceShape:'round',eyeStyle:'soft',eyeColor:'#493047',mouthStyle:'smile',outfit:'casual',outfitColor:player && player.gender==='female'?'#ec4899':'#3b82f6',unlockedCosmetics:['hair_swept','hair_dark','face_round','eyes_soft','iris_brown','mouth_smile','outfit_casual','color_blue','color_pink']},player), // persistent player appearance
      introDone: false,
      endingSeen: false,
      coins: 150,
      gems: 10,
      xp: 0,
      level: 1,
      inv: { wheat: 3 },
      plots: [],
      islandExpansions: 0,
      farmUpgrades: { irrigation: 0, compost: 0 },
      producers: {},
      cafe: { built: false, stoves: [{ dish: null, t: 0 }], tables: 2, counter: {}, waiter: false },
      aqua: { built: false, cap: 0, fish: [], decor: [] },
      islandDecorations: [],
      islandLayout: { version: 2, plots: {}, producers: {}, buildings: {}, palms: {} },
      lagoonFishingReadyAt: 0,
      decorInventory: {},
      quests: { active: [], done: [], gen: 0 },
      stats: {},
      daily: { last: '', streak: 0 },
      settings: { mute: false, voice: false },
      world: { elapsed: 0, weather: 'clear', weatherTimer: 135 },
    };
    for (let i = 0; i < D.maxPlots; i++) s.plots.push({ owned: i < D.startPlots, crop: null, t: 0 });
    D.producers.forEach((p) => (s.producers[p.id] = { owned: false, t: 0, running: false }));
    return s;
  };

  G.save = () => {
    if (!G.state) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.state)); } catch (e) { /* storage full/blocked */ }
  };
  G.load = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      // fill in anything missing from older saves
      const fresh = G.newState(s.player);
      for (const k in fresh) if (s[k] === undefined) s[k] = fresh[k];
      s.settings = Object.assign({ mute: false, voice: false }, s.settings || {});
      s.world = Object.assign({ elapsed: 0, weather: 'clear', weatherTimer: 135 }, s.world || {});
      s.world.elapsed = Math.max(0, Number(s.world.elapsed) || 0);
      s.world.weather = ['clear','cloudy','rain','storm'].includes(s.world.weather) ? s.world.weather : 'clear';
      s.world.weatherTimer = Math.max(0, Math.min(240, Number(s.world.weatherTimer) || 135));
      s.lagoonFishingReadyAt = Math.max(0, Number(s.lagoonFishingReadyAt) || 0);
      // Normalize café saves from older builds before the renderer or touch
      // handlers use them. Preserve valid recipes, stock and purchased upgrades.
      s.cafe = Object.assign({}, fresh.cafe, s.cafe || {});
      const savedStoves = Array.isArray(s.cafe.stoves) ? s.cafe.stoves : [];
      s.cafe.stoves = savedStoves.slice(0, D.maxStoves).map((st) => {
        const dish = st && D.dish(st.dish) ? st.dish : null;
        const end = Number(st && st.t);
        const start = Number(st && st.startedAt);
        return { dish, t: dish && Number.isFinite(end) ? end : 0, startedAt: dish && Number.isFinite(start) ? start : 0 };
      });
      if (!s.cafe.stoves.length) s.cafe.stoves = [{ dish: null, t: 0, startedAt: 0 }];
      const oldCounter = s.cafe.counter && typeof s.cafe.counter === 'object' ? s.cafe.counter : {};
      s.cafe.counter = {};
      D.dishes.forEach((d) => {
        const rawAmount = Number(oldCounter[d.id]);
        const amount = Number.isFinite(rawAmount) ? Math.max(0, Math.floor(rawAmount)) : 0;
        if (amount > 0) s.cafe.counter[d.id] = amount;
      });
      s.cafe.tables = Math.max(2, Math.min(D.maxTables, Math.floor(Number(s.cafe.tables) || 2)));
      s.cafe.built = !!s.cafe.built;
      s.cafe.waiter = !!s.cafe.waiter;
      s.player = Object.assign({hairStyle:'swept',faceShape:'round',eyeStyle:'soft',eyeColor:'#493047',mouthStyle:'smile',outfit:'casual',outfitColor:s.player.gender==='female'?'#ec4899':'#3b82f6',unlockedCosmetics:['hair_swept','hair_dark','face_round','eyes_soft','iris_brown','mouth_smile','outfit_casual','color_blue','color_pink']},s.player||{});
      s.player.unlockedCosmetics = Array.isArray(s.player.unlockedCosmetics) ? s.player.unlockedCosmetics : ['hair_swept','face_round','eyes_soft','iris_brown','mouth_smile','outfit_casual'];
      s.islandExpansions = Math.max(0, Math.min(4, Number(s.islandExpansions) || 0));
      s.islandDecorations = Array.isArray(s.islandDecorations) ? s.islandDecorations.filter(x=>x&&typeof x.id==='string'&&Number.isFinite(Number(x.i))&&Number.isFinite(Number(x.j))).map(x=>({id:x.id,i:Math.round(Number(x.i)),j:Math.round(Number(x.j))})) : [];
      s.islandLayout = Object.assign({version:0,plots:{},producers:{},buildings:{},palms:{}},s.islandLayout||{});
      // One-time map migration: move old-save buildings and farm plots into the
      // new reference-inspired district layout without touching crops, inventory,
      // coins, quests, character identity or other progression.
      if (Number(s.islandLayout.version||0) < 2) {
        s.islandLayout = {version:2,plots:{},producers:{},buildings:{},palms:{}};
      }
      ['plots','producers','buildings','palms'].forEach(group=>{if(!s.islandLayout[group]||typeof s.islandLayout[group]!=='object')s.islandLayout[group]={};Object.keys(s.islandLayout[group]).forEach(id=>{const p=s.islandLayout[group][id];if(!Array.isArray(p)||p.length<2||!Number.isFinite(Number(p[0]))||!Number.isFinite(Number(p[1])))delete s.islandLayout[group][id];else s.islandLayout[group][id]=[Math.round(Number(p[0])),Math.round(Number(p[1]))];});});
      s.decorInventory = s.decorInventory&&typeof s.decorInventory==='object'?s.decorInventory:{};
      Object.keys(s.decorInventory).forEach(id=>{s.decorInventory[id]=Math.max(0,Math.floor(Number(s.decorInventory[id])||0));});
      s.farmUpgrades = Object.assign({ irrigation: 0, compost: 0 }, s.farmUpgrades || {});
      s.farmUpgrades.irrigation = Math.max(0, Math.min(3, Number(s.farmUpgrades.irrigation) || 0));
      s.farmUpgrades.compost = Math.max(0, Math.min(3, Number(s.farmUpgrades.compost) || 0));
      D.producers.forEach((p) => { if (!s.producers[p.id]) s.producers[p.id] = { owned: false, t: 0, running: false }; });
      while (s.plots.length < D.maxPlots) s.plots.push({ owned: false, crop: null, t: 0 });
      return s;
    } catch (e) { return null; }
  };
  G.hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } };
  G.wipeSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } };
  G.exportSave = () => btoa(unescape(encodeURIComponent(JSON.stringify(G.state))));
  G.importSave = (code) => {
    const s = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (!s || !s.player || !s.plots) throw new Error('bad save');
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  };

  // ---------- economy ----------
  G.count = (id) => G.state.inv[id] || 0;
  G.addItem = (id, n) => { G.state.inv[id] = (G.state.inv[id] || 0) + n; G.ui && G.ui.refresh(); };
  G.hasItems = (req) => Object.keys(req).every((k) => G.count(k) >= req[k]);
  G.takeItems = (req) => {
    if (!G.hasItems(req)) return false;
    for (const k in req) G.state.inv[k] -= req[k];
    return true;
  };
  G.missingText = (req) =>
    Object.keys(req).filter((k) => G.count(k) < req[k]).map((k) => `${req[k] - G.count(k)} ${D.item(k).icon}`).join(', ');

  G.spendCoins = (n) => {
    if (G.state.coins < n) { G.ui.toast(`Not enough coins! Need ${G.fmt(n)} 🪙`); G.sfx('error'); return false; }
    G.state.coins -= n; G.ui.refresh(); return true;
  };
  G.spendGems = (n) => {
    if (G.state.gems < n) { G.ui.toast(`Not enough gems! Need ${n} 💎`); G.sfx('error'); return false; }
    G.state.gems -= n; G.ui.refresh(); return true;
  };
  G.addCoins = (n) => { G.state.coins += Math.round(n); G.ui.refresh(); };
  G.addGems = (n) => { G.state.gems += n; G.ui.refresh(); };

  G.addXP = (n) => {
    const s = G.state;
    s.xp += n;
    let leveled = false;
    while (s.xp >= D.xpFor(s.level)) {
      s.xp -= D.xpFor(s.level);
      s.level++;
      leveled = true;
      const gems = 2 + Math.floor(s.level / 2), coins = 25 * s.level;
      s.gems += gems; s.coins += coins;
      G.ui.levelUp(s.level, coins, gems);
    }
    if (leveled) G.quests.refill();
    G.quests.check();
    G.ui.refresh();
  };

  // gem price to finish a timer now
  G.skipCost = (secondsLeft) => Math.max(1, Math.ceil(secondsLeft / 45));

  // ---------- stats (drive quests) ----------
  G.track = (type, id, n = 1) => {
    const st = G.state.stats;
    st[type] = st[type] || {};
    st[type].all = (st[type].all || 0) + n;
    if (id) st[type][id] = (st[type][id] || 0) + n;
    G.quests && G.quests.check();
  };
  G.statVal = (type, id) => ((G.state.stats[type] || {})[id || 'all'] || 0);

  // ---------- quests ----------
  G.quests = {
    progress(q, g) {
      if (g.t === 'level') return Math.min(g.n, G.state.level);
      const base = (q.base && q.base[g.t + ':' + (g.id || 'all')]) || 0;
      return Math.min(g.n, G.statVal(g.t, g.id) - base);
    },
    complete(q) { return q.goals.every((g) => this.progress(q, g) >= g.n); },
    def(qa) { return qa.def || D.quests.find((x) => x.id === qa.id); },
    activate(def, random) {
      const base = {};
      def.goals.forEach((g) => (base[g.t + ':' + (g.id || 'all')] = G.statVal(g.t, g.id)));
      // "buy area" goals count things already built
      def.goals.forEach((g) => { if (g.t === 'buy' && ['cafe', 'aqua'].includes(g.id)) base['buy:' + g.id] = 0; });
      const qa = { id: def.id, base, def: random ? def : undefined };
      G.state.quests.active.push(qa);
      return qa;
    },
    refill(silent) {
      const s = G.state, Q = s.quests;
      let added = [];
      // story quests: keep up to 3 active, in order
      for (const def of D.quests) {
        if (Q.active.length >= 3) break;
        if (Q.done.includes(def.id) || Q.active.some((a) => a.id === def.id)) continue;
        if (def.level > s.level) break; // keep order
        added.push(this.activate(def));
      }
      // random requests if there aren't enough story quests available
      let guard = 0;
      while (Q.active.length < 2 && guard++ < 10) {
        const tpl = G.choice(D.randomQuestTemplates)(s.level);
        if (!tpl) continue;
        Q.gen++;
        const giver = G.choice(Object.keys(D.villagers));
        const def = Object.assign({ id: 'r' + Q.gen, giver, level: 1 }, tpl);
        added.push(this.activate(def, true));
      }
      if (!silent) added.forEach((qa) => G.ui.questIntro(this.def(qa)));
      G.ui && G.ui.refresh();
    },
    check() {
      if (!G.state) return;
      const n = G.state.quests.active.filter((qa) => this.complete(this.def(qa))).length;
      if (n > (this._lastReady || 0)) { G.sfx('quest'); G.ui && G.ui.toast('📜 Task complete! Claim your reward.'); }
      this._lastReady = n;
      G.ui && G.ui.refresh();
    },
    claim(id) {
      const Q = G.state.quests;
      const i = Q.active.findIndex((a) => a.id === id);
      if (i < 0) return;
      const def = this.def(Q.active[i]);
      if (!this.complete(def)) return;
      Q.active.splice(i, 1);
      Q.done.push(id);
      const r = def.reward;
      if (r.coins) G.addCoins(r.coins);
      if (r.gems) G.addGems(r.gems);
      G.sfx('coin');
      G.ui.toast(`Reward: ${r.coins ? '+' + r.coins + ' 🪙 ' : ''}${r.gems ? '+' + r.gems + ' 💎 ' : ''}+${r.xp} XP`);
      this._lastReady = Math.max(0, (this._lastReady || 0) - 1);
      if (r.xp) G.addXP(r.xp);
      this.refill();
      if (def.ending && !G.state.endingSeen) {
        G.state.endingSeen = true;
        G.ui.close();
        setTimeout(() => G.Story.play(G.Story.epilogue(), () => G.main.enterGame()), 400);
      }
    },
    readyCount() { return G.state ? G.state.quests.active.filter((qa) => this.complete(this.def(qa))).length : 0; },
  };
})();
