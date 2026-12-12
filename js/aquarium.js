/* Lucky Castaway - FISH POND AQUARIUM (buy fish, feed them, collect coins, decorate) */
(function () {
  const G = window.G;
  const D = G.DATA;
  const Aqua = (G.Aqua = { t: 0, rt: {}, food: [], bubbles: [] });

  function bounds() {
    const { w, h } = G.main;
    return { x: 0, y: 64, w, h: h - 64 - 140, sand: h - 140 - 50 };
  }
  const stage = (f) => (f.feeds >= 5 ? 1 : f.feeds >= 2 ? 0.75 : 0.5); // size/coin multiplier
  const hungry = (f) => G.now() - f.lastFed > D.hungryAfter * 1000;
  const happy = (f) => G.now() - f.lastFed < D.fedWindow * 1000;
  const decorBonus = () => 1 + G.state.aqua.decor.reduce((a, id) => a + D.decorType(id).bonus, 0) / 100;

  function rt(f) {
    let r = Aqua.rt[f.uid];
    if (!r) {
      const B = bounds(), def = D.fishType(f.id);
      r = Aqua.rt[f.uid] = { x: G.rand(B.w * 0.1, B.w * 0.9), y: def.bottom ? B.sand + 12 : G.rand(B.y + 60, B.sand - 30), tx: 0, ty: 0, flip: false, wob: Math.random() * 6 };
      newTarget(f, r);
    }
    return r;
  }
  function newTarget(f, r) {
    const B = bounds(), def = D.fishType(f.id);
    r.tx = G.rand(40, B.w - 40);
    r.ty = def.bottom ? B.sand + 12 : G.rand(B.y + 60, B.sand - 30);
  }

  Aqua.update = (dt) => {
    const s = G.state;
    if (!s || !s.aqua.built) return;
    Aqua.t += dt;
    const B = bounds(), now = G.now();
    // food sinks
    Aqua.food.forEach((p) => { p.y = Math.min(B.sand + 10, p.y + 40 * dt); p.x += Math.sin(Aqua.t * 3 + p.s) * 10 * dt; p.life -= dt; });
    Aqua.food = Aqua.food.filter((p) => p.life > 0 && !p.eaten);
    s.aqua.fish.forEach((f) => {
      const r = rt(f), def = D.fishType(f.id);
      let tx = r.tx, ty = r.ty, speed = def.bottom ? 35 : 60;
      if (hungry(f) && Aqua.food.length) {
        let best = null, bd = 1e9;
        Aqua.food.forEach((p) => { const d = G.dist(r.x, r.y, p.x, p.y); if (d < bd) { bd = d; best = p; } });
        if (best) {
          tx = best.x; ty = def.bottom ? B.sand + 12 : best.y; speed *= 2.2;
          if (Math.abs(r.x - best.x) < 22 && (def.bottom ? best.y > B.sand - 10 : Math.abs(r.y - best.y) < 22)) {
            best.eaten = true; f.lastFed = now; f.feeds = (f.feeds || 0) + 1;
            if (!f.nextCoin || f.nextCoin < now) f.nextCoin = now + def.interval * 1000;
            G.track('feed', f.id, 1); G.sfx('pop');
            G.fx.float(r.x, r.y - 20, '❤️', '#fff', 16);
          }
        }
      }
      const dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
      if (d < 6) newTarget(f, r);
      else { const sp = Math.min(d, speed * dt); r.x += (dx / d) * sp; r.y += (dy / d) * sp; if (Math.abs(dx) > 2) r.flip = dx > 0; }
      // produce a coin while happy
      if (happy(f) && f.nextCoin && now >= f.nextCoin && !f.coin) f.coin = Math.round(def.coin * stage(f) * decorBonus());
    });
    // ambient bubbles
    if (Math.random() < dt * 4) Aqua.bubbles.push({ x: G.rand(0, B.w), y: B.sand + 20, r: G.rand(2, 6), s: Math.random() * 6 });
    Aqua.bubbles.forEach((b) => { b.y -= (30 + b.r * 8) * dt; b.x += Math.sin(Aqua.t * 2 + b.s) * 12 * dt; });
    Aqua.bubbles = Aqua.bubbles.filter((b) => b.y > B.y);
  };

  Aqua.draw = (ctx, w, h) => {
    const s = G.state, B = bounds(), t = Aqua.t, now = G.now();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#22d3ee'); g.addColorStop(0.5, '#0284c7'); g.addColorStop(1, '#075985');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // light rays
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = (i + 0.5) * (w / 5) + Math.sin(t * 0.4 + i) * 40;
      ctx.fillStyle = `rgba(255,255,255,${0.05 + Math.sin(t + i) * 0.02})`;
      ctx.beginPath(); ctx.moveTo(x - 20, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 120, h); ctx.lineTo(x - 60, h); ctx.fill();
    }
    ctx.restore();
    // A softly rolling surface line and drifting caustic ribbons.
    ctx.strokeStyle = 'rgba(224,255,250,.34)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 10) {
      const yy=B.y+5+Math.sin(x/43-t*1.6)*3.5+Math.sin(x/91+t*.7)*2;
      if(x===0)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);
    }
    ctx.stroke();
    for(let band=0;band<(G.lowPower?5:8);band++){
      const yy=B.y+28+band*22, drift=t*(12+band*2.2)*(band%2?1:-1);
      ctx.beginPath();
      for(let x=-30;x<=w+30;x+=(G.lowPower?20:12)){
        const px=x+drift, py=yy+Math.sin((x/58)+t*1.1+band)*3.2+Math.sin(x/117-t*.6)*2;
        if(x===-30)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.strokeStyle=band%2?'rgba(200,249,255,.09)':'rgba(236,255,249,.13)';
      ctx.lineWidth=1.4;ctx.stroke();
    }
    // sand
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) ctx.lineTo(x, B.sand + Math.sin(x / 70) * 8);
    ctx.lineTo(w, h); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.06)';
    for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc((i * 97) % w, B.sand + 20 + ((i * 53) % 60), 2, 0, 7); ctx.fill(); }

    // Submerged meadow: ribbon grass, soft coral fans and smooth pebble groups.
    ctx.save();
    for(let patch=0;patch<9;patch++){
      const px=(patch*137+53)%w,base=B.sand-4+Math.sin(patch*2.1)*5;
      ctx.globalAlpha=.5;ctx.fillStyle=patch%3?'#3d9c78':'#62b58c';
      ctx.beginPath();ctx.ellipse(px,base+4,22,5,.04,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=patch%2?'#70d2a1':'#a0d8a8';ctx.lineWidth=2;
      for(let blade=0;blade<5;blade++){const bx=px+(blade-2)*5,sway=Math.sin(t*1.5+patch+blade)*5;ctx.beginPath();ctx.moveTo(bx,base+4);ctx.quadraticCurveTo(bx+sway,base-10,bx+sway*1.4,base-20-(blade%3)*4);ctx.stroke();}
    }
    for(let peb=0;peb<(G.lowPower?16:28);peb++){const px=(peb*79+17)%w,py=B.sand+9+(peb%4)*9;ctx.fillStyle=peb%2?'rgba(190,190,165,.55)':'rgba(225,210,174,.52)';ctx.beginPath();ctx.ellipse(px,py,3+(peb%3),1.7,0,0,Math.PI*2);ctx.fill();}
    ctx.restore();
    // decorations along the bottom
    const n = s.aqua.decor.length;
    s.aqua.decor.forEach((id, i) => {
      const x = ((i + 0.5) / Math.max(n, 4)) * w * 0.9 + w * 0.05;
      const sway = id === 'seaweed' ? Math.sin(t * 1.5 + i) * 0.15 : 0;
      G.drawEmoji(ctx, D.decorType(id).icon, x, B.sand + 4, 54, { rot: sway });
    });
    // Extra tiny rising bubbles and glints make the lagoon feel alive.
    ctx.save();
    for(let i=0;i<16;i++){
      const bx=(i*83+Math.sin(t*1.2+i)*15)%w;
      const by=((i*67-t*(13+i%4*5))%(Math.max(1,B.sand-B.y)))+B.y;
      const r=1.2+(i%3)*.8;
      ctx.globalAlpha=.18+.28*(.5+.5*Math.sin(t*3+i));
      ctx.strokeStyle='#e0fbff';ctx.lineWidth=1.2;
      ctx.beginPath();ctx.arc(bx,by,r,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(bx-r*.3,by-r*.35,Math.max(.5,r*.28),0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
    // bubbles
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5;
    Aqua.bubbles.forEach((b) => { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); });
    // food
    ctx.fillStyle = '#b45309';
    Aqua.food.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill(); });
    // fish
    s.aqua.fish.forEach((f) => {
      const r = rt(f), def = D.fishType(f.id);
      const size = 46 * stage(f) * (def.id === 'whale' || def.id === 'shark' || def.id === 'dolphin' ? 1.4 : 1);
      const wob = Math.sin(t * 6 + r.wob) * 0.08;
      G.drawEmoji(ctx, def.icon, r.x, r.y + Math.sin(t * 2 + r.wob) * 3, size, { flip: r.flip, rot: wob, sx: 1 + Math.sin(t * 8 + r.wob) * 0.04 });
      if (hungry(f)) G.drawEmoji(ctx, '💭', r.x + 18, r.y - size * 0.6, 20, { alpha: 0.6 + Math.sin(t * 4) * 0.3 });
      if (f.coin) {
        G.drawEmoji(ctx, '🪙', r.x, r.y - size * 0.7 + Math.sin(t * 5 + r.wob) * 4, 24);
      }
    });
    if (!s.aqua.fish.length) {
      G.outlinedText(ctx, 'The fish pond is empty...', w / 2, h * 0.38, 22);
      G.outlinedText(ctx, 'Tap 🐠 Fish Shop to buy your first fish!', w / 2, h * 0.38 + 30, 16);
    } else if (s.aqua.fish.some(hungry) && !Aqua.food.length) {
      G.outlinedText(ctx, 'Tap the water to feed hungry fish 💭', w / 2, B.y + 26, 15);
    }
    // capacity label
    G.outlinedText(ctx, `🐟 ${s.aqua.fish.length}/${D.tankCap[s.aqua.cap]}   ✨ +${Math.round((decorBonus() - 1) * 100)}% coins`, w / 2, B.sand + 70 > h - 150 ? h - 158 : B.sand + 70, 13);
  };

  Aqua.onTap = (sx, sy) => {
    const s = G.state, B = bounds();
    // collect coins from fish
    for (const f of s.aqua.fish) {
      const r = rt(f);
      if (G.dist(sx, sy, r.x, r.y - 15) < 40) {
        if (f.coin) { collect(f, r); return; }
        if (!hungry(f)) { const def = D.fishType(f.id); G.fx.float(r.x, r.y - 30, `${def.name} ${f.feeds >= 5 ? '(adult)' : f.feeds >= 2 ? '(teen)' : '(baby)'}`, '#fff', 13); return; }
      }
    }
    // drop food
    if (sy > B.y && sy < B.sand) {
      for (let i = 0; i < 3; i++) Aqua.food.push({ x: sx + G.rand(-15, 15), y: Math.max(B.y + 10, sy - 40 + i * 8), s: Math.random() * 6, life: 12 });
      G.sfx('feed');
      G.speak('Here you go, little fish!',{pitch:1.18});
    }
  };
  function collect(f, r) {
    const amt = Math.max(1, Math.round(f.coin * 1.5));
    f.coin = 0;
    f.nextCoin = G.now() + D.fishType(f.id).interval * 1000;
    G.addCoins(amt);
    G.track('fishcoins', null, amt);
    G.sfx('collect');
    G.fx.float(r.x, r.y - 40, `+${amt} 🪙`, '#fde047');
    G.fx.fly(r.x, r.y - 30, '🪙', 'hud-coins', 2);
    G.addXP(1);
  }
  Aqua.collectAll = () => {
    let n = 0;
    G.state.aqua.fish.forEach((f) => { if (f.coin) { collect(f, rt(f)); n++; } });
    if (!n) G.ui.toast('No coins yet. Keep your fish fed! 🐠');
  };
  Aqua.feedAll = () => {
    const B = bounds();
    for (let i = 0; i < 10; i++) Aqua.food.push({ x: G.rand(40, B.w - 40), y: B.y + 20 + G.rand(0, 40), s: Math.random() * 6, life: 12 });
    G.sfx('splash');
  };

  Aqua.buyFish = (id) => {
    const s = G.state, def = D.fishType(id);
    if (s.aqua.fish.length >= D.tankCap[s.aqua.cap]) { G.sfx('error'); return G.ui.toast('The fish pond is full! Upgrade it for more room.'); }
    if (!G.spendCoins(def.cost)) return;
    const f = { id, uid: Date.now() + '' + Math.floor(Math.random() * 1000), feeds: 0, lastFed: 0, nextCoin: 0, coin: 0 };
    s.aqua.fish.push(f);
    const r = rt(f); r.y = bounds().y + 20;
    G.sfx('splash'); G.fx.burst(r.x, r.y, '💧', 6);
    G.track('buyFish', id, 1); G.addXP(3);
  };
  Aqua.buyDecor = (id) => {
    const def = D.decorType(id);
    if (G.state.aqua.decor.includes(id)) return G.ui.toast('You already have that decoration.');
    if (!G.spendCoins(def.cost)) return;
    G.state.aqua.decor.push(id);
    G.sfx('levelup'); G.track('buy', 'decor'); G.addXP(3);
  };
  Aqua.upgrade = () => {
    const s = G.state, n = s.aqua.cap + 1;
    if (n >= D.tankCap.length) return G.ui.toast('Your fish pond is already the biggest it can be! 🌊');
    G.ui.confirm('Expand the Fish Pond', `<div class="big-emoji">🌊</div>Room for <b>${D.tankCap[n]}</b> fish (now ${D.tankCap[s.aqua.cap]}).`, `Expand for ${G.fmt(D.tankCost[n])} 🪙`, () => {
      if (!G.spendCoins(D.tankCost[n])) return;
      s.aqua.cap = n; G.sfx('levelup'); G.track('buy', 'tank'); G.addXP(8);
    });
  };
  Aqua.build = () => {
    const s = G.state;
    if (s.level < D.areas.aqua.level) return G.ui.toast(`The fish pond unlocks at level ${D.areas.aqua.level}.`);
    G.ui.confirm('Restore the Fish Pond', '<div class="big-emoji">🏝️ ➜ 🐠</div>The storm filled Tomas\' fish pond with mud. Clean it up and fill it with beautiful fish that earn you coins!', `Restore for ${D.areas.aqua.buildCost} 🪙`, () => {
      if (!G.spendCoins(D.areas.aqua.buildCost)) return;
      s.aqua.built = true; G.sfx('levelup'); G.fx.confetti(G.main.w, G.main.h, 80); G.track('buy', 'aqua'); G.addXP(10);
      // a free starter fish
      s.aqua.fish.push({ id: 'guppy', uid: 'starter', feeds: 0, lastFed: 0, nextCoin: 0, coin: 0 });
      G.main.switchTab('aqua');
      G.ui.toast('Tomas gave you a free Blue Guppy! 🐟 Tap the water to feed it.');
    });
  };

  Aqua.actions = () => [
    { icon: '🐠', label: 'Fish Shop', f: () => G.ui.fishShop() },
    { icon: '🍄', label: 'Decor', f: () => G.ui.decorShop() },
    { icon: '🍤', label: 'Feed All', f: () => Aqua.feedAll() },
    { icon: '🪙', label: 'Collect', f: () => Aqua.collectAll() },
    { icon: '🌊', label: 'Expand', f: () => Aqua.upgrade() },
  ];
})();
