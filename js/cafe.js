/* Lucky Castaway - BEACH CAFE (cook dishes, serve customers) */
(function () {
  const G = window.G;
  const D = G.DATA;

  const Cafe = (G.Cafe = { t: 0, customers: [], spawnIn: 0.35, chef: { x: 200, tx: 200, walk: 0, look: 1 }, waiter: null, steam: [] });

  // ---------- layout (portrait phones vs. wide screens) ----------
  function layout() {
    const { w, h } = G.main;
    const top = 64, bottom = 140;
    const availH = Math.max(200, h - top - bottom);
    let L;
    if (w / availH < 0.95) {
      L = { W: 480, H: 760, wallY: 200, chefY: 262, portrait: true,
        stoves: [0, 1, 2, 3, 4].map((i) => ({ x: 50 + i * 95, y: 200 })),
        counter: { x: 25, y: 300, w: 430, h: 46 },
        tables: [[130, 440], [350, 440], [130, 570], [350, 570], [130, 700], [350, 700]],
        door: { x: 438, y: 710 } };
    } else {
      L = { W: 940, H: 560, wallY: 200, chefY: 240, portrait: false,
        stoves: [0, 1, 2, 3, 4].map((i) => ({ x: 70 + i * 98, y: 200 })),
        counter: { x: 580, y: 140, w: 330, h: 62 },
        tables: [[210, 345], [450, 345], [690, 345], [210, 480], [450, 480], [690, 480]],
        door: { x: 900, y: 510 } };
    }
    L.S = Math.min(w / L.W, availH / L.H);
    L.ox = (w - L.W * L.S) / 2;
    L.oy = top + (availH - L.H * L.S) / 2;
    return (Cafe.L = L);
  }
  const toStage = (sx, sy) => { const L = Cafe.L; return { x: (sx - L.ox) / L.S, y: (sy - L.oy) / L.S }; };
  const toScreen = (x, y) => { const L = Cafe.L; return { x: L.ox + x * L.S, y: L.oy + y * L.S }; };

  const seatPos = (ti, side) => { const [x, y] = Cafe.L.tables[ti]; return { x: x + (side ? 52 : -52), y: y + 8 }; };

  function unlockedDishes() { return D.dishes.filter((d) => d.level <= G.state.level); }
  function dishDef(id) {
    return D.dish(id) || { id: 'unknown', name: 'Unknown dish', icon: '🍽️', time: 1, servings: 1, price: 0, xp: 0, ing: {} };
  }

  // ---------- simulation ----------
  Cafe.update = (dt) => {
    const s = G.state;
    if (!s || !s.cafe.built) return;
    const L = layout();
    Cafe.t += dt;
    // chef walking
    const c = Cafe.chef;
    if (!c.init) { c.x=c.tx=L.stoves[0].x; c.y=c.ty=L.chefY+34; c.init=true; }
    const dx=c.tx-c.x,dy=c.ty-c.y,dist=Math.hypot(dx,dy);
    if(dist>2){const step=Math.min(dist,260*dt);c.x+=dx/dist*step;c.y+=dy/dist*step;c.walk+=dt*2.5;if(Math.abs(dx)>1)c.look=dx>=0?1:-1;c.facing=Math.abs(dx)>Math.abs(dy)*1.15?'side':dy<0?'back':'front';}else{c.walk=0;c.x=c.tx;c.y=c.ty;}

    // spawn customers
    // Sanitize legacy or interrupted-session values so a bad timer can never
    // permanently stop the guest queue.
    Cafe.spawnIn = Number.isFinite(Number(Cafe.spawnIn)) ? Number(Cafe.spawnIn) - dt : 0;
    const tableCount = G.clamp(Math.floor(Number(s.cafe.tables) || 2), 2, D.maxTables);
    const seats = [];
    for (let ti = 0; ti < tableCount; ti++) {
      for (let side = 0; side < 2; side++) {
        if (!Cafe.customers.some((k) => k.ti === ti && k.side === side)) seats.push([ti, side]);
      }
    }
    const menu = unlockedDishes();
    const menuItems = menu.length ? menu : D.dishes.slice(0, 1);
    const guestCapacity = Math.min(6, tableCount * 2);
    // A completely empty café must never remain empty: trigger the first guest
    // immediately, even if a previous timer was stale or interrupted.
    if (Cafe.customers.length === 0) Cafe.spawnIn = Math.min(Cafe.spawnIn, 0.2);
    if (Cafe.spawnIn <= 0 && seats.length && menuItems.length && Cafe.customers.length < guestCapacity) {
      Cafe.spawnIn = G.rand(5, 8.5) * (Cafe.customers.length > 3 ? 1.25 : 1);
      const [ti, side] = G.choice(seats);
      const inStock = menuItems.filter((d) => (s.cafe.counter[d.id] || 0) > 0);
      const order = inStock.length ? G.choice(inStock) : G.choice(menuItems);
      const female = Math.random() < 0.5;
      const skins = G.SKINS && G.SKINS.length ? G.SKINS : ['#f1c7a5'];
      const hairs = G.HAIRS && G.HAIRS.length ? G.HAIRS : ['#493047'];
      const shirts = G.SHIRTS && G.SHIRTS.length ? G.SHIRTS : ['#2f8f83'];
      Cafe.customers.push({ ti, side, order: order.id, state: 'in', x: L.door.x, y: L.door.y, patience: 180, max: 180, walk: 0,
        look: { gender: female ? 'female' : 'male', skin: G.choice(skins), hair: G.choice(hairs), shirt: G.choice(shirts),
          bow: female && Math.random() < 0.42 ? G.choice(['#fb7185','#c084fc','#facc15']) : null,
          bandana: !female && Math.random() < 0.38 ? G.choice(['#0f766e','#ea580c','#2563eb']) : null } });
    }
    for (let i = Cafe.customers.length - 1; i >= 0; i--) {
      const k = Cafe.customers[i];
      const seat = seatPos(k.ti, k.side);
      if (k.state === 'in' || k.state === 'out') {
        const tx = k.state === 'in' ? seat.x : L.door.x, ty = k.state === 'in' ? seat.y : L.door.y;
        const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
        if (d < 3) { if (k.state === 'in') { k.state = 'wait'; k.walk = 0; } else { if (Cafe.waiter && Cafe.waiter.target === k) Cafe.waiter.target = null; Cafe.customers.splice(i, 1); continue; } }
        else { const sp = Math.min(d, 150 * dt); k.x += (dx / d) * sp; k.y += (dy / d) * sp; k.walk += dt * 2; k.dir = dx >= 0 ? 1 : -1; k.facing = Math.abs(dx)>Math.abs(dy)*1.15?'side':dy<0?'back':'front'; }
      } else if (k.state === 'wait') {
        k.patience -= dt;
        if (k.patience <= 0) { k.state = 'out'; k.angry = 3; }
      } else if (k.state === 'eat') {
        k.eat -= dt;
        if (k.eat <= 0) { k.state = 'out'; k.happy = 3; }
      }
      if (k.angry) k.angry = Math.max(0, k.angry - dt);
      if (k.happy) k.happy = Math.max(0, k.happy - dt);
    }
    // waiter
    if (s.cafe.waiter) {
      const w = Cafe.waiter || (Cafe.waiter = { x: L.counter.x + 40, y: L.chefY + 70, target: null, walk: 0, look: 1, cd: 0 });
      w.cd -= dt;
      if (w.target && w.target.state !== 'wait') { w.target.claimed = false; w.target = null; }
      if (!w.target && w.cd <= 0) w.target = Cafe.customers.find((k) => k.state === 'wait' && (s.cafe.counter[k.order] || 0) > 0 && !k.claimed);
      if (w.target) {
        w.target.claimed = true;
        const seat = seatPos(w.target.ti, w.target.side);
        const tx = seat.x + (w.target.side ? 30 : -30), ty = seat.y + 20;
        const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        if (d < 4) {
          if (!serve(w.target, true)) w.target.claimed = false;
          w.target = null; w.cd = 1.2;
        } else { const sp = Math.min(d, 220 * dt); w.x += (dx / d) * sp; w.y += (dy / d) * sp; w.walk += dt * 2.5; w.look = dx >= 0 ? 1 : -1; }
      } else w.walk = 0;
    }
    // steam particles
    Cafe.steam = Cafe.steam.filter((p) => (p.t += dt) < 1.4);
    s.cafe.stoves.forEach((st, i) => {
      if (st.dish && G.now() < st.t && Math.random() < dt * 6) { const sp = L.stoves[i]; Cafe.steam.push({ x: sp.x + G.rand(-12, 12), y: sp.y - 70, t: 0 }); }
    });
  };

  function serve(k, byWaiter) {
    const s = G.state;
    if ((s.cafe.counter[k.order] || 0) <= 0) return false;
    const d = D.dish(k.order);
    if (!d) return false;
    s.cafe.counter[k.order]--;
    const tip = Math.round(d.price * 0.3 * (k.patience / k.max));
    k.state = 'eat'; k.eat = 4;
    const p = toScreen(k.x, k.y - 90);
    G.addCoins(d.price + tip);
    G.fx.float(p.x, p.y, `+${d.price + tip} 🪙`, '#fde047', 18);
    if (tip > 0) G.fx.float(p.x, p.y - 22, 'Tip! 😋', '#fff', 13);
    G.fx.fly(p.x, p.y, '🪙', 'hud-coins', 3);
    G.sfx('serve');
    G.speak('That was delicious! Thank you!',{pitch:k.look&&k.look.gender==='female'?1.12:.96});
    G.track('serve', d.id, 1);
    G.addXP(1);
    G.save();
    return true;
  }

  // ---------- drawing ----------
  Cafe.draw = (ctx, w, h) => {
    const s = G.state;
    const L = layout();
    const t = Cafe.t, now = G.now();
    // open-air tropical beach café, with the sea and palms visible beyond the dining garden
    const sea = ctx.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, '#159ab7'); sea.addColorStop(.28, '#43c5d0'); sea.addColorStop(.43, '#9be1d6');
    sea.addColorStop(.455, '#f1d39a'); sea.addColorStop(1, '#dfb778');
    ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
    // A soft, uneven shoreline replaces the hard colour split; thin foam ribbons
    // drift slowly along the shallows.
    ctx.save();
    ctx.globalAlpha = .22; ctx.strokeStyle = '#fffdf1'; ctx.lineWidth = 2.2;
    for (let q = 0; q < 11; q++) {
      const xx = ((q * 131 + t * (5 + q % 3)) % (w + 100)) - 50;
      const yy = h * .445 + Math.sin(t * .7 + q) * 3;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 20, yy - 3, xx + 46, yy + 1); ctx.stroke();
    }
    ctx.globalAlpha = .12; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    for (let q = 0; q < 8; q++) {
      const xx = ((q * 173 - t * 7) % (w + 120)) - 60, yy = h * (.12 + q * .035);
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 25, yy - 2, xx + 55, yy); ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(L.ox, L.oy); ctx.scale(L.S, L.S);
    // garden floor with warm timber deck and soft grass border
    const lawn = ctx.createLinearGradient(0, 0, 0, L.H);
    lawn.addColorStop(0, '#9bd477'); lawn.addColorStop(.48, '#78b75d'); lawn.addColorStop(1, '#568f4b');
    ctx.fillStyle = lawn; ctx.beginPath(); ctx.moveTo(0, 34);
    ctx.bezierCurveTo(95, 8, 170, 24, 250, 15); ctx.bezierCurveTo(340, 3, 410, 28, L.W, 12);
    ctx.lineTo(L.W, L.H - 28); ctx.bezierCurveTo(L.W * .72, L.H + 8, L.W * .28, L.H - 4, 0, L.H - 22); ctx.closePath(); ctx.fill();
    // Soft ground shadows and varied grass flecks break up the garden edge.
    ctx.save(); ctx.globalAlpha = .13; ctx.fillStyle = '#f7ffe6';
    for (let q = 0; q < (G.lowPower ? 28 : 58); q++) {
      const x = (q * 83) % L.W, y = L.wallY + ((q * 47) % (L.H - L.wallY));
      ctx.beginPath(); ctx.ellipse(x, y, 5 + (q % 3) * 2, 1.5, .08 * Math.sin(q), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.save(); ctx.shadowColor = 'rgba(49,35,20,.24)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 7;
    ctx.fillStyle = 'rgba(49,35,20,.18)'; ctx.beginPath(); ctx.moveTo(12, L.wallY + 28);
    ctx.bezierCurveTo(90, L.wallY - 5, L.W - 100, L.wallY + 2, L.W - 12, L.wallY + 24);
    ctx.lineTo(L.W - 12, L.H - 34); ctx.bezierCurveTo(L.W * .72, L.H + 1, L.W * .28, L.H - 2, 12, L.H - 28); ctx.closePath(); ctx.fill(); ctx.restore();
    const deck = ctx.createLinearGradient(0, L.wallY, 0, L.H);
    deck.addColorStop(0, '#e1bd86'); deck.addColorStop(.5, '#c9955c'); deck.addColorStop(1, '#ae784a');
    ctx.fillStyle = deck; ctx.beginPath(); ctx.moveTo(16, L.wallY + 26);
    ctx.bezierCurveTo(92, L.wallY + 1, L.W - 100, L.wallY + 6, L.W - 16, L.wallY + 23);
    ctx.lineTo(L.W - 16, L.H - 34); ctx.bezierCurveTo(L.W * .72, L.H - 4, L.W * .28, L.H - 5, 16, L.H - 28); ctx.closePath(); ctx.fill();
    // Plank seams and fine grain follow the deck perspective without a tiled look.
    for (let y = L.wallY + 22; y < L.H - 14; y += 34) {
      ctx.strokeStyle = 'rgba(255,239,200,.27)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(L.W - 24, y + Math.sin(y * .03) * 1.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(103,63,34,.12)'; ctx.lineWidth = 1;
      for (let x = 55 + (Math.floor(y / 34) % 2) * 25; x < L.W - 45; x += 118) {
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.quadraticCurveTo(x + 22, y - 10, x + 46, y - 7); ctx.stroke();
      }
    }
    // lush planted borders, lanterns and flowering tropical pots
    for(let x=34;x<L.W-20;x+=Math.max(95,L.W/7)){
      G.drawEmoji(ctx,'🪴',x,L.wallY-10,32);
      G.drawEmoji(ctx,'🏮',x+25,L.wallY-42+Math.sin(t*2+x)*2,18);
    }
    // open pergola beams, no solid roof or enclosing walls
    ctx.strokeStyle='#80502d';ctx.lineWidth=12;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(18,L.wallY+8);ctx.lineTo(18,18);ctx.moveTo(L.W-18,L.wallY+8);ctx.lineTo(L.W-18,18);ctx.moveTo(18,18);ctx.lineTo(L.W-18,18);ctx.stroke();
    ctx.strokeStyle='rgba(255,245,210,.8)';ctx.lineWidth=5;
    for(let x=34;x<L.W-20;x+=42){ctx.beginPath();ctx.moveTo(x,18);ctx.lineTo(x+12,L.wallY-6);ctx.stroke();}
    // palm fronds sway gently in the sea breeze
    G.drawEmoji(ctx,'🌴',L.W*.16,L.wallY*.55,66,{rot:Math.sin(t*1.2)*0.035});
    G.drawEmoji(ctx,'🌴',L.W*.84,L.wallY*.55,66,{flip:true,rot:-Math.sin(t*1.2+1)*0.035});
    // Stainless wash-up station and a cheerful self-service vending machine.
    // These sit against the back garden rail, clear of the cooking line.
    const sinkX=L.portrait?104:535, sinkY=175;
    ctx.save();
    ctx.fillStyle='rgba(45,35,24,.22)';ctx.beginPath();ctx.ellipse(sinkX,sinkY+32,48,10,0,0,Math.PI*2);ctx.fill();
    // A solid cabinet and feet connect the wash basin to the café floor.
    const cabinet=ctx.createLinearGradient(sinkX-34,sinkY+3,sinkX+34,sinkY+29);cabinet.addColorStop(0,'#f2eee2');cabinet.addColorStop(.55,'#c8d1c9');cabinet.addColorStop(1,'#7d9691');
    ctx.fillStyle=cabinet;G.rr(ctx,sinkX-34,sinkY+1,68,27,4);ctx.fill();
    ctx.strokeStyle='rgba(71,94,87,.6)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(sinkX,sinkY+4);ctx.lineTo(sinkX,sinkY+26);ctx.stroke();
    ctx.fillStyle='#526b67';ctx.fillRect(sinkX-28,sinkY+26,6,5);ctx.fillRect(sinkX+22,sinkY+26,6,5);
    const sinkMetal=ctx.createLinearGradient(sinkX-38,sinkY-22,sinkX+38,sinkY+22);sinkMetal.addColorStop(0,'#f5f6ed');sinkMetal.addColorStop(.5,'#aab9b7');sinkMetal.addColorStop(1,'#6c8584');
    ctx.fillStyle=sinkMetal;G.rr(ctx,sinkX-40,sinkY-25,80,48,7);ctx.fill();
    ctx.fillStyle='#607d7b';G.rr(ctx,sinkX-28,sinkY-17,56,27,9);ctx.fill();
    const water=ctx.createLinearGradient(0,sinkY-16,0,sinkY+8);water.addColorStop(0,'#b8f2e9');water.addColorStop(1,'#3ca9b2');ctx.fillStyle=water;G.rr(ctx,sinkX-23,sinkY-13,46,19,7);ctx.fill();
    ctx.strokeStyle='#dce9e5';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(sinkX-8,sinkY-23);ctx.lineTo(sinkX-8,sinkY-34);ctx.quadraticCurveTo(sinkX-8,sinkY-41,sinkX+2,sinkY-41);ctx.lineTo(sinkX+13,sinkY-41);ctx.stroke();
    ctx.strokeStyle='rgba(175,245,239,.8)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sinkX+13,sinkY-40);ctx.lineTo(sinkX+13,sinkY-29);ctx.stroke();
    ctx.fillStyle='#f8faf8';ctx.font='700 9px system-ui';ctx.textAlign='center';ctx.fillText('WASH',sinkX,sinkY+38);
    // compact pastel vending machine with a glass display and illuminated buttons
    const vmX=L.portrait?382:850,vmY=L.portrait?210:260;
    ctx.fillStyle='rgba(35,35,30,.22)';ctx.beginPath();ctx.ellipse(vmX,vmY+55,32,9,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8c6251';G.rr(ctx,vmX-22,vmY+47,44,7,2);ctx.fill();
    const vm=ctx.createLinearGradient(vmX-27,vmY-50,vmX+27,vmY+48);vm.addColorStop(0,'#fff0dc');vm.addColorStop(.55,'#f7b6a8');vm.addColorStop(1,'#df7e83');
    ctx.fillStyle=vm;G.rr(ctx,vmX-27,vmY-50,54,100,8);ctx.fill();
    ctx.fillStyle='#315b66';G.rr(ctx,vmX-20,vmY-42,40,58,5);ctx.fill();
    for(let n=0;n<4;n++){const yy=vmY-34+n*13;ctx.fillStyle=['#f5d98d','#f8a8a0','#a8d9c5','#f3c2d9'][n];G.rr(ctx,vmX-15,yy,30,9,3);ctx.fill();}
    ctx.fillStyle='#fff5e9';G.rr(ctx,vmX-18,vmY+21,36,12,4);ctx.fill();
    ctx.fillStyle='#536c70';ctx.beginPath();ctx.arc(vmX+15,vmY+27,2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.font='800 8px system-ui';ctx.textAlign='center';ctx.fillText('DRINKS',vmX,vmY+44);
    ctx.restore();

    // warm festoon lights and little moving pennants make the café feel lived in
    ctx.save();
    for(let x=44;x<L.W-36;x+=(G.lowPower?52:34)){
      const dip=18+Math.sin((x/L.W)*Math.PI)*12;
      ctx.strokeStyle='rgba(83,48,28,.75)';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x,20);ctx.quadraticCurveTo(x+17,20+dip,x+34,20);ctx.stroke();
      const glow=.55+Math.sin(t*2.4+x*.08)*.18;
      ctx.fillStyle=`rgba(255,220,120,${glow*.22})`;ctx.beginPath();ctx.arc(x+17,20+dip,12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=glow>.62?'#fff0a8':'#f6c76a';ctx.beginPath();ctx.arc(x+17,20+dip,3.5,0,Math.PI*2);ctx.fill();
    }
    for(let x=70;x<L.W-60;x+=72){
      const sway=Math.sin(t*2+x*.04)*3;
      ctx.fillStyle=['#fb7185','#facc15','#38bdf8'][(Math.floor(x/72))%3];
      ctx.beginPath();ctx.moveTo(x,54);ctx.lineTo(x+22,54);ctx.lineTo(x+11+sway,70);ctx.closePath();ctx.fill();
    }
    ctx.restore();
    // Butterflies and floating pollen drift through the open-air garden.
    ctx.save();
    for(let b=0;b<(G.lowPower?2:4);b++){
      const bx=((t*(10+b*2)+b*91)%(L.W+30))-15;
      const by=L.wallY*.35+Math.sin(t*2+b*1.7)*14;
      const flap=Math.sin(t*14+b)*3;
      ctx.save();ctx.fillStyle=['#fb7185','#fef08a','#c4b5fd','#67e8f9'][b];ctx.globalAlpha=.9;
      ctx.beginPath();ctx.ellipse(bx-3-flap*.3,by,3.5,2.5,-.5,0,Math.PI*2);ctx.ellipse(bx+3+flap*.3,by,3.5,2.5,.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#704b40';ctx.fillRect(bx-.6,by-2,1.2,4);ctx.restore();
    }
    for(let q=0;q<(G.lowPower?4:7);q++){
      const px=(q*77+t*(4+q%3))%L.W,py=L.wallY*.2+Math.sin(t*1.5+q)*8;
      ctx.globalAlpha=.3+.3*Math.sin(t*3+q)**2;ctx.fillStyle='#fff1b8';ctx.beginPath();ctx.arc(px,py,1.6,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    // A freestanding garden-bar menu board, with a little animated cocktail garnish.
    ctx.fillStyle='#8b4b27';G.rr(ctx,L.W-176, L.wallY+18,142,74,10);ctx.fill();
    ctx.fillStyle='#fff1cf';ctx.font='800 13px system-ui';ctx.textAlign='center';ctx.fillText('ISLAND BAR',L.W-105,L.wallY+39);
    ctx.font='700 11px system-ui';ctx.fillText('Fresh • Local • Tropical',L.W-105,L.wallY+59);
    G.drawEmoji(ctx,'🍹',L.W-105,L.wallY+79+Math.sin(t*3)*2,22);
    // café sign on a freestanding timber post
    ctx.fillStyle='#8b4b27';G.rr(ctx,22,18,L.portrait?126:248,42,12);ctx.fill();
    ctx.fillStyle='#fff7df';ctx.font=`900 ${L.portrait?16:24}px system-ui`;ctx.textBaseline='middle';
    ctx.fillText(L.portrait?'🌿 GARDEN BAR':'🌿 Isla Suerte Garden Resto & Bar',34,39);
    // Individual cast-iron cooktops. Each burner always renders its own recipe ID,
    // so a salad can never inherit the icon from a previously cooked bread batch.
    for (let i = 0; i < D.maxStoves; i++) {
      const sp = L.stoves[i], st = s.cafe.stoves[i];
      if (!st) {
        if (i === s.cafe.stoves.length) {
          ctx.save(); ctx.globalAlpha = 0.48; ctx.setLineDash([6, 6]); ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
          G.rr(ctx, sp.x - 36, sp.y - 66, 72, 66, 8); ctx.stroke(); ctx.restore();
          G.outlinedText(ctx, `+${G.fmt(D.stoveCost[i])}`, sp.x, sp.y - 33, 16, '#fde047');
        }
        continue;
      }
      const d = st.dish ? dishDef(st.dish) : null;
      const active = !!(d && now < Number(st.t || 0));
      const ready = !!(d && !active);
      ctx.save();
      // Ground shadow and warm stone surround.
      ctx.fillStyle = 'rgba(43,35,24,.22)'; ctx.beginPath(); ctx.ellipse(sp.x, sp.y - 1, 42, 9, 0, 0, Math.PI * 2); ctx.fill();
      const metal = ctx.createLinearGradient(sp.x - 34, sp.y - 70, sp.x + 34, sp.y - 5);
      metal.addColorStop(0, '#d5d9d5'); metal.addColorStop(.42, '#87949a'); metal.addColorStop(1, '#53616a');
      ctx.fillStyle = metal; G.rr(ctx, sp.x - 36, sp.y - 66, 72, 66, 9); ctx.fill();
      ctx.fillStyle = '#39464c'; G.rr(ctx, sp.x - 29, sp.y - 58, 58, 47, 7); ctx.fill();
      ctx.fillStyle = '#202b31'; G.rr(ctx, sp.x - 24, sp.y - 51, 48, 35, 7); ctx.fill();
      // Circular burner rings and a restrained warm glow.
      ctx.strokeStyle = active ? 'rgba(255,143,64,.95)' : '#7d8b8e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y - 34, 21, 12, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(225,235,231,.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y - 34, 15, 8, 0, 0, Math.PI * 2); ctx.stroke();
      if (active) {
        const pulse = .18 + .12 * (1 + Math.sin(t * 8 + i));
        ctx.fillStyle = `rgba(251,146,60,${pulse})`; ctx.beginPath(); ctx.ellipse(sp.x, sp.y - 33, 28, 16, 0, 0, Math.PI * 2); ctx.fill();
        for (let flame = 0; flame < 3; flame++) {
          const fx = sp.x + (flame - 1) * 10, lift = Math.abs(Math.sin(t * 10 + flame * 1.7 + i)) * 5;
          ctx.fillStyle = flame === 1 ? '#fde68a' : '#fb923c';
          ctx.beginPath(); ctx.moveTo(fx - 3, sp.y - 28); ctx.quadraticCurveTo(fx - 5, sp.y - 37 - lift, fx, sp.y - 43 - lift); ctx.quadraticCurveTo(fx + 5, sp.y - 36 - lift, fx + 3, sp.y - 28); ctx.closePath(); ctx.fill();
        }
      }
      if (!d) {
        G.drawEmoji(ctx, '🍳', sp.x, sp.y - 76, 25, { alpha: .62 + Math.sin(t * 2.6 + i) * .12 });
      } else if (active) {
        // Recipe-specific food stays visible throughout the cooking cycle.
        const bob = Math.sin(t * 5.5 + i) * 1.8;
        G.drawEmoji(ctx, d.icon, sp.x, sp.y - 78 + bob, d.id === 'salad' ? 32 : 34, { rot: Math.sin(t * 3 + i) * .025 });
        const duration = Math.max(1000, Number(d.time) * 1000);
        const started = Number(st.startedAt) || (Number(st.t) - duration);
        const progress = Math.max(0, Math.min(1, 1 - (Number(st.t) - now) / Math.max(1, Number(st.t) - started)));
        G.bar(ctx, sp.x, sp.y - 103, 58, 8, progress, '#fb923c');
        G.outlinedText(ctx, G.fmtTime((st.t - now) / 1000), sp.x, sp.y - 118, 11);
        if (d.id === 'salad') {
          const chop = Math.sin(t * 13 + i) * 2.5;
          ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(sp.x + 18, sp.y - 67 + chop); ctx.lineTo(sp.x + 25, sp.y - 78 + chop); ctx.stroke();
        }
      } else {
        // A plated, gently bobbing finished dish with a clear ready cue.
        ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); ctx.ellipse(sp.x, sp.y - 78, 25, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d6d3c1'; ctx.lineWidth = 1.5; ctx.stroke();
        G.drawEmoji(ctx, d.icon, sp.x, sp.y - 82 + Math.sin(t * 4 + i) * 2, 30);
        if (Math.sin(t * 3.5 + i) > .25) G.drawEmoji(ctx, '✨', sp.x + 24, sp.y - 99, 15);
        G.outlinedText(ctx, 'READY', sp.x, sp.y - 108, 10, '#bbf7d0');
      }
      // Small enamel control knobs.
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(sp.x + side * 25, sp.y - 7, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.arc(sp.x + side * 25, sp.y - 7, 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    Cafe.steam.forEach((p) => G.drawEmoji(ctx, '💨', p.x + Math.sin(p.t * 5) * 6, p.y - p.t * 40, 16 + p.t * 10, { alpha: 1 - p.t / 1.4 }));

    // A real prep board makes the chopping action readable at a glance.
    if(Cafe.chef.action==='chop'&&!Cafe.chef.walk){
      const prepX=Cafe.chef.x+30*Cafe.chef.look,prepY=(Cafe.chef.y==null?L.chefY+34:Cafe.chef.y)-18;
      ctx.save();ctx.fillStyle='rgba(47,30,18,.22)';ctx.beginPath();ctx.ellipse(prepX,prepY+10,24,6,0,0,Math.PI*2);ctx.fill();
      const board=ctx.createLinearGradient(prepX-18,prepY-8,prepX+18,prepY+8);board.addColorStop(0,'#e6bd82');board.addColorStop(1,'#98603a');ctx.fillStyle=board;G.rr(ctx,prepX-20,prepY-8,40,17,4);ctx.fill();
      ctx.strokeStyle='rgba(255,238,201,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(prepX-14,prepY-4);ctx.lineTo(prepX+13,prepY-4);ctx.stroke();
      const chop=Math.abs(Math.sin(t*14))*3;
      ['#e85c4f','#78ae54','#f2c34e'].forEach((col,n)=>{ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(prepX-8+n*8,prepY-1+chop*(n%2),3.2,2.5,0,0,Math.PI*2);ctx.fill();});
      ctx.strokeStyle='#dce4e8';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(prepX+7,prepY-14+chop);ctx.lineTo(prepX+13,prepY-4+chop);ctx.stroke();ctx.restore();
    }
    // chef (player)
    const c = Cafe.chef;
    if (!c.init) { c.x = c.tx = L.stoves[0].x; c.init = true; }
    const chopping = c.action === 'chop';
    const work = Math.sin(t * (chopping ? 14 : 8)) * (chopping ? .42 : .2);
    const chefBaseY=c.y==null?L.chefY+34:c.y;
    G.drawPerson(ctx, c.x, chefBaseY, 0.85, G.playerLook({ chefHat: true, apron: true, walk: c.walk, look: c.look, facing: c.facing || 'front', t,
      armL: c.walk ? null : chopping ? 1.05 + Math.max(0, work) : 1.4 + work,
      armR: c.walk ? null : chopping ? 1.8 - Math.max(0, work) : 1.4 - work }));
    // The chef switches between a chopping knife and a wooden spoon.
    if (!c.walk) {
      const swing = Math.sin(t * (chopping ? 14 : 8)) * (chopping ? 3.2 : 2.5);
      const handX = c.x + 12 * c.look, handY = chefBaseY - 32;
      ctx.save(); ctx.translate(handX, handY); ctx.rotate(chopping ? -.2 + swing * .018 : .45 + swing * .025);
      ctx.strokeStyle = chopping ? '#cbd5e1' : '#8b5a2b'; ctx.lineWidth = chopping ? 2 : 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(chopping ? 4 : 1, chopping ? -15 : -19); ctx.stroke();
      if (!chopping) { ctx.fillStyle = '#b87945'; ctx.beginPath(); ctx.ellipse(1, -21, 3, 5, .15, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    // counter
    const C = L.counter;
    ctx.fillStyle = '#7c2d12'; G.rr(ctx, C.x, C.y, C.w, C.h, 8); ctx.fill();
    ctx.fillStyle = '#9a3412'; G.rr(ctx, C.x, C.y, C.w, 14, 6); ctx.fill();
    const stock = Object.keys(s.cafe.counter).filter((k) => s.cafe.counter[k] > 0);
    if (!stock.length) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Counter empty — cook something!', C.x + C.w / 2, C.y + C.h / 2 + 6); ctx.textAlign = 'left'; }
    const slot = Math.min(56, C.w / Math.max(1, stock.length));
    stock.forEach((id, k) => {
      const x = C.x + slot / 2 + 6 + k * slot, y = C.y + C.h / 2 + 2;
      G.drawEmoji(ctx, dishDef(id).icon, x, y - 4, 28);
      G.outlinedText(ctx, '×' + s.cafe.counter[id], x + 14, y + 14, 13);
    });

    // tables (sorted by y with customers)
    const items = [];
    for (let ti = 0; ti < D.maxTables; ti++) {
      const [x, y] = L.tables[ti];
      if (ti < s.cafe.tables) items.push({ y, f: () => table(ctx, x, y) });
      else if (ti === s.cafe.tables) items.push({ y, f: () => { ctx.save(); ctx.globalAlpha = 0.35; table(ctx, x, y); ctx.restore(); G.outlinedText(ctx, `+${G.fmt(D.tableCost[ti])}`, x, y - 10, 18, '#fde047'); } });
    }
    Cafe.customers.forEach((k) => items.push({ y: k.y + 1, f: () => drawCustomer(ctx, k, t) }));
    if (Cafe.waiter && s.cafe.waiter) { const wt = Cafe.waiter; items.push({ y: wt.y, f: () => G.drawPerson(ctx, wt.x, wt.y, 0.8, { gender: 'male', shirt: '#111827', skin: G.SKINS[2], hair: '#111', tie: true, walk: wt.walk, look: wt.look, t, armR: 2.2 }) }); }
    items.sort((a, b) => a.y - b.y).forEach((it) => it.f());

    ctx.restore();
  };

  function table(ctx, x, y) {
    // round timber bistro table, visible legs, two chairs and a complete place setting
    ctx.save();
    ctx.fillStyle='rgba(48,35,20,.2)';ctx.beginPath();ctx.ellipse(x,y+28,58,13,0,0,Math.PI*2);ctx.fill();
    // chair backs and seats sit behind the table edge
    for(const side of [-1,1]){
      const cx=x+side*57, cy=y+3, backTilt=side*.035;
      ctx.save();ctx.translate(cx,cy);ctx.rotate(backTilt);
      ctx.fillStyle='rgba(61,38,22,.18)';G.rr(ctx,-14,-28,28,31,8);ctx.fill();
      ctx.fillStyle='#704126';G.rr(ctx,-13,-29,26,28,8);ctx.fill();
      ctx.fillStyle='#bd8751';G.rr(ctx,-10,-26,20,20,6);ctx.fill();
      ctx.strokeStyle='rgba(255,220,167,.55)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-7,-24);ctx.quadraticCurveTo(-1,-28,7,-24);ctx.stroke();
      ctx.fillStyle='#c58a4b';G.rr(ctx,-13,-8,26,23,7);ctx.fill();
      ctx.fillStyle='rgba(244,210,157,.7)';G.rr(ctx,-9,-5,18,15,5);ctx.fill();
      ctx.strokeStyle='rgba(111,68,38,.38)';ctx.lineWidth=.8;
      for(let weave=-5;weave<=5;weave+=5){ctx.beginPath();ctx.moveTo(weave,-4);ctx.lineTo(weave,8);ctx.stroke();}

      ctx.fillStyle='#6d3d22';ctx.fillRect(-10,10,5,18);ctx.fillRect(5,10,5,18);
      ctx.strokeStyle='rgba(255,229,190,.5)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-9,12);ctx.lineTo(-9,25);ctx.moveTo(8,12);ctx.lineTo(8,25);ctx.stroke();
      ctx.restore();
    }
    // pedestal and tabletop
    ctx.fillStyle='#80502d';ctx.fillRect(x-5,y-2,10,28);
    ctx.fillStyle='#6e4025';G.rr(ctx,x-49,y-25,98,17,9);ctx.fill();
    const wood=ctx.createLinearGradient(x,y-38,x,y-15);wood.addColorStop(0,'#e2b77e');wood.addColorStop(.55,'#c58b50');wood.addColorStop(1,'#9a6339');
    ctx.fillStyle=wood;G.rr(ctx,x-52,y-36,104,19,9);ctx.fill();
    ctx.strokeStyle='rgba(255,238,196,.72)';ctx.lineWidth=1.5;
    for(let k=-3;k<=3;k++){ctx.beginPath();ctx.moveTo(x-42,y-32+k*2.2);ctx.quadraticCurveTo(x,y-34+k*2.2,x+42,y-32+k*2.2);ctx.stroke();}
    // Subtle wood knots and grain make the tabletop feel crafted, not plastic.
    ctx.fillStyle='rgba(92,53,29,.24)';ctx.beginPath();ctx.ellipse(x-18,y-27,3,1.1,-.2,0,Math.PI*2);ctx.ellipse(x+25,y-31,2.2,.9,.2,0,Math.PI*2);ctx.fill();
    // plates, napkins, cutlery and a little vase
    for(const side of [-1,1]){
      const px=x+side*23, py=y-27;
      ctx.fillStyle='#fffdf5';ctx.beginPath();ctx.ellipse(px,py,12,5,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#d8e4e0';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(px,py,8,3,0,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='#f8f1df';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px+15,py-5);ctx.lineTo(px+15,py+5);ctx.stroke();
    }
    // Tropical centerpiece and a small shareable fruit plate.
    G.drawEmoji(ctx,'🌺',x,y-39,12);
    ctx.fillStyle='#fff9e9';ctx.beginPath();ctx.ellipse(x+1,y-23,8,3,0,0,Math.PI*2);ctx.fill();
    G.drawEmoji(ctx,'🍓',x-2,y-27,7);G.drawEmoji(ctx,'🥭',x+5,y-26,7);

    // Tiny glass with a straw catches light on the table between place settings.
    ctx.fillStyle='rgba(151,222,211,.72)';G.rr(ctx,x-4,y-33,8,11,2);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-1,y-34);ctx.lineTo(x+2,y-43);ctx.stroke();
    ctx.restore();
  }

  function drawCustomer(ctx, k, t) {
    const seated = k.state === 'wait' || k.state === 'eat';
    const look = Object.assign({}, k.look, {
      walk: seated ? 0 : k.walk, look: seated ? (k.side ? -1 : 1) : k.dir || -1, facing: seated ? 'front' : k.facing || 'front', t, sit: seated,
      mood: k.angry ? 'angry' : k.happy || k.state === 'eat' ? 'joy' : k.state === 'wait' && k.patience < 20 ? 'sad' : 'happy',
      wave: k.state === 'wait' && Math.sin(t * 1.15 + k.ti + k.side) > 0.35,
      seed: k.ti * 1.7 + k.side * 2.4,
      armL: k.state === 'eat' ? 1.35 + Math.sin(t * 8.5 + k.ti) * 0.48 : null,
      armR: k.state === 'eat' ? 1.45 + Math.sin(t * 8.5 + k.ti + 1.4) * 0.42 : k.state === 'wait' ? 0.18 + Math.sin(t * 2.8 + k.ti) * 0.12 : k.state === 'in' ? 0.2 + Math.sin(k.walk * Math.PI * 2) * 0.45 : null,
    });
    const idleBob = seated ? Math.sin(t * 3.2 + k.ti * 2 + k.side) * 1.5 : 0;
    G.drawPerson(ctx, k.x, k.y + idleBob, 0.8, look);
    const [tx, ty] = Cafe.L.tables[k.ti];
    if (k.state === 'eat') {
      const plateX = tx + (k.side ? 20 : -20);
      const bite = Math.sin(t * 9 + k.ti) * 2;
      G.drawEmoji(ctx, '🍽️', plateX, ty - 17, 28);
      G.drawEmoji(ctx, D.dish(k.order).icon, plateX, ty - 20 + bite, 20);
      G.drawEmoji(ctx, '❤️', k.x, k.y - 100 - (4 - k.eat) * 8, 16, { alpha: k.eat / 4 });
    }
    if (k.state === 'wait') {
      const bx = k.x, by = k.y - 108;
      const have = (G.state.cafe.counter[k.order] || 0) > 0;
      ctx.fillStyle = have ? '#dcfce7' : '#fff';
      G.rr(ctx, bx - 26, by - 26, 52, 46, 12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - 6, by + 19); ctx.lineTo(bx, by + 30); ctx.lineTo(bx + 6, by + 19); ctx.fill();
      ctx.strokeStyle = have ? '#22c55e' : '#cbd5e1'; ctx.lineWidth = 2.5; G.rr(ctx, bx - 26, by - 26, 52, 46, 12); ctx.stroke();
      G.drawEmoji(ctx, dishDef(k.order).icon, bx, by - 6 + (have ? Math.sin(t * 6) * 2 : 0), 26);
      const p = k.patience / k.max;
      G.bar(ctx, bx, by + 12, 40, 6, p, p > 0.5 ? '#22c55e' : p > 0.25 ? '#facc15' : '#ef4444');
    }
    if (k.angry && k.state === 'out') G.drawEmoji(ctx, '😠', k.x, k.y - 100, 24);
    if (k.happy && k.state === 'out') G.drawEmoji(ctx, '😋', k.x, k.y - 100, 24);
  }

  // ---------- input ----------
  Cafe.pointerDown = (sx,sy) => {
    if(!G.state||!G.state.cafe.built)return false;
    const L=layout(),p=toStage(sx,sy),c=Cafe.chef;
    if(!c.init){c.x=c.tx=L.stoves[0].x;c.y=c.ty=L.chefY+34;c.init=true;}
    const baseY=c.y==null?L.chefY+34:c.y;
    if(Math.abs(p.x-c.x)<34&&p.y>baseY-112&&p.y<baseY+12){Cafe.dragging=true;Cafe.chef.action='idle';Cafe.chef.tx=Cafe.chef.x;Cafe.chef.ty=baseY;return true;}
    return false;
  };
  Cafe.pointerMove = (sx,sy) => {
    if(!Cafe.dragging)return false;
    const L=layout(),p=toStage(sx,sy),c=Cafe.chef;
    c.tx=G.clamp(p.x,34,L.W-34);c.ty=G.clamp(p.y,L.chefY-20,L.chefY+116);
    return true;
  };
  Cafe.pointerUp = (moved) => { if(!Cafe.dragging)return false;Cafe.dragging=false;if(moved)G.ui.toast('Chef moved! 👩‍🍳');return true; };

  Cafe.onTap = (sx, sy) => {
    const s = G.state, L = layout();
    const p = toStage(sx, sy), now = G.now();
    // customers
    for (const k of Cafe.customers) {
      if (k.state !== 'wait') continue;
      if (Math.abs(p.x - k.x) < 34 && p.y < k.y + 10 && p.y > k.y - 140) {
        if (!serve(k)) { G.sfx('error'); G.ui.toast(`No ${D.dish(k.order).icon} ${D.dish(k.order).name} on the counter. Cook some first!`); }
        return;
      }
    }
    // Choose the closest stove in the touch zone. This avoids a tap on a phone
    // being claimed by a neighbouring burner at scaled canvas sizes.
    let stoveHit = -1, stoveDistance = Infinity;
    for (let i = 0; i < D.maxStoves; i++) {
      const sp = L.stoves[i];
      const dx = Math.abs(p.x - sp.x), dy = p.y - sp.y;
      if (dx < 43 && dy < 86) {
        const score = dx * dx + dy * dy * .32;
        if (score < stoveDistance) { stoveDistance = score; stoveHit = i; }
      }
    }
    if (stoveHit >= 0) {
      const i = stoveHit, sp = L.stoves[i], st = s.cafe.stoves[i];
      Cafe.chef.tx = sp.x;
      if (!st) { if (i === s.cafe.stoves.length) buyStove(); return; }
      if (!st.dish) { Cafe.chef.action = 'idle'; return G.ui.dishPicker((id) => cook(i, id)); }
      if (now >= Number(st.t || 0)) return collectCooked(i);
      const d = dishDef(st.dish);
      return G.ui.timerModal(d.icon, d.name, Number(st.t), () => {
        st.t = G.now();
        G.save();
      });
    }
    // locked table
    const ti = s.cafe.tables;
    if (ti < D.maxTables) {
      const [x, y] = L.tables[ti];
      if (Math.abs(p.x - x) < 70 && Math.abs(p.y - y) < 40) return buyTable();
    }
    // counter
    const C = L.counter;
    if (p.x > C.x && p.x < C.x + C.w && p.y > C.y && p.y < C.y + C.h) return G.ui.toast('The counter holds cooked food. Tap waiting customers to serve them!');
  };

  function collectCooked(i) {
    const s = G.state, st = s.cafe.stoves[i];
    if (!st || !st.dish || G.now() < Number(st.t || 0)) return false;
    const d = D.dish(st.dish);
    // Clear the burner first. Even if a reward/UI callback fails, the same batch
    // cannot remain visually on the stove or be collected twice.
    st.dish = null;
    st.t = 0;
    st.startedAt = 0;
    Cafe.chef.action = 'idle';
    if (!d) { G.save(); G.ui.refresh(); return true; }
    s.cafe.counter[d.id] = (s.cafe.counter[d.id] || 0) + d.servings;
    G.track('cook', d.id, 1);
    G.sfx('cookDone');
    G.speak(d.name + ' is ready!');
    const sp = Cafe.L.stoves[i], q = toScreen(sp.x, sp.y - 80);
    G.fx.float(q.x, q.y, `+${d.servings} ${d.icon}`, '#fff');
    G.fx.sparkle(q.x, q.y, 6);
    G.addXP(d.xp);
    G.save();
    G.ui.refresh();
    return true;
  }

  function cook(i, id) {
    const d = D.dish(id), st = G.state.cafe.stoves[i];
    if (!d || !st || st.dish) return;
    if (!G.takeItems(d.ing)) { G.sfx('error'); return G.ui.toast(`Missing ${G.missingText(d.ing)}`); }
    const startedAt = G.now();
    st.dish = d.id;
    st.startedAt = startedAt;
    st.t = startedAt + d.time * 1000;
    Cafe.chef.tx = Cafe.L.stoves[i].x;
    Cafe.chef.action = d.id === 'salad' ? 'chop' : 'stir';
    G.sfx('cook');
    G.save();
    G.ui.refresh();
  }
  function buyStove() {
    const n = G.state.cafe.stoves.length;
    if (n >= D.maxStoves) return;
    G.ui.confirm('New Stove', '<div class="big-emoji">🔥🍳</div>Cook more dishes at the same time!', `Buy for ${G.fmt(D.stoveCost[n])} 🪙`, () => {
      if (!G.spendCoins(D.stoveCost[n])) return;
      G.state.cafe.stoves.push({ dish: null, t: 0 }); G.sfx('levelup'); G.track('buy', 'stove'); G.addXP(5);
    });
  }
  function buyTable() {
    const n = G.state.cafe.tables;
    if (n >= D.maxTables) return;
    G.ui.confirm('New Table', '<div class="big-emoji">🪑🍽️</div>Seat 2 more customers at once!', `Buy for ${G.fmt(D.tableCost[n])} 🪙`, () => {
      if (!G.spendCoins(D.tableCost[n])) return;
      G.state.cafe.tables++; G.sfx('levelup'); G.track('buy', 'table'); G.addXP(5);
    });
  }
  function hireWaiter() {
    if (G.state.cafe.waiter) return G.ui.toast('Your waiter is already hard at work! 🤵');
    if (G.state.level < D.waiter.level) return G.ui.toast(`Waiters can be hired at level ${D.waiter.level}`);
    G.ui.confirm('Hire a Waiter', '<div class="big-emoji">🤵</div>The waiter serves customers automatically when their dish is on the counter.', `Hire for ${G.fmt(D.waiter.cost)} 🪙`, () => {
      if (!G.spendCoins(D.waiter.cost)) return;
      G.state.cafe.waiter = true; G.sfx('levelup'); G.track('buy', 'waiter');
    });
  }

  Cafe.build = () => {
    const s = G.state;
    if (s.level < D.areas.cafe.level) return G.ui.toast(`The café unlocks at level ${D.areas.cafe.level}. Keep farming!`);
    G.ui.confirm('Rebuild the Beach Café', '<div class="big-emoji">🏚️ ➜ ☕</div>Lola Rosa\'s café was wrecked by the storm. Fix it up, cook delicious food and serve the villagers!', `Rebuild for ${D.areas.cafe.buildCost} 🪙`, () => {
      if (!G.spendCoins(D.areas.cafe.buildCost)) return;
      s.cafe.built = true; G.sfx('levelup'); G.fx.confetti(G.main.w, G.main.h, 80); G.track('buy', 'cafe'); G.addXP(10);
      G.main.switchTab('cafe');
    });
  };

  Cafe.actions = () => [
    { icon: '📖', label: 'Recipes', f: () => G.ui.dishPicker(null) },
    { icon: '🔥', label: 'Stove', f: buyStove },
    { icon: '🪑', label: 'Table', f: buyTable },
    { icon: '🤵', label: 'Waiter', level: D.waiter.level, f: hireWaiter },
  ];
})();
