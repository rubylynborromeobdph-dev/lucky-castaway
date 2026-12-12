/* Lucky Castaway - FARM (isometric island, crops, animals, villagers) */
(function () {
  const G = window.G;
  const D = G.DATA;
  const TW = 64, TH = 32, N = 20, SHIFT = 4, ISLAND_CX = 9.5, ISLAND_CY = 9.5;
  // Illustrated isometric world assets. Keep the canvas fallback while images load.
  const cafeArt = new Image();
  cafeArt.src = 'assets/isometric-open-cafe.svg';
  const gardenBedArt = new Image();
  gardenBedArt.src = 'assets/isometric-garden-bed.svg';

  const iso = (i, j) => ({ x: ((i - SHIFT - (j - SHIFT)) * TW) / 2, y: ((i - SHIFT + j - SHIFT) * TH) / 2 });
  const islandRadius = (level) => Math.min(14.2, 13.2 + Math.min(0.4, Math.floor(Math.max(0, level - 1) / 3) * 0.1) + ((G.state && G.state.islandExpansions) || 0) * 0.2);
  const insideIsland = (i, j, level) => Math.hypot(i - ISLAND_CX, j - ISLAND_CY) <= islandRadius(level);

  const Farm = (G.Farm = {
    cam: { x: 0, y: 176, zoom: 1 },
    t: 0,
    tool: null, // {type:'seed', id}
    bubbles: [],
  });

  // ---------- map setup ----------
  const kind = []; // 'water' | 'sand' | 'grass'
  for (let i = 0; i < N; i++) {
    kind[i] = [];
    for (let j = 0; j < N; j++) {
      const d = Math.hypot(i - ISLAND_CX, j - ISLAND_CY) + Math.sin(i * 1.7 + j * 0.9) * 0.34 + Math.sin(i * .63 - j * .82) * .22;
      kind[i][j] = d > 16.1 ? 'water' : d > 12.35 ? 'sand' : 'grass';
    }
  }
  const occ = {}; // "i,j" -> object
  const key = (i, j) => i + ',' + j;

  // A proper six-by-ten rectangular garden district, arranged like a mobile
  // isometric farming sim. Existing crop indices remain stable for old saves.
  const plotTiles = [];
  for (let i = 5; i <= 10; i++) for (let j = 8; j <= 17; j++) plotTiles.push([i, j]);
  plotTiles.forEach(([i, j], idx) => (occ[key(i, j)] = { type: 'plot', idx, i, j }));
  D.producers.forEach((p) => { const [i, j] = p.tile; occ[key(i, j)] = { type: 'prod', id: p.id, i, j }; });
  const buildings = [
    { type: 'bld', id: 'cafe', i: 5, j: 4 },
    { type: 'bld', id: 'aqua', i: 16, j: 15 },
  ];
  const structureZones = [
    ...D.producers.map(p => ({i:p.tile[0],j:p.tile[1],r:2.05})),
    ...buildings.map(b => ({i:b.i,j:b.j,r:b.id==='cafe'?2.8:3.2})),
  ];
  const nearStructure = (i,j) => structureZones.some(o => Math.hypot(i-o.i,j-o.j) < o.r);
  const basePlotTiles = plotTiles.map(p=>p.slice());
  const layout=()=>{if(!G.state.islandLayout)G.state.islandLayout={plots:{},producers:{},buildings:{},palms:{}};return G.state.islandLayout;};
  const plotTile=idx=>layout().plots[idx]||basePlotTiles[idx];
  const producerTile=def=>layout().producers[def.id]||def.tile;
  const buildingTile=b=>layout().buildings[b.id]||[b.i,b.j];
  const palmTile=(pl,idx)=>layout().palms[idx]||[pl.i,pl.j];
  const rebuildOcc=()=>{Object.keys(occ).forEach(k=>delete occ[k]);plotTiles.forEach((p,idx)=>{const [i,j]=plotTile(idx);occ[key(i,j)]={type:'plot',idx,i,j};});D.producers.forEach(p=>{const [i,j]=producerTile(p);occ[key(i,j)]={type:'prod',id:p.id,i,j};});buildings.forEach(b=>{const [i,j]=buildingTile(b);occ[key(i,j)]={type:'bld',id:b.id,i,j};});palms.forEach((p,idx)=>{const [i,j]=palmTile(p,idx);occ[key(i,j)]={type:'palm',i,j,idx};});};
  buildings.forEach((b) => (occ[key(b.i, b.j)] = b));
  // palms on free sand
  const rnd = G.seeded(42);
  const palms = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (kind[i][j] === 'sand' && !occ[key(i, j)] && !nearStructure(i,j) && rnd() < 0.38) { const p = { type: 'palm', i, j, s: 0.8 + rnd() * 0.4, lean: (rnd() - 0.5) * 0.6 }; palms.push(p); occ[key(i, j)] = p; }
  }
  const beachTiles = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (kind[i][j] === 'sand') beachTiles.push([i, j]);
  const walkable = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (insideIsland(i,j,99) && kind[i][j] !== 'water' && !occ[key(i, j)]) walkable.push([i, j]);
  const currentLevel = () => (G.state && G.state.level) || 1;
  const openWalkable = () => walkable.filter(([i,j]) => insideIsland(i,j,currentLevel()) && !nearStructure(i,j));
  const nearbyWalkable = (wx,wy) => {
    const ci=(wy/(TH/2)+wx/(TW/2))/2+SHIFT, cj=(wy/(TH/2)-wx/(TW/2))/2+SHIFT;
    const nearby=openWalkable().filter(([i,j])=>Math.hypot(i-ci,j-cj)<=3.2);
    return nearby.length?nearby:openWalkable();
  };

  // people walking around the farm
  const avatar = { ...iso(7, 8.2), tx: null, ty: null, walk: 0, look: 1 };
  const V = D.villagers;
  const walkers = Object.keys(V).filter((id) => id !== 'tomas').map((id, k) => { const [i, j] = openWalkable()[(k * 7 + 3) % openWalkable().length]; const p = iso(i, j); return { id, x: p.x, y: p.y, tx: p.x, ty: p.y, walk: 0, speed: 0, look: 1, wait: k, emote: '', emoteT: 0, idleSeed: k * 2.37 }; });
  const villagerLines = {
    chief: ['The island is looking better every day!', 'Remember to check your tasks 📜', 'Our ancestors farmed this land for centuries.'],
    lola: ['My café needs fresh ingredients!', 'Customers love a full counter.', 'Cooking is just love you can eat!'],
    tomas: ['The fish are biting today!', 'A happy lagoon is a rich lagoon.', 'Have you fed your fish?'],
    kiko: ['Can I have a strawberry? 🍓', 'I saw a crab dancing!', 'You\'re the coolest castaway ever!'],
    amara: ['I brought some bright fabrics for the market!', 'Let’s make this island bloom!', 'Your garden is looking gorgeous!'],
    mei: ['I found tiny shells by the lagoon!', 'Could you help me gather some fruit?', 'The island sunsets are my favorite!'],
  };

  // ---------- camera ----------
  Farm.fit = (w, h) => {
    // Fit the actual expanded island coastline, not the smaller tile-grid
    // estimate. The old 0.35 minimum forced the map wider than narrow phones.
    const radius = islandRadius((G.state && G.state.level) || 1);
    // The coastline has a 12% organic wobble beyond its nominal radius.
    // Include that silhouette and reserve the HUD/action/tab bands before fitting.
    const worldW = radius * 96 * 1.13;
    const worldH = radius * 49.6 * 1.13;
    const availableW = Math.max(150, w - 28);
    const availableH = Math.max(150, h - 64 - 140);
    const z = Math.min(availableW / worldW, availableH / worldH);
    Farm.cam.zoom = G.clamp(z, 0.12, 2.2);
    Farm.cam.x = 0;
    // Keep the island's centre 38 CSS pixels above screen centre so it sits
    // between the top HUD and bottom controls at every zoom level.
    Farm.cam.y = 176 + 38 / Farm.cam.zoom;
    groundWashKey = '';
  };
  Farm.toScreen = (wx, wy) => {
    const { w, h } = G.main, c = Farm.cam;
    return { x: (wx - c.x) * c.zoom + w / 2, y: (wy - c.y) * c.zoom + h / 2 };
  };
  Farm.toWorld = (sx, sy) => {
    const { w, h } = G.main, c = Farm.cam;
    return { x: (sx - w / 2) / c.zoom + c.x, y: (sy - h / 2) / c.zoom + c.y };
  };

  // The island's soft ground washes are static between camera/level changes.
  // Cache their gradients once instead of rebuilding hundreds of radial gradients
  // on every animation frame, which was a major source of mobile and desktop lag.
  let groundWashCanvas = null;
  let groundWashKey = '';
  // Reusable low-contrast organic grain adds tactile detail without per-frame noise work.
  let terrainTexture = null;
  let terrainPattern = null;
  function getTerrainPattern(ctx) {
    if (terrainPattern) return terrainPattern;
    terrainTexture = document.createElement('canvas');
    terrainTexture.width = terrainTexture.height = 256;
    const grain = terrainTexture.getContext('2d');
    let seed = 918273;
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 1550; i++) {
      const x = random() * 256, y = random() * 256, r = .25 + random() * 1.05;
      grain.fillStyle = random() > .54 ? 'rgba(35,62,34,.16)' : 'rgba(255,244,204,.2)';
      grain.beginPath(); grain.ellipse(x, y, r * 1.7, r, random() * Math.PI, 0, Math.PI * 2); grain.fill();
    }
    for (let i = 0; i < 54; i++) {
      const x = random() * 256, y = random() * 256;
      grain.strokeStyle = random() > .5 ? 'rgba(37,75,39,.12)' : 'rgba(255,244,208,.16)';
      grain.lineWidth = .5 + random() * .5;
      grain.beginPath(); grain.moveTo(x, y); grain.quadraticCurveTo(x + random() * 3, y - 2, x + 2 + random() * 4, y - 1); grain.stroke();
    }
    terrainPattern = ctx.createPattern(terrainTexture, 'repeat');
    return terrainPattern;
  }
  function drawGroundWash(ctx, w, h, z, hw, hh, level) {
    const c = Farm.cam;
    const key = [w, h, z.toFixed(3), c.x.toFixed(1), c.y.toFixed(1), level,
      (G.state && G.state.islandExpansions) || 0].join(':');
    if (!groundWashCanvas || groundWashCanvas.width !== Math.ceil(w) || groundWashCanvas.height !== Math.ceil(h)) {
      groundWashCanvas = document.createElement('canvas');
      groundWashCanvas.width = Math.max(1, Math.ceil(w));
      groundWashCanvas.height = Math.max(1, Math.ceil(h));
      groundWashKey = '';
    }
    if (groundWashKey !== key) {
      const layer = groundWashCanvas.getContext('2d');
      layer.clearRect(0, 0, groundWashCanvas.width, groundWashCanvas.height);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const k = kind[i][j];
        if (k === 'water' || !insideIsland(i, j, level)) continue;
        const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
        const seed = (i * 17 + j * 23) % 9;
        const base = k === 'sand' ? (seed % 2 ? '#f0d79a' : '#ead092') :
          (seed % 3 === 0 ? '#63994a' : seed % 3 === 1 ? '#6b9f4d' : '#65964a');
        const wash = layer.createRadialGradient(p.x - 5 * z, p.y - 5 * z, z, p.x, p.y, Math.max(hw * 1.65, hh * 2.1));
        wash.addColorStop(0, base);
        wash.addColorStop(.68, base);
        wash.addColorStop(1, k === 'sand' ? 'rgba(235,211,151,0)' : 'rgba(101,150,74,0)');
        layer.fillStyle = wash;
        layer.beginPath();
        layer.ellipse(p.x, p.y, hw * 1.7, hh * 2.05, 0, 0, Math.PI * 2);
        layer.fill();

        // Hand-placed-looking island detail: pebble clusters along the beach,
        // tiny grass tufts in clearings, and broad leaf shadows in the garden.
        const seedA = (i * 73 + j * 41) % 97;
        const seedB = (i * 29 + j * 61) % 89;
        if (k === 'sand') {
          for (let n = 0; n < 3; n++) {
            const ox = ((seedA + n * 17) % 31 - 15) * z;
            const oy = ((seedB + n * 11) % 13 - 6) * z;
            layer.fillStyle = n === 1 ? 'rgba(255,247,218,.5)' : 'rgba(151,119,77,.24)';
            layer.beginPath();
            layer.ellipse(p.x + ox, p.y + oy, (1.7 + n * .35) * z, (1 + n * .2) * z, .35, 0, Math.PI * 2);
            layer.fill();
          }
        } else if (seedA % 3 !== 0) {
          const gx = p.x + (seedA % 21 - 10) * z;
          const gy = p.y + (seedB % 11 - 5) * z;
          layer.strokeStyle = 'rgba(35,82,43,.42)';
          layer.lineWidth = Math.max(.7, 1.1 * z);
          layer.lineCap = 'round';
          layer.beginPath();
          layer.moveTo(gx, gy + 2 * z);
          layer.quadraticCurveTo(gx - 3 * z, gy - 3 * z, gx - 4 * z, gy - 5 * z);
          layer.moveTo(gx, gy + 2 * z);
          layer.quadraticCurveTo(gx + 2 * z, gy - 4 * z, gx + 4 * z, gy - 5 * z);
          layer.stroke();
          layer.fillStyle = 'rgba(225,231,151,.3)';
          layer.beginPath();
          layer.ellipse(gx - 4 * z, gy - 4 * z, 2.1 * z, .8 * z, -.5, 0, Math.PI * 2);
          layer.ellipse(gx + 4 * z, gy - 4 * z, 2.1 * z, .8 * z, .5, 0, Math.PI * 2);
          layer.fill();
        }
      }
      groundWashKey = key;
    }
    ctx.drawImage(groundWashCanvas, 0, 0, w, h);
  }

  Farm.worldTile = (wx,wy) => { const i=(wy/(TH/2)+wx/(TW/2))/2+SHIFT,j=(wy/(TH/2)-wx/(TW/2))/2+SHIFT;return {i:Math.round(i),j:Math.round(j)}; };
  Farm.editor={drag:null,preview:null};
  const editorTile=o=>o.kind==='plot'?plotTile(o.idx):o.kind==='producer'?producerTile(D.prod(o.id)):o.kind==='building'?buildingTile(buildings.find(b=>b.id===o.id)):palmTile(palms[o.idx],o.idx);
  Farm.editorDown=(sx,sy)=>{const tileWorld=Farm.toWorld(sx,sy),tile=Farm.worldTile(tileWorld.x,tileWorld.y),all=[];plotTiles.forEach((p,idx)=>all.push({kind:'plot',idx}));D.producers.forEach(p=>all.push({kind:'producer',id:p.id}));buildings.forEach(b=>all.push({kind:'building',id:b.id}));palms.forEach((p,idx)=>all.push({kind:'palm',idx}));let best=null,score=Infinity;all.forEach(o=>{const [i,j]=editorTile(o),q=Farm.toScreen(iso(i,j).x,iso(i,j).y),isTall=o.kind==='producer'||o.kind==='building'||o.kind==='palm';const dx=(sx-q.x)/(Farm.cam.zoom*(isTall?1.7:1)),dy=(sy-q.y)/(Farm.cam.zoom*(isTall?2.8:1));const d=Math.hypot(dx,dy);if(d<score){score=d;best=o;}});if(score>(best&&best.kind==='plot'?30:72))return false;Farm.editor.drag={...best,from:editorTile(best)};Farm.editor.preview=tile;return true;};
  Farm.editorMove=(sx,sy)=>{if(!Farm.editor.drag)return;const w=Farm.toWorld(sx,sy);Farm.editor.preview=Farm.worldTile(w.x,w.y);};
  Farm.editorUp=(sx,sy,moved)=>{const o=Farm.editor.drag;if(!o)return;Farm.editor.drag=null;if(!moved){Farm.editor.preview=null;return;}const w=Farm.toWorld(sx,sy),to=Farm.worldTile(w.x,w.y);if(to.i<0||to.j<0||to.i>=N||to.j>=N||!insideIsland(to.i,to.j,currentLevel())||kind[to.i][to.j]==='water'){Farm.editor.preview=null;G.ui.toast('Choose a clear spot on the island, not the water.');return;}const occupied=[];plotTiles.forEach((p,n)=>{if(o.kind!=='plot'||n!==o.idx)occupied.push(plotTile(n));});D.producers.forEach(p=>{if(o.kind!=='producer'||p.id!==o.id)occupied.push(producerTile(p));});buildings.forEach(b=>{if(o.kind!=='building'||b.id!==o.id)occupied.push(buildingTile(b));});palms.forEach((p,n)=>{if(o.kind!=='palm'||n!==o.idx)occupied.push(palmTile(p,n));});if(occupied.some(([i,j])=>i===to.i&&j===to.j)||G.state.islandDecorations.some(d=>d.i===to.i&&d.j===to.j)){Farm.editor.preview=null;G.ui.toast('That tile is occupied. Choose another spot.');return;}const L=layout();if(o.kind==='plot')L.plots[o.idx]=[to.i,to.j];else if(o.kind==='producer')L.producers[o.id]=[to.i,to.j];else if(o.kind==='building')L.buildings[o.id]=[to.i,to.j];else L.palms[o.idx]=[to.i,to.j];rebuildOcc();Farm.editor.preview=null;G.save();G.ui.refresh();G.sfx('tap');G.ui.toast('Moved and saved! ✨');};
  Farm.editorDraw=(ctx,z)=>{const p=Farm.editor.preview;if(!p)return;const q=Farm.toScreen(iso(p.i,p.j).x,iso(p.i,p.j).y);ctx.save();ctx.strokeStyle='#fff2a8';ctx.lineWidth=2.5;ctx.fillStyle='rgba(255,235,150,.18)';ctx.beginPath();ctx.ellipse(q.x,q.y,27*z,16*z,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();};
  Farm.canPlaceDecoration = (i,j,ignoreIndex) => {
    const occupiedPlot=plotTiles.some((p,n)=>{const q=plotTile(n);return q[0]===i&&q[1]===j;});
    const occupiedStructure=D.producers.some(p=>{const q=producerTile(p);return q[0]===i&&q[1]===j;})||buildings.some(b=>{const q=buildingTile(b);return q[0]===i&&q[1]===j;});
    if(i<0||j<0||i>=N||j>=N||!insideIsland(i,j,currentLevel())||kind[i][j]==='water'||occupiedStructure||occupiedPlot)return false;
    if(!walkable.some(([x,y])=>x===i&&y===j))return false;
    return !G.state.islandDecorations.some((d,n)=>n!==ignoreIndex&&d.i===i&&d.j===j);
  };
  Farm.pan = (dx, dy) => {
    const c = Farm.cam;
    c.x = G.clamp(c.x - dx / c.zoom, -N * TW * 0.5, N * TW * 0.5);
    c.y = G.clamp(c.y - dy / c.zoom, 0, N * TH);
  };
  Farm.zoomAt = (f, sx, sy) => {
    const before = Farm.toWorld(sx, sy);
    Farm.cam.zoom = G.clamp(Farm.cam.zoom * f, 0.12, 2.5);
    const after = Farm.toWorld(sx, sy);
    Farm.cam.x += before.x - after.x; Farm.cam.y += before.y - after.y;
  };

  // ---------- update ----------
  Farm.update = (dt) => {
    Farm.t += dt;
    // avatar walking
    if (avatar.tx != null) {
      const dx = avatar.tx - avatar.x, dy = avatar.ty - avatar.y, d = Math.hypot(dx, dy);
      if (d < 2) { avatar.tx = null; avatar.walk = 0; }
      else { const sp = Math.min(d, 130 * dt); avatar.x += (dx / d) * sp; avatar.y += (dy / d) * sp; avatar.walk += dt * 2.2; avatar.look = dx >= 0 ? 1 : -1; avatar.facing = 'front'; }
    }
    walkers.forEach((v) => {
      const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy);
      v.emoteT = Math.max(0, (v.emoteT || 0) - dt);
      if (d < 2) {
        v.walk = 0; v.speed = 0; v.wait -= dt;
        if (v.wait <= 0) {
          if (Math.random() < 0.58) { v.emote = G.choice(['wave','heart','sparkle','thought']); v.emoteT = G.rand(1.1,2.0); }
          const [i, j] = G.choice(nearbyWalkable(v.x,v.y)); const p = iso(i, j); v.tx = p.x; v.ty = p.y; v.wait = G.rand(3, 7);
        }
      } else { const targetSpeed = Math.min(48, d * 1.8); v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 3.5); const sp = Math.min(d, v.speed * dt); v.x += (dx / d) * sp; v.y += (dy / d) * sp; v.walk += dt * (1.35 + v.speed * .012); v.look = dx >= 0 ? 1 : -1; v.facing = 'front'; }
    });
    Farm.bubbles = Farm.bubbles.filter((b) => (b.t -= dt) > 0);
  };

  // ---------- drawing ----------
  function diamond(ctx, x, y, hw, hh) {
    ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x + hw, y); ctx.lineTo(x, y + hh); ctx.lineTo(x - hw, y); ctx.closePath();
  }
  function hut(ctx, sx, sy, z, wall, roof, size = 1, alpha = 1) {
    const hw = TW * 0.36 * z * size, hh = TH * 0.36 * z * size, H = 30 * z * size;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.fillStyle = shade(wall, -25);
    ctx.beginPath(); ctx.moveTo(sx - hw, sy); ctx.lineTo(sx, sy + hh); ctx.lineTo(sx, sy + hh - H); ctx.lineTo(sx - hw, sy - H); ctx.fill();
    ctx.fillStyle = wall;
    ctx.beginPath(); ctx.moveTo(sx, sy + hh); ctx.lineTo(sx + hw, sy); ctx.lineTo(sx + hw, sy - H); ctx.lineTo(sx, sy + hh - H); ctx.fill();
    // door
    ctx.fillStyle = '#3f2a14';
    ctx.beginPath(); ctx.moveTo(sx + hw * 0.3, sy + hh * 0.7); ctx.lineTo(sx + hw * 0.65, sy + hh * 0.35); ctx.lineTo(sx + hw * 0.65, sy + hh * 0.35 - H * 0.55); ctx.lineTo(sx + hw * 0.3, sy + hh * 0.7 - H * 0.55); ctx.fill();
    const ax = sx, ay = sy - H - 26 * z * size;
    ctx.fillStyle = shade(roof, -20);
    ctx.beginPath(); ctx.moveTo(sx - hw - 5 * z, sy - H + 2 * z); ctx.lineTo(sx, sy + hh - H + 5 * z); ctx.lineTo(ax, ay); ctx.fill();
    ctx.fillStyle = roof;
    ctx.beginPath(); ctx.moveTo(sx, sy + hh - H + 5 * z); ctx.lineTo(sx + hw + 5 * z, sy - H + 2 * z); ctx.lineTo(ax, ay); ctx.fill();
    ctx.restore();
    return H + 26 * z * size;
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = G.clamp((n >> 16) + amt, 0, 255), g = G.clamp(((n >> 8) & 255) + amt, 0, 255), b = G.clamp((n & 255) + amt, 0, 255);
    return `rgb(${r},${g},${b})`;
  }
  function label(ctx, text, x, y, z, bg = 'rgba(15,23,42,.75)') {
    ctx.save();
    const fs = G.clamp(12 * z, 9, 16);
    ctx.font = `800 ${fs}px system-ui, sans-serif`;
    const w = ctx.measureText(text).width + fs;
    G.rr(ctx, x - w / 2, y - fs * 0.85, w, fs * 1.7, fs * 0.85); ctx.fillStyle = bg; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1);
    ctx.restore();
  }

  Farm.draw = (ctx, w, h) => {
    rebuildOcc();
    const s = G.state, z = Farm.cam.zoom, t = Farm.t, now = G.now();
    // ocean
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#20b8c4'); g.addColorStop(.42, '#0796ad'); g.addColorStop(1, '#075b78');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Layered long-form swells create a continuous moving sea instead of scattered dashes.
    ctx.save();
    for(let band=0;band<(G.lowPower?4:6);band++){
      const baseY=h*(.12+band*.095), amp=3+(band%3)*2.2, wavelength= Math.max(90,w*.34+(band%4)*27);
      const drift=t*(9+band*1.7)*(band%2?1:-1);
      ctx.beginPath();
      for(let x=-wavelength;x<=w+wavelength;x+=12){
        const phase=(x+drift+band*53)/wavelength*Math.PI*2;
        const yy=baseY+Math.sin(phase)*amp+Math.sin(phase*.48+t*.45+band)*amp*.42;
        if(x===-wavelength)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);
      }
      ctx.strokeStyle=band%3===0?'rgba(218,255,246,.18)':'rgba(7,74,103,.10)';
      ctx.lineWidth=band%3===0?2.2:1.4;ctx.globalAlpha=.55+.18*Math.sin(t*.55+band);ctx.stroke();
    }
    // Broad travelling wave crests roll diagonally across the surface.
    for(let wave=0;wave<(G.lowPower?3:5);wave++){
      const phase=t*(.42+wave*.035)+wave*1.73;
      const x=((phase*105)%(w+220))-110;
      const y=h*(.16+(wave%5)*.145)+Math.sin(phase*.7)*8;
      const len=34+(wave%3)*18;
      ctx.globalAlpha=.12+.09*(.5+.5*Math.sin(phase*2));
      ctx.strokeStyle='#e6fffa';ctx.lineWidth=2.4+(wave%2);
      ctx.beginPath();ctx.moveTo(x-len,y);
      ctx.bezierCurveTo(x-len*.45,y-5-Math.sin(phase)*2,x+len*.25,y+4,x+len,y-1);ctx.stroke();
      ctx.globalAlpha*=.55;ctx.beginPath();ctx.moveTo(x-len*.45,y+4);ctx.quadraticCurveTo(x,y+1,x+len*.55,y+3);ctx.stroke();
    }
    // Small surface ripples drift at different speeds to suggest overlapping currents.
    for (let k = 0; k < (G.lowPower ? 12 : 22); k++) {
      const yy = ((k * 47 + t * (7 + k % 4)) % (h + 40)) - 20;
      const xx = ((k * 211 + t * (5 + k % 3)) % (w + 50)) - 25;
      const len = 12 + (k % 5) * 7, swell=Math.sin(t*1.3+k*1.7);
      ctx.globalAlpha = .18 + .15 * (.5 + .5 * swell);
      ctx.strokeStyle = k%4===0?'rgba(238,255,250,.45)':'rgba(6,75,103,.20)';
      ctx.lineWidth = k%4===0?1.5:1;
      ctx.beginPath();ctx.moveTo(xx,yy);
      ctx.quadraticCurveTo(xx+len*.5,yy-2-swell*1.7,xx+len,yy);ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Sunlit glints and soft drifting cloud reflections animate the open water.
    for (let q = 0; q < 12; q++) {
      const x = ((q * 97 + t * (9 + q % 5)) % (w + 24)) - 12;
      const y = h * (.08 + (q % 7) * .105) + Math.sin(t * .8 + q * 1.7) * 5;
      const pulse = .18 + .28 * (.5 + .5 * Math.sin(t * 2.4 + q));
      ctx.fillStyle = 'rgba(230,255,250,' + pulse + ')';
      ctx.beginPath(); ctx.ellipse(x, y, 2.5 + (q % 3), 1.1, -.12, 0, Math.PI * 2); ctx.fill();
    }
    // Little fish silhouettes glide beneath the surface, visible only in the water layer.
    for (let q = 0; q < 4; q++) {
      const fx = ((t * (13 + q * 3) + q * (w / 4)) % (w + 80)) - 40;
      const fy = h * (.12 + q * .075) + Math.sin(t * 1.1 + q * 2) * 7;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(Math.cos(t * .45 + q) < 0 ? -1 : 1, 1);
      ctx.globalAlpha = .24; ctx.fillStyle = '#d5fbf5';
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-13, -4); ctx.lineTo(-13, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Coordinated schools of tropical fish drift through the open water.
    // Their spacing, tail beats and body roll vary gently so they feel alive.
    for (let school = 0; school < (G.lowPower ? 2 : 3); school++) {
      const direction = school % 2 ? -1 : 1;
      const speed = 10 + school * 3.5;
      const travel = (t * speed * direction + school * (w * .43) + w * 2) % (w + 150);
      const sx = direction > 0 ? travel - 75 : w - travel + 75;
      const sy = h * (.28 + school * .105) + Math.sin(t * .62 + school * 2.4) * 12;
      for (let fish = 0; fish < 5; fish++) {
        const lag = fish * 12;
        const fx = sx - direction * lag;
        const fy = sy + Math.sin(t * 1.8 + fish * 1.25 + school) * (3 + fish * .35);
        const beat = Math.sin(t * 8 + fish * 1.7 + school);
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(direction, 1);
        ctx.globalAlpha = .34 + .08 * Math.sin(t * 1.4 + fish);
        const body = ctx.createLinearGradient(0, -4, 0, 4);
        body.addColorStop(0, school === 1 ? '#b8eee2' : '#f8df9d');
        body.addColorStop(.55, school === 1 ? '#4eabb0' : '#e89b62');
        body.addColorStop(1, '#286d82');
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(0, 0, 7.2, 3.1, Math.sin(t + fish) * .05, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = school === 1 ? '#d8f8e9' : '#ffe7b5';
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-10, -3.2 - beat * 1.3); ctx.lineTo(-10, 3.2 + beat * 1.3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(2, -5 - beat); ctx.lineTo(4, -2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.arc(4.1, -.7, .65, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // Two broad rays glide beneath the surface with slow, wing-like fin motion.
    for (let ray = 0; ray < (G.lowPower ? 1 : 2); ray++) {
      const rx = ((t * (7 + ray * 2) + ray * (w * .62) + w) % (w + 180)) - 90;
      const ry = h * (.43 + ray * .11) + Math.sin(t * .5 + ray * 2) * 15;
      const flap = Math.sin(t * 2.1 + ray) * 3;
      ctx.save(); ctx.translate(rx, ry); ctx.globalAlpha = .13;
      ctx.fillStyle = '#164e63';
      ctx.beginPath(); ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(-29, -13 - flap, -43, -10 - flap);
      ctx.quadraticCurveTo(-35, 1, -15, 4);
      ctx.quadraticCurveTo(-4, 8, 0, 4);
      ctx.quadraticCurveTo(15, 8, 31, 1 + flap);
      ctx.quadraticCurveTo(42, -7 + flap, 43, -10 + flap);
      ctx.quadraticCurveTo(25, -13 + flap, 12, 0);
      ctx.quadraticCurveTo(2, 6, -13, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(218,248,244,.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(1, 13, 5, 18); ctx.stroke();
      ctx.restore();
    }

    // Fine moving caustics and soft reflected light give the open sea a more
    // layered, glassy surface without turning the water into noisy decoration.
    ctx.save();
    for(let q=0;q<10;q++){
      const phase=t*(.22+(q%4)*.045)+q*1.71;
      const x=((q*137+t*(4.5+q%3))%(w+100))-50;
      const y=h*(.11+(q%7)*.105)+Math.sin(phase)*7;
      const rx=15+(q%4)*8, ry=2.2+(q%3)*.7;
      ctx.globalAlpha=.055+.045*(.5+.5*Math.sin(phase*1.8));
      ctx.strokeStyle=q%3===0?'#f5fff0':'#b9f4eb';
      ctx.lineWidth=1.2;
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,Math.sin(phase)*.08,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x-rx*.55,y+4);ctx.quadraticCurveTo(x,y+2+Math.sin(phase)*2,x+rx*.62,y+4);ctx.stroke();
    }
    ctx.restore();

    // A warm tropical sun and layered drifting clouds give the island a stronger sense of depth.
    const sunX = w * .82, sunY = h * .12;
    const sunGlow = ctx.createRadialGradient(sunX,sunY,3,sunX,sunY,Math.max(34,w*.085));
    sunGlow.addColorStop(0,'rgba(255,244,183,.34)');sunGlow.addColorStop(1,'rgba(255,244,183,0)');
    ctx.fillStyle=sunGlow;ctx.fillRect(sunX-w*.1,sunY-w*.1,w*.2,w*.2);
    ctx.fillStyle='rgba(255,239,174,.9)';ctx.beginPath();ctx.arc(sunX,sunY,Math.max(10,w*.018),0,Math.PI*2);ctx.fill();
    for(let c=0;c<3;c++){
      const cx=((c* w*.43+t*(5+c*1.8))%(w+180))-90, cy=h*(.08+c*.075);
      ctx.save();ctx.globalAlpha=.22;ctx.fillStyle='#f4ffff';
      ctx.beginPath();ctx.ellipse(cx,cy,35,10,0,0,Math.PI*2);ctx.ellipse(cx+22,cy-5,22,12,0,0,Math.PI*2);ctx.ellipse(cx-20,cy-3,19,9,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    // distant seabirds glide in lazy loops above the island
    ctx.save();
    ctx.strokeStyle = 'rgba(15,67,76,.48)';
    ctx.lineWidth = Math.max(1, 1.5 * z);
    for (let b = 0; b < 4; b++) {
      const bx = ((t * (22 + b * 4) + b * (w / 3)) % (w + 80)) - 40;
      const by = h * (0.16 + b * 0.045) + Math.sin(t * 1.3 + b * 2) * 8;
      const wing = 3 + Math.sin(t * 7 + b) * 2;
      ctx.beginPath();
      ctx.moveTo(bx - 8, by); ctx.quadraticCurveTo(bx - 4, by - wing, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - wing, bx + 8, by);
      ctx.stroke();
    }
    ctx.restore();
    // A small outrigger canoe glides across the distant water, bobbing gently
    // behind the island so it never obscures crops, villagers, or the dock.
    {
      const boatX = ((t * 17) % (w + 180)) - 90;
      const boatY = h * 0.69 + Math.sin(t * 1.35) * 3;
      ctx.save(); ctx.translate(boatX, boatY); ctx.scale(0.82, 0.82);
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = 'rgba(225,250,255,.42)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 8, 37 + Math.sin(t * 2) * 2, 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#754324'; ctx.beginPath(); ctx.moveTo(-31, 0); ctx.quadraticCurveTo(-22, 13, 25, 8); ctx.lineTo(34, -1); ctx.quadraticCurveTo(0, 5, -31, 0); ctx.fill();
      ctx.fillStyle = '#d6a45f'; ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-5, -29); ctx.lineTo(13, -3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b472c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-5, -31); ctx.stroke();
      ctx.fillStyle = '#f7e7c3'; ctx.beginPath(); ctx.moveTo(-4, -27); ctx.lineTo(10, -5); ctx.lineTo(-4, -5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b87942'; ctx.beginPath(); ctx.ellipse(-37, 2, 13, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // A playful dolphin occasionally breaks the distant surface, then slips back
    // into the sea. Its splash is drawn in this background layer, behind the island.
    {
      const cycle = (t + 4.5) % 12;
      if (cycle < 1.35) {
        const u = cycle / 1.35;
        const dx = w * (0.18 + u * 0.64);
        const baseY = h * 0.58;
        const lift = Math.sin(u * Math.PI) * 38;
        ctx.save(); ctx.translate(dx, baseY - lift); ctx.rotate((u - 0.5) * 0.5);
        ctx.globalAlpha = 0.78 * Math.sin(Math.min(1, u * 5, (1 - u) * 5) * Math.PI / 2);
        ctx.fillStyle = '#7dd3e8';
        ctx.beginPath(); ctx.ellipse(0, 0, 19, 8, -0.12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(12, -1); ctx.lineTo(25, -9); ctx.lineTo(21, 2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(3, -15); ctx.lineTo(8, -5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f7fa'; ctx.beginPath(); ctx.ellipse(1, 3, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.save(); ctx.globalAlpha = 0.38 * (1 - u); ctx.strokeStyle = '#e0fbff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(dx, baseY + 3, 20 + u * 14, 4, 0, 0, Math.PI * 2); ctx.stroke();
        for (let q = 0; q < 5; q++) {
          const a = q / 5 * Math.PI * 2;
          ctx.beginPath(); ctx.arc(dx + Math.cos(a) * (13 + u * 12), baseY - 2 - Math.sin(u * Math.PI) * 5, 1.5, 0, Math.PI * 2); ctx.fillStyle = '#e0fbff'; ctx.fill();
        }
        ctx.restore();
      }
    }


    // Passing island traffic: a working fishing launch and a small inter-island ferry.
    const drawPassingVessel=(x,y,scale,kind,phase)=>{
      ctx.save();ctx.translate(x,y+Math.sin(t*1.25+phase)*2.4);ctx.scale(scale,scale);
      ctx.globalAlpha=.94;
      ctx.fillStyle='rgba(4,42,55,.18)';ctx.beginPath();ctx.ellipse(0,10,47,5,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=kind==='ferry'?'#244f58':'#694126';
      ctx.beginPath();ctx.moveTo(-43,0);ctx.quadraticCurveTo(-28,15,26,10);ctx.lineTo(45,-1);ctx.quadraticCurveTo(5,4,-43,0);ctx.fill();
      ctx.fillStyle=kind==='ferry'?'#f3e7c7':'#bd8050';
      ctx.beginPath();ctx.moveTo(-32,-2);ctx.lineTo(32,-2);ctx.lineTo(24,7);ctx.lineTo(-24,7);ctx.closePath();ctx.fill();
      if(kind==='ferry'){
        ctx.fillStyle='#f8f2dc';G.rr(ctx,-13,-22,29,19,3);ctx.fill();
        ctx.fillStyle='#78c5cb';for(let q=0;q<3;q++)ctx.fillRect(-9+q*8,-17,5,6);
        ctx.fillStyle='#d45d48';ctx.fillRect(-15,-25,34,4);
        ctx.strokeStyle='#fff4d4';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(2,-22);ctx.lineTo(2,-32);ctx.stroke();
      }else{
        ctx.strokeStyle='#58351f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(0,-31);ctx.stroke();
        ctx.fillStyle='#f8e8c6';ctx.beginPath();ctx.moveTo(2,-29);ctx.lineTo(19,-7);ctx.lineTo(2,-7);ctx.closePath();ctx.fill();
        ctx.fillStyle='#d36d45';ctx.fillRect(-5,-9,10,5);
      }
      // A tapered, broken wake and a pair of trailing foam ribbons give the hull
      // a sense of weight and forward motion.
      ctx.strokeStyle='rgba(238,255,250,.58)';ctx.lineWidth=1.7;ctx.beginPath();
      ctx.moveTo(-54,11);ctx.quadraticCurveTo(-34,18,-10,14);ctx.moveTo(27,14);ctx.quadraticCurveTo(50,18,67,10);ctx.stroke();
      ctx.strokeStyle='rgba(220,250,245,.24)';ctx.lineWidth=2.4;
      for(let wake=0;wake<3;wake++){const spread=wake*7,fade=.42-wake*.09;ctx.globalAlpha=fade;ctx.beginPath();ctx.moveTo(-50-spread,15+spread*.3);ctx.quadraticCurveTo(-26-spread,22+spread*.35,2-spread,17+spread*.3);ctx.stroke();}
      ctx.globalAlpha=.94;
      if(kind==='ferry'){
        // Tiny passenger silhouettes behind the windows.
        for(let q=0;q<3;q++){ctx.fillStyle='#b77c59';ctx.beginPath();ctx.arc(-7+q*8,-14,1.8,0,Math.PI*2);ctx.fill();}
        ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-8,-16,2,3);ctx.fillRect(8,-16,2,3);
      }else{
        // A little net bundle and bow rope make the launch feel like a working boat.
        ctx.strokeStyle='#e5c18d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-25,-2);ctx.lineTo(-17,-8);ctx.lineTo(-8,-2);ctx.stroke();
        ctx.fillStyle='#e7c18b';ctx.beginPath();ctx.arc(26,-2,2,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    };
    const ferryX=((t*10+240)%(w+220))-110;
    drawPassingVessel(ferryX,h*.075,.72,'ferry',2.1);
    const launchX=w-(((t*15+80)%(w+180))-90);
    drawPassingVessel(launchX,h*.13,.48,'launch',.7);
    // A larger inter-island cargo dhow crosses on a slower route, with a longer wake.
    const dhowX=((t*6.2+430)%(w+300))-150;
    ctx.save();ctx.translate(dhowX,h*.235+Math.sin(t*.8+1.7)*2.8);ctx.scale(.92,.92);ctx.globalAlpha=.78;
    ctx.fillStyle='#583c2c';ctx.beginPath();ctx.moveTo(-58,0);ctx.quadraticCurveTo(-36,17,38,12);ctx.lineTo(59,-2);ctx.quadraticCurveTo(0,5,-58,0);ctx.fill();
    ctx.fillStyle='#d9b47a';ctx.beginPath();ctx.moveTo(-15,-3);ctx.lineTo(-9,-43);ctx.lineTo(20,-4);ctx.closePath();ctx.fill();ctx.fillStyle='#f5e8ca';ctx.beginPath();ctx.moveTo(-7,-38);ctx.lineTo(15,-7);ctx.lineTo(-7,-7);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#68452e';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-9,-3);ctx.lineTo(-9,-46);ctx.stroke();ctx.strokeStyle='rgba(230,255,250,.42)';ctx.lineWidth=2;for(let wake=0;wake<3;wake++){ctx.beginPath();ctx.moveTo(-66-wake*7,10+wake*3);ctx.quadraticCurveTo(-42-wake*7,17+wake*3,-18-wake*7,12+wake*3);ctx.stroke();}ctx.restore();

    // Clip the tile ground to a softly irregular coastline so the island reads as one
    // continuous landform rather than a square pile of blocks.
    const coast = Farm.toScreen(iso(ISLAND_CX,ISLAND_CY).x,iso(ISLAND_CX,ISLAND_CY).y);
    const coastR = islandRadius(G.state.level), coastRx = coastR * 48 * z, coastRy = coastR * 24.8 * z;
    ctx.save();ctx.beginPath();
    for(let q=0;q<64;q++){
      const a=q/64*Math.PI*2;
      const wobble=1+Math.sin(a*2+.35)*.052+Math.sin(a*3+1.1)*.034+Math.cos(a*5-.6)*.022+Math.sin(a*7+2)*.012;
      const px=coast.x+Math.cos(a)*coastRx*wobble,py=coast.y+Math.sin(a)*coastRy*wobble;
      if(q===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.closePath();ctx.clip();
    const hw = (TW / 2) * z, hh = (TH / 2) * z;
    // One continuous landform replaces the old stack of hard-edged tile slabs.
    // The irregular coastline clips the layered ground, while cached colour washes
    // provide quiet sand and grass variation without visible diamond seams.
    const islandBase = ctx.createLinearGradient(0, coast.y - coastRy, 0, coast.y + coastRy);
    islandBase.addColorStop(0, '#d8c18a');
    islandBase.addColorStop(.16, '#e4d09b');
    islandBase.addColorStop(.28, '#a5bd72');
    islandBase.addColorStop(.56, '#78a85a');
    islandBase.addColorStop(1, '#4c8548');
    ctx.fillStyle = islandBase; ctx.fillRect(0, 0, w, h);
    // Cached soft ground washes add blended terrain colour with no tile outlines.
    drawGroundWash(ctx, w, h, z, hw, hh, s.level);
    // Fine soil and leaf-litter grain breaks up broad colour fields.
    ctx.save(); ctx.globalAlpha = .42; ctx.fillStyle = getTerrainPattern(ctx);
    ctx.fillRect(0, 0, w, h); ctx.restore();
    // Soft irregular patches add natural variation without hard tile edges.
    for(let q=0;q<34;q++){
      const a=q*2.399,rad=2.2+(q%6)*.78;
      const p=Farm.toScreen(iso(ISLAND_CX+Math.cos(a)*rad,ISLAND_CY+Math.sin(a)*rad).x,iso(ISLAND_CX+Math.cos(a)*rad,ISLAND_CY+Math.sin(a)*rad).y);
      ctx.save();ctx.globalAlpha=.055+(q%3)*.012;ctx.fillStyle=q%4===0?'#d7e5a0':'#294f2c';
      ctx.beginPath();ctx.ellipse(p.x,p.y,(8+q%5*2)*z,(4+q%3)*z,a*.2,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    // Soft top-left lighting gives each tile a little volume without returning to a blocky look.
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (kind[i][j] === 'water' || !insideIsland(i,j,G.state.level)) continue;
      const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
      const seed = (i * 29 + j * 17) % 13;
      if (kind[i][j] === 'grass') {
        ctx.save(); ctx.globalAlpha = 0.10;
        ctx.fillStyle = '#f4ffd2'; diamond(ctx, p.x - 2*z, p.y - 2*z, hw * .72, hh * .68); ctx.fill();
        ctx.restore();
        if (!occ[key(i,j)] && seed < (G.lowPower ? 3 : 6)) {
          const sway = Math.sin(t * 1.35 + seed + i*.7) * 1.8 * z;
          ctx.save(); ctx.strokeStyle = seed%3===0 ? '#b6cb79' : seed%3===1?'#91b36b':'#7fa65d';
          ctx.globalAlpha = .72; ctx.lineWidth = Math.max(.8, 1.15*z); ctx.lineCap = 'round';
          for (let blade = 0; blade < (G.lowPower ? 2 : 4); blade++) {
            const bx = p.x + (blade - 1.5) * 2.3*z + sway;
            ctx.beginPath(); ctx.moveTo(bx, p.y + 4*z); ctx.quadraticCurveTo(bx - 2*z, p.y - 2*z, bx + (blade-1.5)*2*z, p.y - (5 + (seed%3)*1.8)*z); ctx.stroke();
          }
          // Tiny wildflowers grow naturally between the grass tufts.
          if (!occ[key(i,j)] && seed % 4 === 1) {
            const fx=p.x+(seed%3-1)*5*z, fy=p.y+1*z+Math.sin(t*.8+i+j)*.5*z;
            const petals=['#fff1cf','#f8c7d8','#f6dc87'][(i+j)%3];
            ctx.save();ctx.globalAlpha=.86;ctx.fillStyle=petals;
            for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;ctx.beginPath();ctx.ellipse(fx+Math.cos(a)*2.1*z,fy+Math.sin(a)*1.8*z,1.7*z,1.1*z,a,0,Math.PI*2);ctx.fill();}
            ctx.fillStyle='#e9ae45';ctx.beginPath();ctx.arc(fx,fy,1.1*z,0,Math.PI*2);ctx.fill();ctx.restore();
          }
          ctx.restore();
        }
      } else if (seed < 7) {
        ctx.save(); ctx.globalAlpha = .13; ctx.strokeStyle = '#fff9df'; ctx.lineWidth = Math.max(.7,z*.8);
        ctx.beginPath(); ctx.ellipse(p.x + ((seed%3)-1)*7*z, p.y + ((seed%2)?2:-2)*z, 5*z, 1.5*z, -.18, .1, Math.PI*.9); ctx.stroke();
        ctx.restore();
      }
    }

    // Winding island footpaths connect the garden, open café, lagoon and fishing dock.
    // Layered strokes create a softly raised packed-earth road with stone edging.
    const drawIslandPath=(tiles,width=18)=>{
      const pts=tiles.map(([i,j])=>Farm.toScreen(iso(i,j).x,iso(i,j).y));
      const trace=()=>{ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let n=1;n<pts.length-1;n++){const mx=(pts[n].x+pts[n+1].x)/2,my=(pts[n].y+pts[n+1].y)/2;ctx.quadraticCurveTo(pts[n].x,pts[n].y,mx,my);}ctx.lineTo(pts[pts.length-1].x,pts[pts.length-1].y);};
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';trace();ctx.strokeStyle='rgba(73,54,35,.22)';ctx.lineWidth=(width+7)*z;ctx.stroke();
      trace();ctx.strokeStyle='#b99a68';ctx.lineWidth=(width+2)*z;ctx.stroke();
      trace();ctx.strokeStyle='#e6d2a6';ctx.lineWidth=width*z;ctx.stroke();
      trace();ctx.strokeStyle='rgba(255,246,214,.36)';ctx.lineWidth=2*z;ctx.stroke();
      // Small irregular stepping stones soften the path edges.
      for(let n=1;n<pts.length-1;n++){const p=pts[n];for(let side of [-1,1]){ctx.fillStyle='rgba(116,111,87,.42)';ctx.beginPath();ctx.ellipse(p.x+side*10*z,p.y+((n%2)?5:-5)*z,3.2*z,1.9*z,.2,0,Math.PI*2);ctx.fill();}}
      ctx.restore();
    };
    // Main avenue from the café plaza into the garden, then toward the lagoon.
    drawIslandPath([[5,4],[6,5],[7,6],[8,7],[9,8],[10,9],[12,10],[14,12],[16,15]],22);
    // A garden-side lane links the crop district to the animal and orchard areas.
    drawIslandPath([[9,8],[7,9],[5,11],[3,13],[3,15],[4,18]],16);
    // A coastal lane leads to the fishing dock and beach activity area.
    drawIslandPath([[10,9],[12,11],[13,13],[12,15],[10,17],[7,18],[4,18],[1,18]],16);
    // A short eastern boardwalk spur reaches the reversed-L fishing pier.
    drawIslandPath([[10,9],[12,8],[14,7],[16,6],[18,4]],16);

    // Timber fence around the rectangular crop district, matching the clear
    // farm-zone boundaries in the reference screenshots.
    {
      const corners=[[4.5,7.5],[10.5,7.5],[10.5,17.5],[4.5,17.5]].map(([i,j])=>Farm.toScreen(iso(i,j).x,iso(i,j).y));
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      ctx.strokeStyle='rgba(58,39,25,.22)';ctx.lineWidth=5*z;ctx.beginPath();corners.forEach((p,n)=>n?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();
      ctx.strokeStyle='#875a35';ctx.lineWidth=2.7*z;ctx.beginPath();corners.forEach((p,n)=>n?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();
      for(let side=0;side<4;side++){
        const a=corners[side],b=corners[(side+1)%4],len=Math.hypot(b.x-a.x,b.y-a.y),count=Math.max(2,Math.round(len/(34*z)));
        for(let n=0;n<=count;n++){const u=n/count,x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u;
          ctx.strokeStyle='#68452e';ctx.lineWidth=3.8*z;ctx.beginPath();ctx.moveTo(x,y-7*z);ctx.lineTo(x,y+4*z);ctx.stroke();
          ctx.fillStyle='#c18a53';ctx.beginPath();ctx.ellipse(x,y-7*z,2.4*z,1.5*z,0,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.restore();
    }

    // plots (flat soil)
    plotTiles.forEach((base, idx) => { const [i,j]=plotTile(idx);
      if (!insideIsland(i,j,s.level)) return;
      const plot = s.plots[idx];
      const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
      if (!plot.owned) { ctx.fillStyle = '#4f8f35'; diamond(ctx, p.x, p.y, hw * 0.9, hh * 0.9); ctx.fill(); return; }
      ctx.fillStyle = '#65401f'; diamond(ctx, p.x, p.y + 3 * z, hw * 0.9, hh * 0.9); ctx.fill();
      ctx.fillStyle = plot.crop ? '#8b5a2b' : '#a87543'; diamond(ctx, p.x, p.y, hw * 0.86, hh * 0.86); ctx.fill();
      ctx.strokeStyle = 'rgba(245,205,143,.48)'; ctx.lineWidth = Math.max(1,z); for(let r=-1;r<=1;r++){ctx.beginPath();ctx.moveTo(p.x-hw*.48,p.y+r*hh*.22);ctx.lineTo(p.x+hw*.48,p.y+r*hh*.22);ctx.stroke();}
      // Tiny compost flecks and raised damp edges make each bed feel hand-worked.
      ctx.fillStyle='rgba(54,32,17,.24)';
      for(let fleck=0;fleck<5;fleck++){const fx=p.x+Math.sin(idx*8.1+fleck*4.7)*hw*.48,fy=p.y+Math.cos(idx*3.7+fleck*2.9)*hh*.32;ctx.beginPath();ctx.ellipse(fx,fy,1.2*z,.7*z,.2,0,Math.PI*2);ctx.fill();}
      ctx.strokeStyle='rgba(244,210,155,.42)';ctx.lineWidth=Math.max(.8,z);
      ctx.beginPath();ctx.moveTo(p.x-hw*.74,p.y+hh*.08);ctx.quadraticCurveTo(p.x,p.y+hh*.72,p.x+hw*.74,p.y+hh*.08);ctx.stroke();

      ctx.strokeStyle = 'rgba(60,30,10,.35)'; ctx.lineWidth = Math.max(1, z * 1.5);
      for (let f = -2; f <= 2; f++) { const o = f * 0.17; ctx.beginPath(); ctx.moveTo(p.x - hw * 0.43 + o * hw, p.y - hh * 0.43 - o * hh); ctx.lineTo(p.x + hw * 0.43 + o * hw, p.y + hh * 0.43 - o * hh); ctx.stroke(); }
    });

    // lush tropical island details: beach foam, flowering groundcover and winding sand paths
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (kind[i][j] === 'water' || !insideIsland(i,j,G.state.level)) continue;
      const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
      const seed = (i * 17 + j * 31) % 11;
      if (kind[i][j] === 'sand') {
        ctx.save(); ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#fff7d6';
        for (let q = 0; q < 3; q++) {
          const ox = (q - 1) * 9 * z, oy = ((seed + q) % 3 - 1) * 3 * z;
          ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, 2.2 * z, 1.2 * z, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        if (seed < 2) { G.drawEmoji(ctx, seed ? '🐚' : '🪸', p.x + (seed ? 8 : -8) * z, p.y - 3 * z, 13 * z, { alpha: 0.72 }); }
        if(seed===3||seed===7){
          ctx.save();ctx.fillStyle='rgba(95,77,54,.18)';ctx.beginPath();ctx.ellipse(p.x+4*z,p.y+3*z,5*z,2.2*z,-.2,0,Math.PI*2);ctx.fill();
          ctx.fillStyle=seed===3?'#a9a18a':'#d4c4a1';ctx.beginPath();ctx.ellipse(p.x+3*z,p.y,4*z,2.1*z,-.25,0,Math.PI*2);ctx.fill();ctx.restore();
        }
      } else if (!occ[key(i,j)] && seed < (G.lowPower ? 2 : 3)) {
        const sway = Math.sin(t * 1.7 + i + j) * 1.2 * z;
        ctx.save(); ctx.globalAlpha = 0.85;
        ctx.fillStyle = seed === 0 ? '#f9a8d4' : seed === 1 ? '#fef08a' : '#c4b5fd';
        for (let q = 0; q < 3; q++) {
          ctx.beginPath(); ctx.arc(p.x + (q - 1) * 4 * z + sway, p.y - (4 + (q % 2) * 3) * z, 2.1 * z, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(p.x + sway, p.y - 5 * z, 1.5 * z, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // Organic understory: layered shrubs, fern fans, wildflowers and weathered stones.
    for(let i=1;i<N-1;i++) for(let j=1;j<N-1;j++){
      if(kind[i][j]==='water'||kind[i][j]==='sand'||!insideIsland(i,j,G.state.level)||occ[key(i,j)]||nearStructure(i,j)) continue;
      const seed=(i*37+j*19)%23;
      if (G.lowPower && seed % 2) continue;
      if(seed===2||seed===9||seed===16){
        const p=Farm.toScreen(iso(i+.28,j+.34).x,iso(i+.28,j+.34).y), sway=Math.sin(t*1.35+i*.7+j)*1.3*z;
        ctx.save();
        const shrubShadow=ctx.createRadialGradient(p.x,p.y+3*z,1,p.x,p.y+3*z,17*z);
        shrubShadow.addColorStop(0,'rgba(24,52,28,.28)');shrubShadow.addColorStop(1,'rgba(24,52,28,0)');
        ctx.fillStyle=shrubShadow;ctx.beginPath();ctx.ellipse(p.x,p.y+3*z,18*z,8*z,0,0,Math.PI*2);ctx.fill();
        const leafColours=['#244f32','#2f6b3c','#397d43','#4b914b','#639f55'];
        const leafSpecs=[[-8,0,9,5],[-2,-6,10,5.8],[7,-1,9,5],[-4,5,8,4.6],[5,-8,7,4.2],[11,4,6,3.8]];
        leafSpecs.forEach(([dx,dy,rx,ry],leafIndex)=>{
          const lx=p.x+dx*z+sway*(.65+leafIndex*.08),ly=p.y+dy*z;
          const leafGrad=ctx.createLinearGradient(lx-rx*z,ly-ry*z,lx+rx*z,ly+ry*z);
          leafGrad.addColorStop(0,leafColours[(leafIndex+2)%leafColours.length]);
          leafGrad.addColorStop(.55,leafColours[(leafIndex+3)%leafColours.length]);
          leafGrad.addColorStop(1,leafColours[leafIndex%leafColours.length]);
          ctx.fillStyle=leafGrad;ctx.beginPath();ctx.moveTo(lx-rx*z,ly+ry*.2*z);
          ctx.quadraticCurveTo(lx-rx*.62*z,ly-ry*1.35*z,lx+rx*.18*z,ly-ry*z);
          ctx.quadraticCurveTo(lx+rx*1.2*z,ly-ry*.38*z,lx+rx*z,ly+ry*.38*z);
          ctx.quadraticCurveTo(lx+rx*.12*z,ly+ry*1.12*z,lx-rx*z,ly+ry*.2*z);
          ctx.closePath();ctx.fill();
          ctx.strokeStyle='rgba(193,224,150,.22)';ctx.lineWidth=.65*z;
          ctx.beginPath();ctx.moveTo(lx-rx*.55*z,ly+ry*.2*z);ctx.quadraticCurveTo(lx,ly-ry*.25*z,lx+rx*.72*z,ly+ry*.28*z);ctx.stroke();
        });
        if(seed===9){for(let q=0;q<3;q++){const fx=p.x+(q-1)*5*z+sway,fy=p.y-9*z-(q%2)*2*z;ctx.fillStyle=['#f9a8d4','#ffdf79','#c4b5fd'][q];for(let pet=0;pet<5;pet++){const a=pet*Math.PI*2/5;ctx.beginPath();ctx.arc(fx+Math.cos(a)*2.3*z,fy+Math.sin(a)*2.3*z,1.8*z,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#f6bd38';ctx.beginPath();ctx.arc(fx,fy,1.5*z,0,Math.PI*2);ctx.fill();}}
        if(seed===16){ctx.strokeStyle='#75ad57';ctx.lineWidth=1.8*z;for(let q=-1;q<=1;q++){ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(p.x+q*10*z,p.y-10*z,p.x+q*8*z+sway,p.y-18*z);ctx.stroke();}}
        ctx.restore();
      }else if(seed===5||seed===20){const p=Farm.toScreen(iso(i+.4,j+.4).x,iso(i+.4,j+.4).y);ctx.save();ctx.fillStyle='rgba(38,55,43,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+2*z,7*z,3*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=seed===5?'#a9a99b':'#c1b8a3';ctx.beginPath();ctx.ellipse(p.x,p.y,5.5*z,3.2*z,-.18,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.38)';ctx.beginPath();ctx.ellipse(p.x-1.4*z,p.y-1*z,2*z,.8*z,-.2,0,Math.PI*2);ctx.fill();ctx.restore();}
    }
    // tiny shore crabs scuttle between shells on the currently unlocked beach.
    const activeBeachTiles = beachTiles.filter(([i,j]) => insideIsland(i,j,G.state.level));
    for (let c = 0; c < Math.min(G.lowPower ? 2 : 3, activeBeachTiles.length); c++) {
      const [ci, cj] = activeBeachTiles[(c * 3 + 1) % activeBeachTiles.length];
      const p = Farm.toScreen(iso(ci + 0.18, cj + 0.18).x, iso(ci + 0.18, cj + 0.18).y);
      const cx = p.x + Math.sin(t * 0.9 + c * 2) * 4 * z;
      const cy = p.y - 3 * z + Math.cos(t * 1.2 + c) * 1.5 * z;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z);
      ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let side of [-1, 1]) {
        for (let q = 0; q < 2; q++) {
          ctx.beginPath(); ctx.moveTo(side * 5, q * 3); ctx.lineTo(side * (10 + q * 2), q * 4 - 3); ctx.stroke();
        }
      }
      ctx.fillStyle = '#ef6548'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-2.5, -4, 1.5, 0, 7); ctx.arc(2.5, -4, 1.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(-2.5, -4, .7, 0, 7); ctx.arc(2.5, -4, .7, 0, 7); ctx.fill();
      ctx.restore();
    }

    // Tiny butterflies flutter over the island garden, with drifting sparkle motes.
    ctx.save();
    for(let b=0;b<(G.lowPower?3:6);b++){
      const bx=((t*(13+b*2.4)+b*137)%(w+60))-30;
      const by=h*(.28+(b%3)*.13)+Math.sin(t*1.8+b*2.1)*18;
      const flap=Math.sin(t*15+b)*4, hue=['#fb7185','#facc15','#a78bfa','#67e8f9','#f9a8d4','#fdba74'][b];
      ctx.save();ctx.translate(bx,by);ctx.fillStyle=hue;ctx.globalAlpha=.82;
      ctx.beginPath();ctx.ellipse(-3-flap*.35,0,4,2.5,-.5,0,Math.PI*2);ctx.ellipse(3+flap*.35,0,4,2.5,.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#6b4936';ctx.fillRect(-.7,-2,1.4,4);ctx.restore();
    }
    for(let q=0;q<10;q++){
      const sx=(q*113+t*(5+q%3)*2)%(w+10),sy=h*(.22+(q%4)*.15)+Math.sin(t*1.6+q)*12;
      ctx.globalAlpha=.28+.35*(.5+.5*Math.sin(t*4+q));ctx.fillStyle='#fff7bd';
      ctx.beginPath();ctx.arc(sx,sy,1.4+(q%2),0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    // End the coastline mask after terrain and ground details. Trees and other
    // tall objects must render beyond the beach edge instead of being sliced by it.
    ctx.restore();

    // A soft moving shoreline glimmer follows the island edge without covering its trees.
    // Broken whitewater and shallow turquoise wash make the beach meet the sea organically.
    ctx.save();
    const shoreCount = G.lowPower ? 20 : 36;
    for(let q=0;q<shoreCount;q++){
      const a=(q/shoreCount)*Math.PI*2+t*.012;
      const wobble=1+Math.sin(a*3+.4)*.035+Math.sin(a*5+1.2)*.018+Math.cos(a*7)*.012;
      const rx=coastRx*wobble,ry=coastRy*wobble;
      const px=coast.x+Math.cos(a)*rx,py=coast.y+Math.sin(a)*ry;
      const pulse=.12+.2*(.5+.5*Math.sin(t*1.8+q*1.7));
      ctx.globalAlpha=pulse;ctx.strokeStyle=q%3===0?'rgba(255,255,255,.9)':'rgba(179,244,239,.8)';
      ctx.lineWidth=(q%4===0?3.2:1.5)*z;
      ctx.beginPath();ctx.ellipse(px,py,(3+q%5)*z,(1+q%2)*z,a,0,Math.PI*1.25);ctx.stroke();
    }
    ctx.restore();

    // collect drawables
    const items = [];
    plotTiles.forEach((base,idx)=>{const [i,j]=plotTile(idx);items.push({d:i+j,f:()=>drawPlot(ctx,idx,i,j,z,t,now)});});
    D.producers.forEach(p=>{const tile=producerTile(p),def={...p,tile};items.push({d:tile[0]+tile[1]+.1,f:()=>drawProducer(ctx,def,z,t,now)});});
    buildings.forEach(b=>{const [i,j]=buildingTile(b),placed={...b,i,j};items.push({d:i+j+.1,f:()=>drawBuilding(ctx,placed,z,t)});});
    palms.forEach((pl,idx)=>{const [i,j]=palmTile(pl,idx);if(insideIsland(i,j,s.level))items.push({d:i+j+.2,f:()=>{const p=Farm.toScreen(iso(i,j).x,iso(i,j).y);ctx.save();ctx.fillStyle='rgba(30,55,25,.18)';ctx.beginPath();ctx.ellipse(p.x,p.y+3*z,17*z*pl.s,6*z*pl.s,0,0,Math.PI*2);ctx.fill();ctx.restore();G.drawPalm(ctx,p.x,p.y,.43*z*pl.s,t,pl.lean);}});});
    if (G.Garden) G.state.islandDecorations.forEach((item, idx) => items.push({ d:item.i+item.j+0.25, f:()=>G.Garden.drawItem(ctx,item,idx,z,t) }));
    const depthOf = (o) => o.y / (TH / 2) + SHIFT * 2; // preserve depth sorting after island expansion
    walkers.forEach((v) => items.push({ d: depthOf(v) + 0.3, f: () => drawWalker(ctx, v, z, t) }));
    items.push({ d: depthOf(avatar) + 0.3, f: () => {
      const p = Farm.toScreen(avatar.x, avatar.y);
      G.drawPerson(ctx, p.x, p.y, 0.52 * z, G.playerLook({ walk: avatar.walk, look: avatar.look, facing: avatar.facing || 'front', t, seed: 4.2 }));
      if (avatar.walk > 0) {
        ctx.save(); ctx.globalAlpha = .2; ctx.fillStyle = '#fff1cf';
        const puff = (t * 20) % 16;
        ctx.beginPath(); ctx.ellipse(p.x - 5 * z - puff * .25, p.y - 2 * z, (3 + puff * .1) * z, 1.5 * z, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } });
    items.sort((a, b) => a.d - b.d).forEach((it) => it.f());

    // Keep coconut clusters readable even when a nearby villager or building
    // overlaps the palm's upper canopy during isometric depth sorting.
    palms.forEach((pl,idx) => {
      const [pi,pj]=palmTile(pl,idx);if (!insideIsland(pi,pj,s.level)) return;
      const base = Farm.toScreen(iso(pi,pj).x, iso(pi,pj).y);
      const scale = 0.43 * z * pl.s;
      const sway = Math.sin(t * 1.25 + base.x * 0.02) * 5;
      const cx = base.x + (pl.lean * 150 + sway) * scale;
      const cy = base.y - 160 * scale;
      ctx.save();
      ctx.lineWidth = Math.max(1, 1.4 * scale);
      ctx.strokeStyle = '#553015';
      ctx.fillStyle = '#9a602c';
      [[-6, 8], [7, 10], [1, 20]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(cx + dx * scale, cy + dy * scale, Math.max(3.8 * z * pl.s, 3), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c58a4b';
        ctx.beginPath();
        ctx.arc(cx + (dx - 1.5) * scale, cy + (dy - 1.8) * scale, Math.max(1.2 * z * pl.s, 1), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9a602c';
      });
      ctx.restore();
    });

    if (G.Garden) G.Garden.drawOverlay(ctx,z);

    // All vessels stay in the ocean background layer. Never draw a boat
    // over the island foreground: this keeps it offshore at every zoom level.
    // speech bubbles
    Farm.bubbles.forEach((b) => {
      const p = Farm.toScreen(b.who.x, b.who.y);
      label(ctx, b.text, p.x, p.y - 52 * z, Math.max(z, 0.9), 'rgba(255,255,255,.95)');
      ctx.save(); ctx.font = `700 ${G.clamp(12 * Math.max(z, 0.9), 9, 16)}px system-ui`; ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.text, p.x, p.y - 51 * z); ctx.restore();
    });

    // Soft tropical atmosphere: slow drifting pollen, sun motes and a gentle
    // canopy vignette add depth without obscuring crops, villagers or touch targets.
    ctx.save();
    for(let mote=0;mote<(G.lowPower?9:24);mote++){
      const mx=(mote*173+t*(2.2+(mote%5)*.65))%(w+24)-12;
      const my=h*(.16+(mote%9)*.083)+Math.sin(t*.48+mote*1.9)*13;
      const pulse=.13+.2*(.5+.5*Math.sin(t*1.4+mote*2.2));
      ctx.globalAlpha=pulse;ctx.fillStyle=mote%4===0?'#fff2bd':'#e6f7b8';
      ctx.beginPath();ctx.ellipse(mx,my,mote%3===0?2.1:1.2,mote%3===0?1.1:.8,Math.sin(t+mote)*.5,0,Math.PI*2);ctx.fill();
    }
    // A few tiny wind-borne leaf flecks drift across the scene at different depths.
    for(let leaf=0;leaf<(G.lowPower?3:7);leaf++){
      const lx=((leaf*211+t*(5+leaf*.7))%(w+36))-18;
      const ly=h*(.25+(leaf%5)*.12)+Math.sin(t*.72+leaf*2.1)*18;
      ctx.save();ctx.translate(lx,ly);ctx.rotate(Math.sin(t*1.1+leaf)*.8);
      ctx.globalAlpha=.16+.08*Math.sin(t+leaf);
      ctx.fillStyle=leaf%2?'#8abf63':'#c4d98a';
      ctx.beginPath();ctx.moveTo(-4,0);ctx.quadraticCurveTo(-1,-4,5,-1);ctx.quadraticCurveTo(2,4,-4,0);ctx.fill();
      ctx.strokeStyle='rgba(43,91,48,.45)';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(4,-1);ctx.stroke();
      ctx.restore();
    }
    const warm=ctx.createLinearGradient(0,0,0,h);
    warm.addColorStop(0,'rgba(255,236,174,.055)');warm.addColorStop(.48,'rgba(255,255,255,0)');warm.addColorStop(1,'rgba(8,42,38,.13)');
    ctx.globalAlpha=1;ctx.fillStyle=warm;ctx.fillRect(0,0,w,h);
    const vignette=ctx.createRadialGradient(w*.5,h*.46,Math.min(w,h)*.28,w*.5,h*.46,Math.max(w,h)*.78);
    vignette.addColorStop(0,'rgba(4,28,32,0)');vignette.addColorStop(1,'rgba(4,28,32,.2)');
    ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
    ctx.restore();

    // tutorial finger
    if (G.statVal('harvest') === 0 && s.level === 1) {
      const target = s.plots.findIndex((pl) => pl.owned && (!pl.crop || now >= pl.t));
      if (target >= 0) {
        const [i, j] = plotTile(target); const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
        G.drawEmoji(ctx, '👇', p.x, p.y - 40 * z - Math.abs(Math.sin(t * 4)) * 14, 34);
      }
    }
  };

  function drawPlot(ctx, idx, i, j, z, t, now) {
    const plot = G.state.plots[idx];
    const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
    if (!insideIsland(i,j,G.state.level)) return;
    if (!plot.owned) {
      const expansionNeeded = idx < 20 ? 0 : Math.floor((idx - 20) / 10) + 1;
      const expansionLocked = idx >= 20 && G.state.islandExpansions < expansionNeeded;
      G.drawEmoji(ctx, idx >= 50 ? (expansionLocked ? '🏝️' : '🌿') : idx >= 40 ? (expansionLocked ? '🌴' : '🌿') : idx >= 20 ? (expansionLocked ? '🌱' : '🌿') : ((i * 3 + j) % 3 ? '🌿' : '🌳'), p.x, p.y - 10 * z, 28 * z);
      const next = G.state.plots.filter((x) => x.owned).length;
      if (idx === next) label(ctx, expansionLocked ? '🔒 New Land' : `🪓 ${D.plotCost(next)}`, p.x, p.y - 30 * z, z);
      return;
    }
    // Individually framed raised beds in the illustrated isometric garden style.
    ctx.save();
    if (gardenBedArt.complete && gardenBedArt.naturalWidth) {
      ctx.drawImage(gardenBedArt, p.x - 25 * z, p.y - 14 * z, 50 * z, 28 * z);
    } else {
      const bedW = 22 * z, bedH = 11 * z;
      ctx.fillStyle = 'rgba(48,35,20,.20)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 5 * z, bedW * 1.12, bedH * 1.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = plot.crop ? '#795238' : '#a9784d';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - bedH); ctx.lineTo(p.x + bedW, p.y); ctx.lineTo(p.x, p.y + bedH); ctx.lineTo(p.x - bedW, p.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = plot.crop ? 'rgba(230,190,133,.8)' : 'rgba(255,231,177,.95)';
      ctx.lineWidth = Math.max(1, 1.5 * z); ctx.stroke();
      ctx.strokeStyle = 'rgba(104,66,37,.38)'; ctx.lineWidth = Math.max(.7, z);
      for (let furrow = -1; furrow <= 1; furrow++) { ctx.beginPath(); ctx.moveTo(p.x - 11 * z, p.y + furrow * 3 * z); ctx.quadraticCurveTo(p.x, p.y + (furrow * 3 - 2) * z, p.x + 11 * z, p.y + furrow * 3 * z); ctx.stroke(); }
    }
    // A narrow warm rim-light and tiny corner pegs lift each bed from the grass.
    ctx.save();
    ctx.strokeStyle='rgba(255,225,176,.58)';ctx.lineWidth=Math.max(.7,.9*z);
    ctx.beginPath();ctx.moveTo(p.x-22*z,p.y-5*z);ctx.lineTo(p.x,p.y-16*z);ctx.lineTo(p.x+22*z,p.y-5*z);ctx.stroke();
    ctx.fillStyle='rgba(72,45,27,.5)';
    for(const peg of [[-20,-5],[0,-15],[20,-5]]){ctx.beginPath();ctx.arc(p.x+peg[0]*z,p.y+peg[1]*z,1.15*z,0,Math.PI*2);ctx.fill();}
    ctx.restore();
    ctx.restore();
    if (!plot.crop) {
      // A small, high-contrast plus marker identifies a vacant bed without
      // filling the farm with large text labels.
      const bx = p.x + 14 * z, by = p.y - 10 * z, r = Math.max(5, 6 * z);
      ctx.save(); ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = '#9a642e';
      ctx.lineWidth = Math.max(1, z); ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#397b4b'; ctx.lineWidth = Math.max(1.5, 2 * z); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx - r * .48, by); ctx.lineTo(bx + r * .48, by);
      ctx.moveTo(bx, by - r * .48); ctx.lineTo(bx, by + r * .48); ctx.stroke(); ctx.restore();
      return;
    }
    const c = D.crop(plot.crop);
    const total = c.time * 1000, left = plot.t - now;
    const prog = G.clamp(1 - left / total, 0, 1);
    if (left <= 0) {
      const bob = Math.sin(t * 4 + idx) * 2 * z;
      [[-12, -2], [10, -4], [0, 6]].forEach(([dx, dy]) => G.drawEmoji(ctx, c.icon, p.x + dx * z, p.y + dy * z - 8 * z + bob, 22 * z));
      if (Math.sin(t * 3 + idx * 2) > 0.7) G.drawEmoji(ctx, '✨', p.x + 14 * z, p.y - 22 * z, 14 * z);
    } else {
      const size = 0.35 + prog * 0.65;
      const palettes = {
        wheat: ['#789c3e','#b4a94f'], carrot: ['#4f963f','#7cbf50'], tomato: ['#287d3c','#63a94d'],
        potato: ['#4c873b','#8dbb58'], coconut: ['#287849','#63a56a'], corn: ['#4b8b36','#a4bd4d'],
        strawberry: ['#2e8747','#68b85a'], cacao: ['#276b43','#5d9b55'], pumpkin: ['#4b8d3b','#91b84b'],
        pineapple: ['#387b37','#a5b94c'], grapes: ['#367c43','#76a94d'], banana: ['#397b3d','#8dbb4d'],
        papaya: ['#267a3d','#75b84c'], dragonfruit: ['#317d45','#82b957'], lime: ['#347f3e','#9ac65a'],
        passionfruit: ['#347b43','#8ebc5b'], watermelon: ['#2f8747','#6bb65b'], taro: ['#3d8247','#8a9e6d'], vanilla: ['#34774a','#82b65b']
      };
      const palette = palettes[plot.crop] || ['#2f8d45','#75b957'];
      [[-12,-2],[10,-4],[0,6],[-2,-8]].forEach(([dx,dy],k)=>{
        const x=p.x+dx*z,y=p.y+dy*z,sway=Math.sin(t*2+k+idx)*1.5*z;
        const leafScale=size*(k===3?.78:1);
        ctx.fillStyle=palette[k%2];
        ctx.beginPath();ctx.ellipse(x-3*z*leafScale+sway,y-6*z*leafScale,3.2*z*leafScale,7.5*z*leafScale,-.5,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='rgba(222,247,183,.22)';
        ctx.beginPath();ctx.ellipse(x-4.1*z*leafScale+sway,y-8*z*leafScale,1.05*z*leafScale,3.5*z*leafScale,-.5,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.ellipse(x+3*z*leafScale+sway,y-6*z*leafScale,3.2*z*leafScale,7.5*z*leafScale,.5,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(223,247,190,.35)';ctx.lineWidth=Math.max(.65,z*.65);
        ctx.beginPath();ctx.moveTo(x+sway,y-1*z*leafScale);ctx.lineTo(x+sway,y-10*z*leafScale);ctx.stroke();
      });
      // A soft damp planting collar grounds each seedling in its bed.
      ctx.fillStyle='rgba(53,36,23,.16)';ctx.beginPath();ctx.ellipse(p.x,p.y+4*z,9*z*size,2.7*z*size,0,0,Math.PI*2);ctx.fill();
      // Distinct leaf silhouettes keep the newest crops from reading as identical sprouts.
      if(plot.crop==='watermelon'){
        ctx.strokeStyle='#4d8b43';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(p.x-15*z,p.y+3*z);ctx.bezierCurveTo(p.x-8*z,p.y-8*z,p.x+8*z,p.y+4*z,p.x+16*z,p.y-8*z);ctx.stroke();
        for(let leaf=0;leaf<4;leaf++){const lx=p.x+(-11+leaf*7)*z,ly=p.y-7*z+Math.sin(t*1.7+leaf)*z;ctx.fillStyle=leaf%2?'#3d9148':'#2e7e43';ctx.beginPath();ctx.ellipse(lx,ly,5*z,3*z,(leaf-1.5)*.32,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(224,248,185,.4)';ctx.lineWidth=.7*z;ctx.beginPath();ctx.moveTo(lx-3*z,ly);ctx.lineTo(lx+3*z,ly);ctx.stroke();}
        if(prog>.7){ctx.fillStyle='#4d9a4b';ctx.beginPath();ctx.ellipse(p.x+7*z,p.y+2*z,5*z,3.5*z,-.25,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b6d878';ctx.lineWidth=.8*z;ctx.beginPath();ctx.moveTo(p.x+4*z,p.y+1*z);ctx.lineTo(p.x+10*z,p.y+3*z);ctx.stroke();}
      }else if(plot.crop==='taro'){
        for(let leaf=0;leaf<3;leaf++){const lx=p.x+(-8+leaf*8)*z,ly=p.y-13*z+Math.sin(t*1.2+leaf)*1.5*z;ctx.fillStyle=['#3f844b','#589a56','#347a47'][leaf];ctx.beginPath();ctx.moveTo(lx,ly+8*z);ctx.quadraticCurveTo(lx-13*z,ly-4*z,lx-2*z,ly-12*z);ctx.quadraticCurveTo(lx+3*z,ly-17*z,lx+8*z,ly-10*z);ctx.quadraticCurveTo(lx+14*z,ly+1*z,lx,ly+8*z);ctx.fill();ctx.strokeStyle='rgba(220,242,185,.45)';ctx.lineWidth=.8*z;ctx.beginPath();ctx.moveTo(lx,ly+7*z);ctx.lineTo(lx+2*z,ly-11*z);ctx.stroke();}
      }else if(plot.crop==='vanilla'){
        const sway=Math.sin(t*1.3+idx)*1.5*z;ctx.strokeStyle='#6a9650';ctx.lineWidth=1.8*z;ctx.beginPath();ctx.moveTo(p.x-5*z,p.y+5*z);ctx.bezierCurveTo(p.x+7*z,p.y-4*z,p.x-8*z,p.y-14*z,p.x+5*z+sway,p.y-22*z);ctx.stroke();
        for(let bloom=0; bloom<3; bloom++){const bx=p.x+(-5+bloom*6)*z+sway,by=p.y+(-9-bloom*5)*z;ctx.fillStyle='#fff3d5';for(let pet=0;pet<5;pet++){const ang=pet*Math.PI*2/5;ctx.beginPath();ctx.ellipse(bx+Math.cos(ang)*2*z,by+Math.sin(ang)*2*z,2*z,1.3*z,ang,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#e6bf62';ctx.beginPath();ctx.arc(bx,by,1*z,0,Math.PI*2);ctx.fill();}
      }
      if(prog>.48 && ['tomato','strawberry','pumpkin','papaya','dragonfruit'].includes(plot.crop)){
        const fruitColor={tomato:'#e75a45',strawberry:'#e94b67',pumpkin:'#e88b35',papaya:'#f5a04a',dragonfruit:'#ed719b'}[plot.crop];
        ctx.fillStyle=fruitColor;ctx.beginPath();ctx.arc(p.x+3*z,p.y-15*z,3.2*z*size,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#4e9a49';ctx.beginPath();ctx.ellipse(p.x+3*z,p.y-19*z,2*z,1*z,-.5,0,Math.PI*2);ctx.fill();
      }
      if (prog > 0.6) G.drawEmoji(ctx, c.icon, p.x, p.y - 10 * z, 12 * z, { alpha: 0.85 });
      G.bar(ctx, p.x, p.y - 26 * z, 34 * z, Math.max(5, 6 * z), prog);
    }
  }

  function drawFruitTree(ctx,p,z,t,alpha=1,fruitReady=false,fruitIcon='🥭'){
    ctx.save();ctx.globalAlpha*=alpha;
    const sway=Math.sin(t*1.05+p.x*.018)*2.8*z;
    // A taller, visibly woody trunk with a forked crown. Keep the trunk readable
    // below the foliage so the mango tree reads as a tree, not a round shrub.
    const trunk=ctx.createLinearGradient(p.x-8*z,p.y,p.x+9*z,p.y);
    trunk.addColorStop(0,'#684027');trunk.addColorStop(.42,'#a87543');trunk.addColorStop(1,'#70452b');
    ctx.fillStyle=trunk;ctx.strokeStyle='#58351f';ctx.lineWidth=1.5*z;
    ctx.beginPath();ctx.moveTo(p.x-7*z,p.y+3*z);ctx.quadraticCurveTo(p.x-3*z,p.y-34*z,p.x-1*z,p.y-76*z);
    ctx.lineTo(p.x+7*z,p.y-76*z);ctx.quadraticCurveTo(p.x+8*z,p.y-33*z,p.x+11*z,p.y+3*z);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#70452b';ctx.lineWidth=4*z;ctx.lineCap='round';
    [[0,-60,-20,-91],[3,-65,19,-94],[1,-76,-5,-106],[4,-72,30,-83]].forEach(([x1,y1,x2,y2])=>{
      ctx.beginPath();ctx.moveTo(p.x+x1*z,p.y+y1*z);ctx.quadraticCurveTo(p.x+(x1+x2)*.52*z+sway*.3,p.y+(y1+y2)*.52*z,p.x+x2*z+sway,p.y+y2*z);ctx.stroke();
    });
    ctx.fillStyle='rgba(29,61,31,.2)';ctx.beginPath();ctx.ellipse(p.x+2*z,p.y-73*z,39*z,12*z,0,0,Math.PI*2);ctx.fill();
    // Uneven overlapping leaf masses, with varied greens and fine leaf-tip detail.
    const crowns=[[-28,-83,18],[-12,-96,22],[12,-101,23],[31,-86,18],[-31,-66,16],[-7,-75,25],[19,-75,23],[38,-67,13],[-4,-117,15],[22,-119,14]];
    crowns.forEach(([dx,dy,r],k)=>{
      const x=p.x+dx*z+sway*(k%2?1:-.55),y=p.y+dy*z+Math.sin(t*1.2+k)*.7*z;
      const g=ctx.createRadialGradient(x-r*.35*z,y-r*.48*z,1,x,y,r*1.35*z);
      g.addColorStop(0,['#8fca68','#76b95b','#69ad53'][k%3]);g.addColorStop(.48,['#347e43','#2e7540','#40894a'][k%3]);g.addColorStop(1,'#194f32');
      ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,r*z,r*.68*z,(k-4)*.055,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(17,69,38,.42)';ctx.lineWidth=1*z;ctx.stroke();
      ctx.strokeStyle='rgba(220,249,177,.3)';ctx.lineWidth=.75*z;
      for(let leaf=0;leaf<4;leaf++){
        const a=leaf*1.57+k*.7,lx=x+Math.cos(a)*r*.46*z,ly=y+Math.sin(a)*r*.32*z;
        ctx.beginPath();ctx.moveTo(lx-3*z,ly+1*z);ctx.quadraticCurveTo(lx,ly-2*z,lx+3*z,ly-1*z);ctx.stroke();
      }
    });
    if(fruitIcon==='🥭'){
      // Hanging mangoes are visible even between harvest cycles, with a gentle sway.
      const mangoes=[[-22,-72],[-5,-91],[17,-76],[29,-61]];
      mangoes.forEach(([dx,dy],k)=>{
        const bob=Math.sin(t*2.1+k*1.8)*1.5*z,x=p.x+dx*z+sway*.6,y=p.y+dy*z+bob;
        if(fruitReady||k===0||k===2){
          ctx.strokeStyle='#526b35';ctx.lineWidth=1*z;ctx.beginPath();ctx.moveTo(x,y-7*z);ctx.lineTo(x+1*z,y-2*z);ctx.stroke();
          const fg=ctx.createLinearGradient(x-4*z,y-5*z,x+5*z,y+7*z);
          fg.addColorStop(0,'#f7d66d');fg.addColorStop(.45,'#ef9d35');fg.addColorStop(1,'#c65b28');
          ctx.fillStyle=fg;ctx.beginPath();ctx.ellipse(x,y+2*z,4.3*z,7*z,-.28,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='rgba(255,239,169,.7)';ctx.beginPath();ctx.ellipse(x-1.6*z,y,1*z,2.8*z,-.3,0,Math.PI*2);ctx.fill();
        }
      });
    }else{
      if(fruitReady) G.drawEmoji(ctx,fruitIcon,p.x+2*z+sway,p.y-75*z,13*z);
      else for(let blossom=0;blossom<4;blossom++){
        const bx=p.x+(-18+blossom*12)*z+sway,by=p.y+(-91+(blossom%2)*12)*z;
        ctx.fillStyle='rgba(255,235,190,.85)';
        for(let pet=0;pet<5;pet++){const a=pet*Math.PI*2/5;ctx.beginPath();ctx.arc(bx+Math.cos(a)*2.2*z,by+Math.sin(a)*2.2*z,1.5*z,0,Math.PI*2);ctx.fill();}
        ctx.fillStyle='#e9b84d';ctx.beginPath();ctx.arc(bx,by,1*z,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.restore();return 112*z;
  }

  function drawHabitat(ctx,p,z,t,alpha=1,kind='mangrove'){
    ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle='rgba(25,48,30,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+10*z,51*z,23*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=kind==='mangrove'?'#477f4d':'#5d9b50';ctx.beginPath();ctx.ellipse(p.x,p.y+3*z,48*z,20*z,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(239,222,173,.8)';ctx.lineWidth=2*z;ctx.beginPath();ctx.ellipse(p.x,p.y+3*z,48*z,20*z,0,0,Math.PI*2);ctx.stroke();
    if(kind==='mangrove'){
      ctx.fillStyle='rgba(17,112,119,.55)';ctx.beginPath();ctx.ellipse(p.x+7*z,p.y+4*z,27*z,10*z,-.08,0,Math.PI*2);ctx.fill();
      for(let tree=0;tree<4;tree++){const tx=p.x+(-27+tree*17)*z,ty=p.y-4*z+Math.sin(tree*2)*2*z,sway=Math.sin(t*1.25+tree)*1.5*z;ctx.strokeStyle='#795438';ctx.lineWidth=3.2*z;ctx.beginPath();ctx.moveTo(tx,ty+8*z);ctx.quadraticCurveTo(tx+sway,ty-15*z,tx+sway*1.4,ty-31*z);ctx.stroke();ctx.lineWidth=1.7*z;for(let root=-1;root<=1;root++){ctx.beginPath();ctx.moveTo(tx,ty+7*z);ctx.quadraticCurveTo(tx+root*5*z,ty+4*z,tx+root*8*z,ty+13*z);ctx.stroke();}for(let leaf=0;leaf<6;leaf++){const ang=leaf*Math.PI/3;ctx.fillStyle=['#246b43','#31834c','#4b9c56'][leaf%3];ctx.beginPath();ctx.ellipse(tx+sway+Math.cos(ang)*8*z,ty-30*z+Math.sin(ang)*5*z,7*z,3.5*z,ang*.35,0,Math.PI*2);ctx.fill();}}
      for(let crab=0;crab<2;crab++){const cx=p.x+(-18+crab*34)*z+Math.sin(t*2+crab)*2*z,cy=p.y+9*z;ctx.fillStyle='#df7754';ctx.beginPath();ctx.ellipse(cx,cy,4*z,2.6*z,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#8f4938';ctx.lineWidth=1*z;for(let side of [-1,1])for(let leg=0;leg<2;leg++){ctx.beginPath();ctx.moveTo(cx+side*2*z,cy);ctx.lineTo(cx+side*(5+leg*2)*z,cy+(-1+leg*2)*2*z);ctx.stroke();}}
      for(let ripple=0;ripple<3;ripple++){ctx.strokeStyle='rgba(220,251,239,.45)';ctx.lineWidth=1*z;ctx.beginPath();ctx.ellipse(p.x+Math.sin(t*.8+ripple)*13*z,p.y+5*z+ripple*2*z,8*z+ripple*3*z,2*z,0,0,Math.PI*2);ctx.stroke();}
    }else{
      ctx.strokeStyle='#805b39';ctx.lineWidth=3*z;ctx.beginPath();ctx.moveTo(p.x-34*z,p.y+1*z);ctx.lineTo(p.x-31*z,p.y-28*z);ctx.quadraticCurveTo(p.x,p.y-37*z,p.x+31*z,p.y-28*z);ctx.lineTo(p.x+34*z,p.y+1*z);ctx.stroke();
      for(let bed=0;bed<5;bed++){const bx=p.x+(-28+bed*14)*z,by=p.y+5*z+Math.sin(bed*2)*2*z,sway=Math.sin(t*1.4+bed)*1.2*z;ctx.strokeStyle='#477b43';ctx.lineWidth=1.6*z;ctx.beginPath();ctx.moveTo(bx,by);ctx.quadraticCurveTo(bx+sway,by-12*z,bx+sway,by-20*z);ctx.stroke();for(let bloom=0;bloom<5;bloom++){const ang=bloom*Math.PI*2/5;ctx.fillStyle=bloom%2?'#fff0f4':'#f2a9c7';ctx.beginPath();ctx.ellipse(bx+sway+Math.cos(ang)*3*z,by-21*z+Math.sin(ang)*3*z,3.1*z,2*z,ang,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#e8bf62';ctx.beginPath();ctx.arc(bx+sway,by-21*z,1.8*z,0,Math.PI*2);ctx.fill();}
      const bx=p.x+Math.sin(t*1.1)*28*z,by=p.y-18*z+Math.cos(t*1.6)*9*z,flap=Math.sin(t*17)*3*z;ctx.fillStyle='#f4b4d2';ctx.beginPath();ctx.ellipse(bx-3*z-flap,by,4*z,2.5*z,-.45,0,Math.PI*2);ctx.ellipse(bx+3*z+flap,by,4*z,2.5*z,.45,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();return 59*z;
  }

  function drawProducer(ctx, def, z, t, now) {
    const st = G.state.producers[def.id];
    const [i, j] = producerTile(def);
    const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
    const unlocked = G.state.level >= def.level;
    // Keep fishing props attached to the pier itself, never at the grass-side tile anchor.
    const alpha = st.owned ? 1 : unlocked ? 0.58 : 0.34;
    const fruitReady = def.type === 'fruitTree' && st.owned && st.running && now >= st.t;
    const H = def.type === 'fruitTree' ? drawFruitTree(ctx,p,z,t,alpha,fruitReady,D.item(def.product).icon)
      : (def.id === 'coop' || def.id === 'barn') ? drawAnimalPen(ctx, p, z, t, def.id, alpha)
      : def.id === 'hive' ? drawApiary(ctx,p,z,t,alpha)
      : def.id === 'dock' ? drawFishingPier(ctx,p,z,t,alpha)
      : def.type === 'habitat' ? drawHabitat(ctx,p,z,t,alpha,def.id==='mangroveNursery'?'mangrove':'orchid')
      : hut(ctx, p.x, p.y, z, def.wall, def.roof, 1, alpha);
    if (st.owned && def.type === 'fruitTree') {
      // Ripe fruit is shown on the canopy when the harvest timer completes.
    } else if (st.owned && def.type === 'habitat') {
      if(def.id==='mangroveNursery')G.drawEmoji(ctx,'🐚',p.x+24*z,p.y-35*z+Math.sin(t*2)*2*z,13*z);
      else G.drawEmoji(ctx,'🦋',p.x-25*z+Math.sin(t*2.1)*3*z,p.y-42*z+Math.cos(t*2)*3*z,14*z);
    } else if (st.owned && def.id === 'coop') {
      drawChicken(ctx,p.x-24*z,p.y-3*z,1.22*z,t,0);
      drawChicken(ctx,p.x+22*z,p.y+5*z,1.18*z,t,1);
      drawChicken(ctx,p.x+2*z,p.y-15*z,1.12*z,t,2);
    } else if (st.owned && def.id === 'barn') {
      drawCow(ctx,p.x+2*z,p.y-4*z,1.22*z,t);
    }
    const top = p.y - H - 8 * z;
    if (!unlocked) return label(ctx, `🔒 Lv ${def.level}`, p.x, top, z);
    if (!st.owned) return label(ctx, `🛒 ${def.cost}`, p.x, top, z, 'rgba(22,101,52,.85)');
    if (!st.running) {
      const feed = Object.keys(def.feed);
      const txt = feed.length ? `Feed ${feed.map((k) => def.feed[k] + D.item(k).icon).join('')}` : `▶ Start`;
      return label(ctx, txt, p.x, top + Math.sin(t * 3) * 2 * z, z, 'rgba(234,88,12,.9)');
    }
    const left = st.t - now;
    if (left <= 0) {
      G.drawEmoji(ctx, D.item(def.product).icon, p.x, top - 4 * z + Math.sin(t * 5) * 4 * z, 26 * z);
    } else {
      G.bar(ctx, p.x, top + 6 * z, 40 * z, Math.max(5, 6 * z), 1 - left / (def.time * 1000), '#facc15');
    }
  }

  function drawBuilding(ctx, b, z, t) {
    const [bi,bj]=buildingTile(b);const p = Farm.toScreen(iso(bi, bj).x, iso(bi, bj).y);
    const s = G.state;

    if (b.id === 'cafe') {
      const built = s.cafe.built, unlocked = s.level >= D.areas.cafe.level;
      const beachAnchor = Farm.toScreen(iso(13.5, 16.5).x, iso(13.5, 16.5).y);
      drawBeachFront(ctx,beachAnchor,z,t,built?1:.7);
      const H = drawGardenRestaurant(ctx,p,z,t,built?1:.58);
      G.drawEmoji(ctx,built?'🍹':'🚧',p.x,p.y-H-8*z+(built?Math.sin(t*3)*3*z:0),22*z);
      label(ctx,built?'Garden Resto & Bar':unlocked?'Build Garden Resto':`🔒 Resto Lv ${D.areas.cafe.level}`,p.x,p.y+27*z,z);
    }
    if (b.id === 'aqua') {
      const built = s.aqua.built, unlocked = s.level >= D.areas.aqua.level;
      // A broad natural freshwater lagoon, with a generous irregular shoreline.
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(z,z);
      const pondPath=(scale=1)=>{
        ctx.beginPath();ctx.moveTo(-184*scale,-9*scale);
        ctx.bezierCurveTo(-179*scale,-76*scale,-111*scale,-119*scale,-45*scale,-107*scale);
        ctx.bezierCurveTo(18*scale,-130*scale,107*scale,-99*scale,157*scale,-45*scale);
        ctx.bezierCurveTo(202*scale,3*scale,180*scale,64*scale,121*scale,94*scale);
        ctx.bezierCurveTo(62*scale,127*scale,-31*scale,115*scale,-91*scale,91*scale);
        ctx.bezierCurveTo(-151*scale,67*scale,-202*scale,42*scale,-184*scale,-9*scale);
        ctx.closePath();
      };
      if(built){
        // Soft shadow and continuous grassy bank. No beach sand or narrow outlet.
        ctx.fillStyle='rgba(23,48,28,.25)';
        ctx.beginPath();ctx.ellipse(0,13,222,139,-.06,0,Math.PI*2);ctx.fill();
        const bank=ctx.createLinearGradient(-30,-125,40,135);
        bank.addColorStop(0,'#477b43');bank.addColorStop(.52,'#356e3c');bank.addColorStop(1,'#285d35');
        ctx.fillStyle=bank;pondPath(1.13);ctx.fill();
        const shelf=ctx.createLinearGradient(-90,-105,100,105);
        shelf.addColorStop(0,'#79a95c');shelf.addColorStop(.5,'#5e934c');shelf.addColorStop(1,'#477d43');
        ctx.fillStyle=shelf;pondPath(1.035);ctx.fill();
        // A broad shallow shelf fades naturally into a much larger body of water.
        const shallows=ctx.createLinearGradient(-120,-95,130,105);
        shallows.addColorStop(0,'#a7d8b4');shallows.addColorStop(.28,'#69c2ad');
        shallows.addColorStop(.72,'#328e91');shallows.addColorStop(1,'#155c70');
        ctx.fillStyle=shallows;pondPath(.91);ctx.fill();
        ctx.save();pondPath(.91);ctx.clip();
        const deep=ctx.createRadialGradient(-24,-24,12,0,4,215);
        deep.addColorStop(0,'rgba(14,83,101,.05)');deep.addColorStop(.55,'rgba(7,67,83,.12)');
        deep.addColorStop(1,'rgba(4,42,61,.52)');
        ctx.fillStyle=deep;ctx.fillRect(-220,-145,440,290);
        // Layered caustics and broken reflections suggest depth and moving light.
        for(let q=0;q<11;q++){
          const drift=t*(5.5+(q%4)*1.25)*(q%2?1:-1);
          const x=-142+((q*31+drift+284)%284);
          const y=-65+((q*29)%128)+Math.sin(t*.24+q*1.4)*5;
          const pulse=.55+.45*Math.sin(t*.9+q*1.7);
          ctx.strokeStyle='rgba(218,250,229,'+(.11+.1*pulse)+')';ctx.lineWidth=.9+(q%3)*.35;
          ctx.beginPath();ctx.ellipse(x,y,13+(q%4)*6,1.7+(q%2)*.7,Math.sin(t*.2+q)*.08,0,Math.PI*2);ctx.stroke();
          ctx.beginPath();ctx.moveTo(x-8,y+4);ctx.quadraticCurveTo(x,y+2+Math.sin(t+q)*1.2,x+10,y+4);ctx.stroke();
        }
        // Small ringlets expand and dissolve as the surface moves.
        for(let q=0;q<3;q++){
          const phase=(t*.22+q*.37)%1,rx=3+phase*13,ry=1+phase*3;
          ctx.globalAlpha=(1-phase)*.2;ctx.strokeStyle='#d9f6df';ctx.lineWidth=1;
          ctx.beginPath();ctx.ellipse(-112+q*19+Math.sin(t*.3+q)*3,-5+q*24,rx,ry,-.12,0,Math.PI*2);ctx.stroke();
        }
        ctx.globalAlpha=1;
        G.drawEmoji(ctx,'🐠',-74+Math.sin(t*.22)*38,-18+Math.cos(t*.3)*16,21,{flip:Math.cos(t*.22)>0});
        G.drawEmoji(ctx,'🐟',57-Math.sin(t*.2)*34,28+Math.cos(t*.26)*13,19,{flip:Math.cos(t*.2)<0});
        G.drawEmoji(ctx,'🐟',-4+Math.sin(t*.17)*56,-54+Math.cos(t*.21)*12,15,{flip:Math.cos(t*.17)>0});
        ctx.restore();
        // Stones sit in a few natural clusters, rather than forming a dotted ring.
        [[-167,-18,15],[-151,-34,10],[-128,-76,11],[143,-58,13],[158,-39,9],[174,16,14],[151,41,9],[-107,94,12],[-88,103,8],[56,111,12]].forEach(([x,y,r],i)=>{
          ctx.fillStyle='rgba(22,42,28,.24)';ctx.beginPath();ctx.ellipse(x+2,y+4,r*1.35,r*.72,.16,0,Math.PI*2);ctx.fill();
          ctx.fillStyle=['#788e7e','#91a18d','#687f75'][i%3];
          ctx.beginPath();ctx.ellipse(x,y,r*1.18,r*.72,(i%3)*.17,0,Math.PI*2);ctx.fill();
          ctx.strokeStyle='rgba(235,242,220,.32)';ctx.lineWidth=1.2;
          ctx.beginPath();ctx.arc(x-2,y-2,r*.7,Math.PI*1.05,Math.PI*1.72);ctx.stroke();
        });
        // Reeds and low tropical plants grow in separated shoreline pockets.
        [[-180,17],[-121,-91],[112,-87],[181,-5],[-62,113],[91,103]].forEach(([x,y],i)=>{
          ctx.save();ctx.translate(x,y);
          for(let leaf=0;leaf<4;leaf++){
            const sway=Math.sin(t*.7+i+leaf)*2;
            const dx=(leaf-1.5)*5;
            ctx.strokeStyle=['#376f40','#4c8748','#60964e'][leaf%3];
            ctx.lineWidth=2.8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);
            ctx.quadraticCurveTo(dx+sway,-9,dx*1.8+sway,-22-(leaf%2)*5);ctx.stroke();
          }
          ctx.restore();
        });
        // Layered aquatic garden: clustered lily pads, lotus blooms and submerged
        // grasses create a natural focal point instead of a few isolated circles.
        const pads=[[-92,17,22],[-67,29,16],[-108,38,14],[-42,47,15],[18,66,19],[43,76,14],[78,48,17],[-12,-72,13],[84,-54,15],[-143,12,12],[108,4,13],[7,-35,12]];
        pads.forEach(([x,y,r],i)=>{
          const drift=Math.sin(t*.55+i*1.7)*1.1;
          ctx.fillStyle='rgba(12,55,54,.2)';ctx.beginPath();ctx.ellipse(x+1,y+3+drift,r*1.2,r*.64,-.16,0,Math.PI*2);ctx.fill();
          const leaf=ctx.createLinearGradient(x-r,y-r,x+r,y+r);
          leaf.addColorStop(0,i%3===0?'#8dbb68':'#76ad5e');leaf.addColorStop(.55,'#4d8d4d');leaf.addColorStop(1,'#286b43');
          ctx.fillStyle=leaf;ctx.beginPath();ctx.ellipse(x,y+drift,r,r*.54,-.18+i*.12,.16,Math.PI*2-.16);ctx.lineTo(x,y+drift);ctx.closePath();ctx.fill();
          ctx.strokeStyle='rgba(220,244,190,.56)';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x,y+drift);ctx.lineTo(x+r*.68,y-r*.25+drift);ctx.stroke();
          ctx.strokeStyle='rgba(18,83,55,.28)';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x,y+drift);ctx.lineTo(x-r*.55,y+r*.18+drift);ctx.stroke();
        });
        // Lotus blooms are built from individual petals with warm centres.
        [[-92,17,0],[-43,47,1],[43,76,2],[84,-54,3],[-143,12,4],[108,4,5]].forEach(([x,y,k])=>{
          const sway=Math.sin(t*.8+k)*.8;
          ctx.save();ctx.translate(x,y-2+sway);
          for(let petal=0;petal<9;petal++){const a=petal*Math.PI*2/9;ctx.fillStyle=['#f6c4d4','#f3a9c3','#ffe0d0'][petal%3];ctx.beginPath();ctx.ellipse(Math.cos(a)*7,Math.sin(a)*4.4,6.2,3.8,a,0,Math.PI*2);ctx.fill();}
          ctx.fillStyle='#e8b75c';ctx.beginPath();ctx.arc(0,0,3.2,0,Math.PI*2);ctx.fill();ctx.restore();
        });
        // Submerged ribbon grass and pale stones show through the clear shallows.
        ctx.save();ctx.globalAlpha=.46;
        [[-145,4],[-128,55],[-22,91],[106,66],[126,-24]].forEach(([x,y],i)=>{
          for(let blade=0;blade<5;blade++){const sway=Math.sin(t*.7+i+blade)*2.2;ctx.strokeStyle=blade%2?'#7dbb91':'#a5d1a0';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x+blade*2,y);ctx.quadraticCurveTo(x-5+sway+blade*2,y-8,x-8+sway+blade*2,y-17-(blade%3)*3);ctx.stroke();}
        });
        [[-133,-8,4],[-119,63,5],[-26,88,3],[104,68,4],[130,-30,5]].forEach(([x,y,r],i)=>{ctx.fillStyle=i%2?'rgba(205,220,195,.5)':'rgba(233,221,190,.55)';ctx.beginPath();ctx.ellipse(x,y,r*1.5,r,.2*i,0,Math.PI*2);ctx.fill();});
        ctx.restore();
        // Romantic moonlit cove: flowering banks, paired lanterns and a small
        // timber fishing nook that gives the lagoon its own second fishing spot.
        // Curved timber footbridge across the upper cove, with visible planks,
        // handrails and posts to give the lagoon a strong new focal point.
        ctx.save();ctx.translate(-34,-91);ctx.rotate(-.12);
        ctx.fillStyle='rgba(18,45,40,.28)';ctx.beginPath();ctx.ellipse(0,9,67,13,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#5b3b28';ctx.beginPath();ctx.moveTo(-68,1);ctx.quadraticCurveTo(0,19,68,1);ctx.lineTo(68,12);ctx.quadraticCurveTo(0,30,-68,12);ctx.closePath();ctx.fill();
        ctx.fillStyle='#bd8953';ctx.beginPath();ctx.moveTo(-65,-5);ctx.quadraticCurveTo(0,13,65,-5);ctx.lineTo(65,5);ctx.quadraticCurveTo(0,23,-65,5);ctx.closePath();ctx.fill();
        ctx.strokeStyle='rgba(255,225,184,.62)';ctx.lineWidth=1.3;
        for(let plank=-5;plank<=5;plank++){const x=plank*11;ctx.beginPath();ctx.moveTo(x,-4+Math.abs(plank)*.25);ctx.lineTo(x,9+Math.abs(plank)*.25);ctx.stroke();}
        ctx.strokeStyle='#68472e';ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(-63,-7);ctx.quadraticCurveTo(0,11,63,-7);ctx.moveTo(-63,5);ctx.quadraticCurveTo(0,23,63,5);ctx.stroke();
        for(let post=-3;post<=3;post++){const x=post*18,y=-2+Math.abs(post)*.35;ctx.strokeStyle='#704a2c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y-1);ctx.lineTo(x,y-16);ctx.stroke();ctx.fillStyle='#d7aa72';ctx.beginPath();ctx.arc(x,y-17,2,0,Math.PI*2);ctx.fill();}
        ctx.restore();
        [[-156,-72],[145,-72],[-144,73],[116,91]].forEach(([x,y],i)=>{
          ctx.fillStyle='rgba(28,58,34,.2)';ctx.beginPath();ctx.ellipse(x,y+7,18,6,.1,0,Math.PI*2);ctx.fill();
          for(let n=0;n<4;n++){const a=n*Math.PI/2+i*.3;ctx.fillStyle=['#d98da8','#f0c6a1','#e7a4c2','#f7d58b'][n];ctx.beginPath();ctx.arc(x+Math.cos(a)*6,y+Math.sin(a)*4,3.2,0,Math.PI*2);ctx.fill();}
          ctx.fillStyle='#4b8548';ctx.beginPath();ctx.ellipse(x,y+3,7,4,0,0,Math.PI*2);ctx.fill();
        });
        // Tiny lantern posts cast warm pools over the waterline, with a soft
        // golden reflection that makes the cove feel inviting after sunset.
        [[-172,-55],[164,55],[-130,83]].forEach(([x,y],i)=>{
          const flicker=.94+.06*Math.sin(t*3+i*1.8);
          const glow=ctx.createRadialGradient(x,y-20,1,x,y-20,54);
          glow.addColorStop(0,'rgba(255,211,139,'+(.42*flicker)+')');
          glow.addColorStop(.34,'rgba(255,179,105,'+(.2*flicker)+')');
          glow.addColorStop(1,'rgba(255,164,91,0)');
          ctx.fillStyle=glow;ctx.fillRect(x-40,y-60,80,80);
          ctx.strokeStyle='#68472e';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y+10);ctx.lineTo(x,y-22);ctx.stroke();
          ctx.fillStyle='rgba(255,193,112,.22)';ctx.beginPath();ctx.arc(x,y-25,22,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='#ffe3a1';G.rr(ctx,x-6,y-33,12,16,3);ctx.fill();
          ctx.fillStyle='rgba(255,241,194,.98)';ctx.beginPath();ctx.arc(x,y-25,3,0,Math.PI*2);ctx.fill();
          ctx.globalAlpha=.2*flicker;ctx.strokeStyle='#ffe0a4';ctx.lineWidth=1.4;
          for(let q=0;q<3;q++){ctx.beginPath();ctx.ellipse(x+Math.sin(t*.7+i+q)*2,y+30+q*5,7+q*3,1.4,0,0,Math.PI*2);ctx.stroke();}
          ctx.globalAlpha=1;
        });
        // The lagoon platform sits fully inside the water silhouette. The old
        // eastern placement pushed Mei's bobber beyond the pond and onto grass.
        ctx.fillStyle='rgba(25,39,34,.28)';ctx.fillRect(64,5,78,21);
        ctx.fillStyle='#704a2c';ctx.fillRect(60,-5,82,21);
        ctx.fillStyle='#c18b56';ctx.fillRect(64,-3,74,15);
        ctx.strokeStyle='rgba(255,229,190,.7)';ctx.lineWidth=1.2;
        for(let q=0;q<7;q++){ctx.beginPath();ctx.moveTo(68+q*11,-3);ctx.lineTo(68+q*11,12);ctx.stroke();}
        for(const x of [64,138]){ctx.fillStyle='#51351f';ctx.fillRect(x,-11,4,22);ctx.fillStyle='#ffe2a0';ctx.beginPath();ctx.arc(x+2,-13,2.5,0,Math.PI*2);ctx.fill();}
        ctx.fillStyle='#70472b';ctx.fillRect(119,5,13,3);ctx.fillRect(121,8,2,8);ctx.fillRect(129,8,2,8);
        ctx.fillStyle='#b77b45';ctx.beginPath();ctx.moveTo(68,7);ctx.lineTo(78,7);ctx.lineTo(76,17);ctx.lineTo(70,17);ctx.closePath();ctx.fill();
        const mei=D.villagers.mei;
        G.drawPerson(ctx,101,0,.43,{spriteId:'mei',gender:'female',skin:mei.skin,shirt:mei.shirt,hair:mei.hair,facing:'front',t,seed:5.2,mood:'happy',armR:1.8+Math.sin(t*1.5)*.12});
        const rodX=85,rodY=-40,bobX=153+Math.sin(t*1.3)*3,bobY=26+Math.sin(t*2)*2;
        ctx.strokeStyle='#65452f';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(96,-28);ctx.quadraticCurveTo(89,-44,rodX,rodY);ctx.stroke();
        ctx.strokeStyle='rgba(255,248,220,.9)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(rodX,rodY);ctx.quadraticCurveTo(117,-3,bobX,bobY);ctx.stroke();
        ctx.fillStyle='#f28a9b';ctx.beginPath();ctx.arc(bobX,bobY,3,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(229,255,249,.75)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(bobX,bobY+5,11,2.6,0,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle='rgba(255,220,238,.14)';ctx.beginPath();ctx.ellipse(101,0,47,38,0,0,Math.PI*2);ctx.fill();
      }else{
        ctx.fillStyle='#477b43';pondPath(1.13);ctx.fill();
        G.drawEmoji(ctx,'🚧',0,0,22);
      }
      ctx.restore();
      if(built){const ready=Number(s.lagoonFishingReadyAt)||0;label(ctx,G.now()>=ready?'🎣 Fish Here':'🎣 '+G.fmtTime((ready-G.now())/1000),p.x+145*z,p.y-43*z,z,'rgba(91,48,72,.88)');}
      label(ctx,built?'Fish Pond':'Restore Fish Pond',p.x,p.y+145*z,z);
    }
  }


  function drawBeachFront(ctx,p,z,t,alpha=1){
    ctx.save();ctx.globalAlpha*=alpha;ctx.translate(p.x,p.y);ctx.scale(z,z);
    // An asymmetrical crescent cove sits on the southern shoreline, independent
    // of the café footprint. Layered sand and shallow water replace the stamped oval.
    const path=(off=0)=>{ctx.beginPath();ctx.moveTo(-224,18+off);
      ctx.bezierCurveTo(-186,-17+off,-118,-34+off,-55,-26+off);
      ctx.bezierCurveTo(10,-18+off,74,-2+off,133,18+off);
      ctx.bezierCurveTo(181,36+off,211,64+off,198,91+off);
      ctx.bezierCurveTo(185,119+off,119,132+off,48,120+off);
      ctx.bezierCurveTo(-23,109+off,-98,127+off,-159,105+off);
      ctx.bezierCurveTo(-207,88+off,-246,49+off,-224,18+off);ctx.closePath();};
    ctx.fillStyle='rgba(30,55,37,.2)';path(9);ctx.fill();
    const sand=ctx.createLinearGradient(-80,-24,80,125);
    sand.addColorStop(0,'#e9d39f');sand.addColorStop(.48,'#f3dfb2');sand.addColorStop(1,'#d9bd82');
    ctx.fillStyle=sand;path();ctx.fill();
    ctx.strokeStyle='rgba(151,119,72,.22)';ctx.lineWidth=2.2;path(1);ctx.stroke();
    ctx.fillStyle='rgba(75,190,184,.24)';ctx.beginPath();ctx.moveTo(-221,19);
    ctx.bezierCurveTo(-182,-10,-119,-25,-57,-17);ctx.bezierCurveTo(7,-9,74,7,132,27);
    ctx.bezierCurveTo(174,42,195,66,184,87);ctx.bezierCurveTo(147,69,111,61,64,56);
    ctx.bezierCurveTo(-5,47,-73,61,-132,51);ctx.bezierCurveTo(-178,44,-211,36,-221,19);ctx.fill();
    ctx.strokeStyle='rgba(255,250,224,.78)';ctx.lineWidth=3.1;ctx.beginPath();ctx.moveTo(-218,18);
    ctx.bezierCurveTo(-180,-8,-119,-22,-58,-14);ctx.bezierCurveTo(8,-6,74,10,130,29);
    ctx.bezierCurveTo(169,43,190,66,181,84);ctx.stroke();
    // Broken foam ribbons breathe with the tide instead of forming a perfect ring.
    for(let q=0;q<23;q++){const u=q/22,x=-211+u*390,y=13+Math.sin(u*Math.PI)*55+Math.sin(u*7+t*.55)*2.2,len=7+(q%4)*3;
      ctx.globalAlpha=alpha*(.22+.13*(.5+.5*Math.sin(t*1.7+q)));ctx.strokeStyle=q%3===0?'#fffdf0':'#d9f7ed';ctx.lineWidth=q%4===0?2.2:1.15;
      ctx.beginPath();ctx.moveTo(x-len,y);ctx.quadraticCurveTo(x,y-2.5,x+len,y+1);ctx.stroke();}
    ctx.globalAlpha=alpha;
    // Fine sand grain is sparse and clustered, not a field of identical dots.
    for(let q=0;q<46;q++){const x=-194+((q*67)%365),y=7+((q*29)%103),r=.45+(q%3)*.28;
      ctx.fillStyle=q%4===0?'rgba(255,249,222,.52)':'rgba(132,105,67,.17)';ctx.beginPath();ctx.ellipse(x,y,r*1.8,r,((q%5)-2)*.12,0,Math.PI*2);ctx.fill();}
    // Pebbles and shells collect in little clusters above the wet line.
    [[-177,54],[-168,60],[-160,55],[142,82],[151,87],[160,81],[-73,93],[-65,97]].forEach(([x,y],i)=>{
      ctx.fillStyle=i%2?'#b9aa8b':'#d5c7a5';ctx.beginPath();ctx.ellipse(x,y,3.8+(i%2),2.2,.2*i,0,Math.PI*2);ctx.fill();
      if(i===1||i===5){ctx.strokeStyle='rgba(151,115,76,.65)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,3,Math.PI,Math.PI*2);ctx.stroke();}});
    // Dune vegetation grows along the upper edge in loose groups, leaving open sand.
    for(const [gx,gy,scale] of [[-199,17,.9],[-155,-3,.72],[-105,-17,.82],[93,8,.8],[165,39,.9],[179,75,.72],[-130,105,.68]]){
      ctx.save();ctx.translate(gx,gy);ctx.scale(scale,scale);ctx.fillStyle='rgba(47,83,48,.18)';
      ctx.beginPath();ctx.ellipse(0,4,13,4,0,0,Math.PI*2);ctx.fill();
      for(let blade=0;blade<5;blade++){const sway=Math.sin(t*1.15+gx*.03+blade)*2;ctx.strokeStyle=['#668e50','#789c58','#527e48'][blade%3];ctx.lineWidth=1.7;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo((blade-2)*2,4);ctx.quadraticCurveTo((blade-2)*4,-5,(blade-2)*5+sway,-13-(blade%2)*4);ctx.stroke();}ctx.restore();}
    ctx.strokeStyle='#8a6845';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-116,88);ctx.quadraticCurveTo(-96,76,-78,84);ctx.moveTo(-96,81);ctx.lineTo(-106,70);ctx.stroke();
    G.drawPalm(ctx,-205,57,.34,t,-.2);G.drawPalm(ctx,177,84,.31,t,.16);
    // One modest shaded picnic nook, set well back from the waterline.
    ctx.fillStyle='rgba(42,56,35,.16)';ctx.beginPath();ctx.ellipse(37,87,29,8,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#765033';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(20,82);ctx.lineTo(22,57);ctx.moveTo(54,82);ctx.lineTo(52,57);ctx.stroke();
    ctx.fillStyle='#d8b27b';ctx.beginPath();ctx.moveTo(12,59);ctx.quadraticCurveTo(37,40,62,59);ctx.lineTo(55,63);ctx.quadraticCurveTo(37,49,19,63);ctx.closePath();ctx.fill();
    ctx.fillStyle='#79502f';G.rr(ctx,24,83,27,5,2);ctx.fill();ctx.restore();
  }

  function drawGardenRestaurantFallback(ctx,p,z,t,alpha=1){
    ctx.save();ctx.globalAlpha*=alpha;ctx.translate(p.x,p.y);ctx.scale(1.34,1.28);ctx.translate(-p.x,-p.y);
    // Layered oval garden footprint with a soft shadow and a clean stone border.
    ctx.fillStyle='rgba(24,54,28,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+14*z,82*z,38*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#4f9147';ctx.beginPath();ctx.ellipse(p.x,p.y+5*z,79*z,34*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f6e7bd';ctx.beginPath();ctx.ellipse(p.x,p.y+1*z,70*z,28*z,-.04,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(255,255,230,.8)';ctx.lineWidth=2*z;ctx.beginPath();ctx.ellipse(p.x,p.y+1*z,68*z,26*z,-.04,0,Math.PI*2);ctx.stroke();
    for(let q=0;q<5;q++){const x=p.x-42*z+q*19*z,y=p.y+18*z+Math.sin(q*.8)*2*z;ctx.fillStyle='#d3bd91';ctx.beginPath();ctx.ellipse(x,y,6*z,3*z,-.15,0,Math.PI*2);ctx.fill();}
    // Timber bar counter at the rear, with a pale stone top and serving hatch.
    ctx.fillStyle='#704326';G.rr(ctx,p.x-35*z,p.y-29*z,70*z,22*z,4*z);ctx.fill();
    ctx.fillStyle='#b77b4c';G.rr(ctx,p.x-37*z,p.y-34*z,74*z,8*z,3*z);ctx.fill();
    ctx.fillStyle='#f6e9c9';G.rr(ctx,p.x-34*z,p.y-37*z,68*z,5*z,2*z);ctx.fill();
    for(let q=-2;q<=2;q++){ctx.strokeStyle='rgba(80,44,22,.32)';ctx.lineWidth=.8*z;ctx.beginPath();ctx.moveTo(p.x+q*12*z,p.y-27*z);ctx.lineTo(p.x+q*12*z,p.y-10*z);ctx.stroke();}
    // Open pergola frame, cross beams, hanging vines and warm festoon bulbs.
    ctx.strokeStyle='#68452c';ctx.lineWidth=4*z;ctx.lineCap='round';
    for(const q of [-1,1]){ctx.beginPath();ctx.moveTo(p.x+q*53*z,p.y-7*z);ctx.lineTo(p.x+q*53*z,p.y-61*z);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(p.x-55*z,p.y-61*z);ctx.quadraticCurveTo(p.x,p.y-69*z,p.x+55*z,p.y-61*z);ctx.stroke();
    ctx.strokeStyle='#c99b63';ctx.lineWidth=2*z;
    for(let q=-2;q<=2;q++){ctx.beginPath();ctx.moveTo(p.x+q*22*z,p.y-63*z);ctx.lineTo(p.x+q*18*z,p.y-43*z);ctx.stroke();}
    for(let q=-1;q<=1;q++){const vx=p.x+q*29*z,vy=p.y-58*z+Math.sin(t*1.4+q)*1.5*z;ctx.strokeStyle='#397a43';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(vx,vy);ctx.quadraticCurveTo(vx-5*z,vy+11*z,vx+2*z,vy+17*z);ctx.stroke();for(let n=0;n<3;n++){ctx.fillStyle=n%2?'#65a94f':'#83bd62';ctx.beginPath();ctx.ellipse(vx+(n-1)*4*z,vy+(n+1)*4*z,4*z,2*z,(n-1)*.5,0,Math.PI*2);ctx.fill();}}
    for(let q=-2;q<=2;q++){const lx=p.x+q*22*z,ly=p.y-61*z+Math.sin(t*2.2+q)*2*z;ctx.strokeStyle='#80502d';ctx.lineWidth=1.3*z;ctx.beginPath();ctx.moveTo(lx,ly-4*z);ctx.lineTo(lx,ly+2*z);ctx.stroke();ctx.fillStyle='rgba(255,214,125,.22)';ctx.beginPath();ctx.arc(lx,ly+5*z,8*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffe49a';ctx.beginPath();ctx.arc(lx,ly+5*z,2.2*z,0,Math.PI*2);ctx.fill();}
    // Separate bistro tables with visible legs, chairs, drinks and warm tabletop highlights.
    for(const [dx,dy] of [[-52,7],[-18,18],[18,7],[52,18]]){ctx.fillStyle='rgba(60,40,20,.18)';ctx.beginPath();ctx.ellipse(p.x+dx*z,p.y+dy*z+12*z,17*z,5*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#80502d';ctx.fillRect(p.x+dx*z-2*z,p.y+dy*z-1*z,4*z,14*z);ctx.fillStyle='#6e4025';ctx.beginPath();ctx.ellipse(p.x+dx*z,p.y+dy*z,14*z,7*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d8a66b';ctx.beginPath();ctx.ellipse(p.x+dx*z,p.y+dy*z-2*z,14*z,6*z,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(255,241,204,.7)';ctx.lineWidth=1*z;ctx.stroke();G.drawEmoji(ctx,'🍹',p.x+dx*z,p.y+dy*z-6*z,10*z);for(const side of [-1,1]){const cx=p.x+(dx+side*18)*z,cy=p.y+(dy+10)*z;ctx.fillStyle='#68412b';G.rr(ctx,cx-6*z,cy-13*z,12*z,13*z,3*z);ctx.fill();ctx.fillStyle='#a86f43';G.rr(ctx,cx-5*z,cy-12*z,10*z,10*z,2*z);ctx.fill();ctx.fillStyle='#e8c99a';G.rr(ctx,cx-4*z,cy-3*z,8*z,6*z,2*z);ctx.fill();ctx.strokeStyle='rgba(91,54,29,.5)';ctx.lineWidth=.8*z;for(let sl=-1;sl<=1;sl++){ctx.beginPath();ctx.moveTo(cx+sl*2.5*z,cy-10*z);ctx.lineTo(cx+sl*2.5*z,cy-5*z);ctx.stroke();}}}
    // Flower beds frame the courtyard without crowding the center.
    for(const q of [-1,1]){const bx=p.x+q*67*z,by=p.y+5*z;ctx.fillStyle='#397a43';ctx.beginPath();ctx.ellipse(bx,by+5*z,13*z,8*z,0,0,Math.PI*2);ctx.fill();for(let n=0;n<3;n++){const sway=Math.sin(t*1.5+n+q)*1.5*z;G.drawEmoji(ctx,['🌺','🌼','🌸'][n],bx+(n-1)*7*z+sway,by-(n%2)*5*z,11*z);}G.drawEmoji(ctx,'🌿',bx-q*5*z,by-19*z,17*z,{rot:Math.sin(t*1.2+q)*.04});}

    // Palm-thatch shade, fruit basket and a plated island special on the serving bar.
    ctx.fillStyle='rgba(53,39,24,.18)';ctx.beginPath();ctx.ellipse(p.x,p.y-66*z,61*z,8*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#b88950';ctx.beginPath();ctx.moveTo(p.x-59*z,p.y-62*z);ctx.quadraticCurveTo(p.x,p.y-82*z,p.x+59*z,p.y-62*z);ctx.lineTo(p.x+48*z,p.y-58*z);ctx.quadraticCurveTo(p.x,p.y-72*z,p.x-48*z,p.y-58*z);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(104,66,35,.48)';ctx.lineWidth=1*z;
    for(let q=-5;q<=5;q++){ctx.beginPath();ctx.moveTo(p.x+q*9*z,p.y-63*z);ctx.quadraticCurveTo(p.x+q*8*z,p.y-71*z,p.x+q*7*z,p.y-73*z);ctx.stroke();}
    ctx.fillStyle='#f4e8d0';ctx.beginPath();ctx.ellipse(p.x-20*z,p.y-39*z,9*z,3*z,0,0,Math.PI*2);ctx.fill();
    G.drawEmoji(ctx,'🍍',p.x-22*z,p.y-45*z,10*z);G.drawEmoji(ctx,'🥥',p.x-9*z,p.y-44*z,9*z);
    ctx.fillStyle='#fffdf4';ctx.beginPath();ctx.ellipse(p.x+20*z,p.y-40*z,10*z,3.8*z,0,0,Math.PI*2);ctx.fill();
    G.drawEmoji(ctx,'🥗',p.x+20*z,p.y-44*z,11*z);
    // Small chalkboard menu.
    ctx.fillStyle='#4b392a';G.rr(ctx,p.x-17*z,p.y-48*z,34*z,17*z,2*z);ctx.fill();ctx.strokeStyle='#d6b77b';ctx.lineWidth=1*z;ctx.stroke();ctx.fillStyle='#fff2d1';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText('FRESH BAR',p.x,p.y-37*z);
    ctx.restore();return 78*z;
  }

  function drawGardenRestaurant(ctx,p,z,t,alpha=1){
    ctx.save();ctx.globalAlpha*=alpha;
    if(cafeArt.complete && cafeArt.naturalWidth){
      ctx.drawImage(cafeArt,p.x-132*z,p.y-164*z,264*z,180*z);
    }else{
      drawGardenRestaurantFallback(ctx,p,z,t,1);
    }
    ctx.restore();
    return 150*z;
  }

  function drawApiary(ctx,p,z,t,alpha=1){
    ctx.save();ctx.globalAlpha*=alpha;
    ctx.fillStyle='#6f9d4f';ctx.beginPath();ctx.ellipse(p.x,p.y+5*z,43*z,22*z,0,0,Math.PI*2);ctx.fill();
    for(let i=0;i<3;i++){
      const x=p.x+(i-1)*22*z,y=p.y+(i%2)*-7*z;
      ctx.fillStyle='#80502d';G.rr(ctx,x-8*z,y-3*z,16*z,18*z,4*z);ctx.fill();
      ctx.fillStyle=i===1?'#facc15':'#f5c15c';G.rr(ctx,x-9*z,y-12*z,18*z,11*z,4*z);ctx.fill();
      ctx.fillStyle='#4b2d1c';ctx.beginPath();ctx.arc(x,y+5*z,2*z,0,Math.PI*2);ctx.fill();
      G.drawEmoji(ctx,'🐝',x+Math.sin(t*2+i)*5*z,y-18*z+Math.cos(t*3+i)*3*z,12*z);
    }
    ctx.restore();return 25*z;
  }
  function drawFishingPier(ctx,p,z,t,alpha=1){
    ctx.save();ctx.globalAlpha*=alpha;
    // Reversed-L timber jetty: a shore-to-water approach turns into a long
    // rectangular fishing platform, so the silhouette is unmistakable.
    // The main dock now opens toward the eastern sea, with its landward
    // approach behind the pier and the fishing head projecting offshore.
    const land={x:p.x-66*z,y:p.y+31*z},elbow={x:p.x+34*z,y:p.y-15*z};
    const end={x:p.x+164*z,y:p.y-15*z};
    const quad=(a,b,w)=>{const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),nx=-dy/len*w,ny=dx/len*w;return [{x:a.x+nx,y:a.y+ny},{x:b.x+nx,y:b.y+ny},{x:b.x-nx,y:b.y-ny},{x:a.x-nx,y:a.y-ny}];};
    const poly=(pts,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);pts.slice(1).forEach(q=>ctx.lineTo(q.x,q.y));ctx.closePath();ctx.fill();};
    const approach=quad(land,elbow,12*z),arm=quad(elbow,end,16*z);
    poly(approach.map(q=>({x:q.x,y:q.y+7*z})),'rgba(25,39,34,.25)');
    poly(arm.map(q=>({x:q.x,y:q.y+7*z})),'rgba(25,39,34,.25)');
    poly(approach,'#68452d');poly(arm,'#65432a');
    poly(quad(land,elbow,10*z),'#bd8750');poly(quad(elbow,end,13.5*z),'#c08a51');
    // A broad rectangular fishing head makes room for Tomas, a stool and tackle.
    const head=[{x:end.x-31*z,y:end.y-29*z},{x:end.x+39*z,y:end.y-29*z},{x:end.x+39*z,y:end.y+29*z},{x:end.x-31*z,y:end.y+29*z}];
    poly(head.map(q=>({x:q.x,y:q.y+7*z})),'rgba(28,42,34,.28)');poly(head,'#69452b');
    const inner=head.map(q=>({x:end.x+(q.x-end.x)*.9,y:end.y+(q.y-end.y)*.84}));
    poly(inner,'#d2a16a');
    // Tackle bucket and a low stool are visibly grounded on the timber deck.
    ctx.fillStyle='#69452b';ctx.fillRect(end.x+22*z,end.y+4*z,10*z,3*z);
    ctx.strokeStyle='#5b3c28';ctx.lineWidth=2*z;
    for(const dx of [24,30]){ctx.beginPath();ctx.moveTo(end.x+dx*z,end.y+6*z);ctx.lineTo(end.x+(dx-1)*z,end.y+15*z);ctx.stroke();}
    ctx.fillStyle='#b77b45';ctx.beginPath();ctx.moveTo(end.x-28*z,end.y+12*z);ctx.lineTo(end.x-17*z,end.y+12*z);ctx.lineTo(end.x-19*z,end.y+23*z);ctx.lineTo(end.x-26*z,end.y+23*z);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#e6c18d';ctx.lineWidth=1*z;ctx.beginPath();ctx.arc(end.x-22.5*z,end.y+12*z,5*z,Math.PI,Math.PI*2);ctx.stroke();
    // Plank seams follow each leg and the rectangular head.
    ctx.strokeStyle='rgba(255,229,190,.55)';ctx.lineWidth=1.15*z;
    for(let n=1;n<13;n++){const u=n/13,x=elbow.x+(end.x-elbow.x)*u;ctx.beginPath();ctx.moveTo(x,end.y-12*z);ctx.lineTo(x,end.y+12*z);ctx.stroke();}
    for(let n=1;n<7;n++){const u=n/7,x=land.x+(elbow.x-land.x)*u,y=land.y+(elbow.y-land.y)*u;ctx.beginPath();ctx.moveTo(x-10*z,y+10*z);ctx.lineTo(x+10*z,y-10*z);ctx.stroke();}
    // Side posts, rope rails and warm dock lanterns.
    const posts=[{x:elbow.x,y:elbow.y-15*z},{x:elbow.x,y:elbow.y+15*z},{x:end.x-10*z,y:end.y-20*z},{x:end.x-10*z,y:end.y+20*z},{x:end.x+23*z,y:end.y-20*z},{x:end.x+23*z,y:end.y+20*z}];
    posts.forEach((q,i)=>{ctx.strokeStyle='#51351f';ctx.lineWidth=4*z;ctx.beginPath();ctx.moveTo(q.x,q.y+3*z);ctx.lineTo(q.x,q.y-13*z);ctx.stroke();ctx.fillStyle='#d5a36b';ctx.beginPath();ctx.arc(q.x,q.y-14*z,2.8*z,0,Math.PI*2);ctx.fill();if(i===2||i===4){ctx.fillStyle='rgba(255,199,111,.16)';ctx.beginPath();ctx.arc(q.x,q.y-18*z,12*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffe2a0';ctx.beginPath();ctx.arc(q.x,q.y-18*z,2.2*z,0,Math.PI*2);ctx.fill();}});
    // Tomas stands on the rectangular end platform, with his tackle extending
    // from the deck out over open water.
    const V=D.villagers.tomas,fx=end.x+2*z,fy=end.y-7*z;
    G.drawPerson(ctx,fx,fy,.47*z,{spriteId:'tomas',gender:'male',skin:V.skin,shirt:V.shirt,hair:V.hair,beard:true,hat:true,hatColor:V.hatColor,bandana:V.bandana,facing:'front',t,seed:8.4,mood:'happy',armR:1.7+Math.sin(t*1.7)*.12});
    const tipX=fx+22*z,tipY=fy-58*z;
    ctx.strokeStyle='#553c2a';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(fx-5*z,fy-39*z);ctx.quadraticCurveTo(fx-17*z,fy-49*z,tipX,tipY);ctx.stroke();
    const bobX=tipX+34*z+Math.sin(t*1.2)*5*z,bobY=tipY+34*z+Math.sin(t*2.1)*2*z;
    ctx.strokeStyle='rgba(255,247,219,.8)';ctx.lineWidth=1*z;ctx.beginPath();ctx.moveTo(tipX,tipY);ctx.quadraticCurveTo(tipX-14*z,tipY+16*z,bobX,bobY);ctx.stroke();
    ctx.fillStyle='#f36f78';ctx.beginPath();ctx.ellipse(bobX,bobY,3*z,2*z,0,0,Math.PI*2);ctx.fill();
    // Gentle water rings around the float.
    ctx.strokeStyle='rgba(229,255,249,.65)';ctx.lineWidth=1*z;ctx.beginPath();ctx.ellipse(bobX,bobY+4*z,10*z+Math.sin(t*2)*2*z,2.5*z,0,0,Math.PI*2);ctx.stroke();
    // A small moored skiff sits beside the outer arm.
    const bx=p.x+112*z,by=p.y+33*z+Math.sin(t*1.7)*2*z;
    ctx.fillStyle='rgba(16,48,54,.18)';ctx.beginPath();ctx.ellipse(bx,by+8*z,27*z,4*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#573a27';ctx.beginPath();ctx.moveTo(bx-26*z,by-2*z);ctx.quadraticCurveTo(bx-16*z,by+11*z,bx+20*z,by+9*z);ctx.lineTo(bx+29*z,by-3*z);ctx.quadraticCurveTo(bx+2*z,by+2*z,bx-26*z,by-2*z);ctx.fill();
    ctx.fillStyle='#c58b52';ctx.beginPath();ctx.moveTo(bx-18*z,by-4*z);ctx.lineTo(bx+20*z,by-4*z);ctx.lineTo(bx+13*z,by+4*z);ctx.lineTo(bx-13*z,by+4*z);ctx.closePath();ctx.fill();
    ctx.restore();return 88*z;
  }

  // Open-air animal paddocks replace decorative houses. Individual rails and posts
  // make the enclosure read as a real fenced pen at the game's isometric angle.
  function drawAnimalPen(ctx,p,z,t,type,alpha=1){
    ctx.save();ctx.globalAlpha*=alpha;
    const rx=43*z,ry=23*z;
    ctx.fillStyle='#7caa55';ctx.beginPath();ctx.ellipse(p.x,p.y+1*z,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#8b5a2b';ctx.lineWidth=4*z;ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,0,Math.PI,Math.PI*2);ctx.stroke();

    // Pasture tufts, a little feed trough and worn earth around the animals.
    for(let tuft=0;tuft<13;tuft++){
      const gx=p.x+Math.sin(tuft*8.1)*rx*.78,gy=p.y+Math.cos(tuft*4.7)*ry*.62;
      ctx.strokeStyle=tuft%3?'#91b96a':'#c0ca75';ctx.lineWidth=1.1*z;
      ctx.beginPath();ctx.moveTo(gx,gy+2*z);ctx.quadraticCurveTo(gx-2*z,gy-3*z,gx-3*z,gy-5*z);ctx.moveTo(gx,gy+2*z);ctx.quadraticCurveTo(gx+2*z,gy-3*z,gx+4*z,gy-4*z);ctx.stroke();
    }
    ctx.fillStyle='rgba(75,52,30,.15)';ctx.beginPath();ctx.ellipse(p.x+20*z,p.y+9*z,13*z,4*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#80502d';G.rr(ctx,p.x+12*z,p.y-2*z,18*z,8*z,2*z);ctx.fill();
    ctx.fillStyle='#c18a50';G.rr(ctx,p.x+11*z,p.y-4*z,20*z,4*z,2*z);ctx.fill();
    ctx.fillStyle='#d7c18b';ctx.fillRect(p.x+14*z,p.y-3*z,14*z,1.2*z);
    ctx.strokeStyle='#c58a4c';ctx.lineWidth=3*z;
    for(let q=-3;q<=3;q++){const xx=p.x+q*10*z;const yy=p.y-ry*Math.sqrt(Math.max(0,1-Math.pow((q*10*z)/rx,2)));ctx.beginPath();ctx.moveTo(xx,yy-12*z);ctx.lineTo(xx,yy+2*z);ctx.stroke();}
    ctx.beginPath();ctx.ellipse(p.x,p.y-7*z,rx,ry,0,Math.PI,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(p.x+rx*.72,p.y+ry*.7);ctx.lineTo(p.x+rx*.35,p.y+ry*.95);ctx.stroke();
    ctx.restore();
    return 23*z;
  }
  function drawChicken(ctx,x,y,z,t,seed){
    const phase=t*7+seed*2,peck=Math.pow(Math.max(0,Math.sin(t*2.35+seed*1.7)),7)*5.5*z,bob=Math.sin(phase)*.9*z+peck*.16;
    const wing=Math.sin(t*5+seed*3)*.42,step=Math.sin(t*8+seed)*1.4,scratch=Math.max(0,Math.sin(t*1.35+seed*2.2))*.9;
    ctx.save();ctx.translate(x,y+bob);ctx.scale(z,z);
    ctx.fillStyle='rgba(42,36,20,.16)';ctx.beginPath();ctx.ellipse(0,10,12,3,0,0,Math.PI*2);ctx.fill();
    // Rounded full body with a separately animated wing and tail feathers.
    ctx.fillStyle='#fff8e9';ctx.beginPath();ctx.ellipse(0,0,10.5,7.4,-.08,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f1e8d9';ctx.beginPath();ctx.ellipse(-1,1,6,4.6,-.25,0,Math.PI*2);ctx.fill();
    // Fine feather scallops and a warm neck shadow soften the body silhouette.
    ctx.strokeStyle='rgba(188,169,139,.62)';ctx.lineWidth=.65;
    for(let feather=0;feather<3;feather++){ctx.beginPath();ctx.arc(-4+feather*3,1,3.2,Math.PI*.12,Math.PI*.86);ctx.stroke();}
    ctx.fillStyle='rgba(228,206,178,.55)';ctx.beginPath();ctx.ellipse(5,-3,3.5,4,-.35,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.translate(-2,-1);ctx.rotate(wing);ctx.fillStyle='#f1e5d2';ctx.beginPath();ctx.ellipse(-2,0,5,3.5,-.25,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d9cbb6';ctx.lineWidth=.7;ctx.stroke();ctx.restore();
    ctx.fillStyle='#fff8e9';ctx.beginPath();ctx.moveTo(-9,-2);ctx.lineTo(-15,-7+Math.sin(t*4+seed)*2);ctx.lineTo(-10,3);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff8e9';ctx.beginPath();ctx.arc(5,-7+peck,5.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fca5a5';ctx.beginPath();ctx.arc(3,-13+peck,2,0,Math.PI*2);ctx.arc(7,-13+peck,2,0,Math.PI*2);ctx.arc(5,-15+peck,2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.moveTo(10,-7+peck);ctx.lineTo(15,-5+peck);ctx.lineTo(10,-3+peck);ctx.closePath();ctx.fill();
    ctx.fillStyle='#1f2937';ctx.beginPath();ctx.arc(7,-9+peck,1,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#d97706';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(-3,6);ctx.lineTo(-3,10+step*.35);ctx.lineTo(-6,11+step*.35-scratch*2);ctx.moveTo(3,6);ctx.lineTo(3,10-step*.35);ctx.lineTo(6,11-step*.35);ctx.stroke();
    // A quick scratch scatters tiny flecks of dry earth; pecking remains subtle.
    if(scratch>.58){ctx.fillStyle='rgba(145,111,63,.55)';for(let fleck=0;fleck<3;fleck++){const a=t*7+seed+fleck*2.1;ctx.beginPath();ctx.arc(-5+Math.cos(a)*7,8+Math.sin(a)*3, .65,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
  }
  function drawCow(ctx,x,y,z,t){
    const graze=Math.pow(Math.max(0,Math.sin(t*.72+1.1)),5),bob=Math.sin(t*2.1)*.8*z-graze*1.8*z,tail=Math.sin(t*4.2)*5*z,chew=Math.abs(Math.sin(t*2.8))*1.4;
    const blink=Math.sin(t*.8+1.3)>.96;
    ctx.save();ctx.translate(x,y+bob);ctx.scale(z,z);
    ctx.fillStyle='rgba(42,36,20,.16)';ctx.beginPath();ctx.ellipse(0,13,20,4,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.ellipse(0,0,18,10.5,-.03,0,Math.PI*2);ctx.fill();
    // Irregular coat patches and soft belly shading make the cow read less like a flat icon.
    ctx.fillStyle='#343b45';ctx.beginPath();ctx.ellipse(-8,-2,5.4,5.8,-.42,0,Math.PI*2);ctx.ellipse(8,3,4.5,5.4,.5,0,Math.PI*2);ctx.ellipse(1,-7,3.1,2.2,.25,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(210,190,163,.35)';ctx.beginPath();ctx.ellipse(0,6,12,3.2,0,0,Math.PI*2);ctx.fill();
    // Four little legs alternate as the cow shifts its weight.
    ctx.strokeStyle='#6b4f3b';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();
    for(let leg=0;leg<4;leg++){const lx=-12+leg*8,phase=Math.sin(t*2.4+leg*Math.PI)*1.05;ctx.moveTo(lx,6);ctx.lineTo(lx+phase,12.5);}
    ctx.stroke();
    ctx.fillStyle='#574233';for(let leg=0;leg<4;leg++){const lx=-12+leg*8,phase=Math.sin(t*2.4+leg*Math.PI)*1.05;ctx.beginPath();ctx.ellipse(lx+phase,13,2.1,1.3,0,0,Math.PI*2);ctx.fill();}
    ctx.save();ctx.translate(Math.sin(t*1.7)*.8,-Math.max(0,Math.sin(t*2.2))*1.3+graze*2.4);
    ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.ellipse(11,-8,8,7,0,0,Math.PI*2);ctx.fill();
    // Soft ears and a little forelock add a more animal-like head silhouette.
    ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.ellipse(4,-13,4.5,2.4,-.55,0,Math.PI*2);ctx.ellipse(19,-13,4.5,2.4,.55,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#d99b91';ctx.beginPath();ctx.ellipse(4,-13,2.2,1.1,-.55,0,Math.PI*2);ctx.ellipse(19,-13,2.2,1.1,.55,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f3c4b8';ctx.beginPath();ctx.ellipse(14,-5,5,3+chew*.25,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.moveTo(6,-13);ctx.lineTo(2,-18);ctx.lineTo(10,-15);ctx.moveTo(16,-13);ctx.lineTo(21,-18);ctx.lineTo(19,-11);ctx.fill();
    ctx.fillStyle='#1f2937';ctx.beginPath();if(blink){ctx.moveTo(12,-10);ctx.lineTo(14,-10);ctx.strokeStyle='#1f2937';ctx.lineWidth=1.5;ctx.stroke();}else ctx.arc(13,-9,1.2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.arc(12.6,-9.5,.42,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#a76d68';ctx.beginPath();ctx.arc(12,-5, .7,0,Math.PI*2);ctx.arc(16,-5,.7,0,Math.PI*2);ctx.fill();
    ctx.restore();
    ctx.strokeStyle='#6b4f3b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-16,-2);ctx.quadraticCurveTo(-23+tail*.25,-8,-19+tail,-12+tail*.35);ctx.stroke();
    // Soft pasture blades and a few seed heads around the hooves.
    for(let blade=0;blade<7;blade++){const gx=-19+blade*6,lean=Math.sin(t*.8+blade*1.9)*1.5;ctx.strokeStyle=blade%2?'rgba(91,143,67,.82)':'rgba(142,174,91,.82)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(gx,13);ctx.quadraticCurveTo(gx+lean,8,gx+lean*1.8,5-(blade%3));ctx.stroke();}
    ctx.restore();
  }

  function drawWalker(ctx, v, z, t) {
    const d = V[v.id];
    const p = Farm.toScreen(v.x, v.y);
    const scale = (v.id === 'kiko' ? 0.60 : 0.66) * z;
    const idleWave = v.walk === 0 && (v.emote === 'wave' && v.emoteT > 0 || Math.sin(t * 0.72 + v.wait * 1.9) > 0.88);
    const idleMoods=['happy','curious','excited','love','tired','worried'];
    const mood = v.emoteT > 0 ? ({heart:'love',sparkle:'excited',thought:'curious',wave:'happy'})[v.emote] : idleMoods[Math.floor((t*.12+v.wait*.37+v.id.length)%idleMoods.length)];
    const gestureCycle=(t*.32+v.wait*.41+v.id.length)%6;
    const idlePose=v.walk>0?'walk':gestureCycle<1?'hip':gestureCycle<2?'wave':gestureCycle<3?'hold':'relaxed';
    const headTilt=Math.sin(t*.8+v.wait*1.7)*.035;
    ctx.save();ctx.fillStyle='rgba(20,42,30,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+2*z,12*z,4*z,0,0,Math.PI*2);ctx.fill();ctx.restore();
    G.drawPerson(ctx, p.x, p.y, scale, {
      spriteId:v.id, gender:d.gender||'male', skin:d.skin, shirt:d.shirt, trim:d.trim, hair:d.hair,
      hairStyle:d.hairStyle, faceShape:d.faceShape, eyeStyle:d.eyeStyle, eyeColor:({chief:'#3d251d',lola:'#5b3828',tomas:'#24150f',kiko:'#493047',amara:'#24150f',mei:'#35251f'})[v.id],
      outfit:d.outfit, outfitColor:d.outfitColor, necklace:d.necklace, earrings:d.earrings, freckles:d.freckles,
      build:d.build, pose:d.personality==='wise'&&idlePose==='wave'?'hip':idlePose, personality:d.personality, pattern:d.pattern, hairAccessory:d.hairAccessory,
      braidTie:d.braidTie, glasses:d.glasses, glassesColor:d.glassesColor, beard:d.beard, badge:d.badge,
      feather:d.feather, apron:d.apron, hat:d.hat, hatColor:d.hatColor, bandana:d.bandana,
      chibiScale:d.build==='kid'?1.30:d.build==='elder'?1.23:1.26, walk:v.walk, look:v.look, t, seed:v.id.length*1.7, mood, rot:headTilt,
      facing:v.facing||'front', wave:idleWave, armL:idleWave?2.0+Math.sin(t*5)*.32:null,
    });
    if(v.emoteT>0 && v.emote){
      const bob=Math.sin(t*7+v.id.length)*3*z;
      const icon=({wave:'👋',heart:'💗',sparkle:'✨',thought:'💭'})[v.emote];
      G.drawEmoji(ctx,icon,p.x+14*z,p.y-83*z-bob,17*z,{alpha:Math.min(1,v.emoteT*1.5)});
    }
    // Soft little footstep puffs make walking feel grounded instead of sliding.
    if (v.walk > 0) {
      ctx.save(); ctx.globalAlpha = .16 + .08 * Math.sin(t * 9);
      ctx.fillStyle = '#fff1cf';
      for (let q = 0; q < 2; q++) {
        const drift = ((t * 18 + q * 11) % 18) * z;
        ctx.beginPath(); ctx.ellipse(p.x + (q ? 7 : -7) * z - drift * .35, p.y - 2 * z,
          (2.5 + drift * .12) * z, (1.2 + drift * .05) * z, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---------- input ----------
  Farm.onTap = (sx, sy) => {
    const z = Farm.cam.zoom, s = G.state;
    if (G.Garden && G.Garden.editing) return G.Garden.tap(sx,sy);
    // Resolve a plot tap before tall NPC/building hitboxes can intercept it.
    const wpt = Farm.toWorld(sx, sy);
    const fi = (wpt.y / (TH / 2) + wpt.x / (TW / 2)) / 2 + SHIFT;
    const fj = (wpt.y / (TH / 2) - wpt.x / (TW / 2)) / 2 + SHIFT;
    const plotI = Math.round(fi), plotJ = Math.round(fj);
    const plotHit = occ[key(plotI, plotJ)];
    if (plotHit && plotHit.type === 'plot' && Math.abs(fi - plotI) + Math.abs(fj - plotJ) <= 0.88) {
      walkTo(plotI, plotJ);
      return tapPlot(plotHit.idx, sx, sy);
    }
    // The lagoon's eastern deck is a second, independent fishing spot.
    if(s.aqua.built){
      const ab=buildings.find(b=>b.id==='aqua'),[ai,aj]=buildingTile(ab),ap=Farm.toScreen(iso(ai,aj).x,iso(ai,aj).y);
      if(Math.abs(sx-(ap.x+145*z))<38*z&&Math.abs(sy-(ap.y-1*z))<34*z)return tapLagoonFishing(ap.x+145*z,ap.y-1*z);
    }
    // villagers first (they are on top)
    for (const v of walkers) {
      const p = Farm.toScreen(v.x, v.y);
      if (Math.abs(sx - p.x) < 19 * z + 6 && sy < p.y + 5 && sy > p.y - 62 * z) {
        G.sfx('pop');
        Farm.bubbles = Farm.bubbles.filter((b) => b.who !== v);
        const line=G.choice(villagerLines[v.id]);
        Farm.bubbles.push({ who: v, text: line, t: 3 });
        G.speak(line,{gender:V[v.id].gender||'male',rate:v.id==='kiko'?.96:.90});
        return;
      }
    }
    // tall buildings: check click on body
    const tall = [...D.producers.map(p=>{const tile=producerTile(p);return{id:p.id,i:tile[0],j:tile[1],f:()=>tapProducer({...p,tile})};}),...buildings.filter(b=>b.type==='bld').map(b=>{const tile=buildingTile(b);return{id:b.id,i:tile[0],j:tile[1],f:()=>tapBuilding({...b,i:tile[0],j:tile[1]})};})];
    tall.sort((a, b) => b.i + b.j - (a.i + a.j));
    for (const o of tall) {
      const p = Farm.toScreen(iso(o.i, o.j).x, iso(o.i, o.j).y);
      const isFruitTree = D.prod(o.id) && D.prod(o.id).type === 'fruitTree';
      const hitWidth = isFruitTree ? 48 : o.id === 'dock' ? 178 : 42, hitTop = isFruitTree ? 104 : o.id === 'dock' ? 154 : 76;
      if (Math.abs(sx - p.x) < hitWidth * z && sy < p.y + 24 * z && sy > p.y - hitTop * z) { return o.f(); }
    }
    // tiles
    const i = Math.round(fi), j = Math.round(fj);
    const o = occ[key(i, j)];
    if (o && o.type === 'plot') { walkTo(i, j); return tapPlot(o.idx, sx, sy); }
    if (i >= 0 && j >= 0 && i < N && j < N && kind[i][j] !== 'water' && insideIsland(i,j,s.level) && !o && !nearStructure(i,j)) walkTo(i, j);
  };

  function walkTo(i, j) { const p = iso(i + 0.45, j + 0.45); avatar.tx = p.x; avatar.ty = p.y; }

  function tapPlot(idx, sx, sy) {
    const s = G.state, plot = s.plots[idx], now = G.now();
    if (!plot.owned) {
      if (idx >= 20 && s.islandExpansions < Math.floor((idx - 20) / 10) + 1) {
        const region = D.landExpansions[Math.floor((idx - 20) / 10)];
        return G.ui.toast(`Unlock ${region.name} from the Land action at level ${region.level}.`);
      }
      const owned = s.plots.filter((x) => x.owned).length;
      const cost = D.plotCost(owned);
      return G.ui.confirm('Clear Land', `<div class="big-emoji">🪓🌿</div>Clear these bushes to make a new farm plot?`, `Clear for ${G.fmt(cost)} 🪙`, () => {
        if (!G.spendCoins(cost)) return;
        plot.owned = true; G.sfx('harvest'); G.fx.burst(sx, sy, '🌿', 8); G.track('buy', 'plot'); G.addXP(2);
      });
    }
    if (!plot.crop) {
      if (Farm.tool && Farm.tool.type === 'seed') return plant(idx, Farm.tool.id, sx, sy);
      return G.ui.seedPicker((id) => { plant(idx, id, sx, sy); Farm.setTool({ type: 'seed', id }); });
    }
    const c = D.crop(plot.crop);
    if (now >= plot.t) {
      plot.crop = null; plot.watered = false;
      const harvestYield = c.yield + (s.farmUpgrades ? s.farmUpgrades.compost : 0);
      G.addItem(c.id, harvestYield);
      G.track('harvest', c.id, harvestYield);
      G.sfx('harvest');
      G.fx.burst(sx, sy - 10, c.icon, 4, 18);
      G.fx.float(sx, sy - 30, `+${harvestYield} ${c.icon}`, '#fff');
      G.fx.float(sx + 30, sy - 10, `+${c.xp} XP`, '#a5f3fc', 14);
      G.addXP(c.xp);
      return;
    }
    if (!plot.watered) {
      const remaining=Math.max(0,plot.t-now), boost=Math.min(remaining*.22,c.time*1000*.22);
      plot.watered=true;plot.t=Math.max(now+1000,plot.t-boost);
      G.sfx('water');G.track('water',c.id,1);G.addXP(1);
      G.fx.float(sx,sy-34,'Watered! 💧','#b9f4ff',15);G.fx.burst(sx,sy-12,'💧',3,12);
      return G.ui.toast('Watered! Your crop will grow faster 🌱');
    }
    G.ui.timerModal(c.icon, c.name, plot.t, () => { plot.t = G.now(); });
  }

  function plant(idx, id, sx, sy) {
    const c = D.crop(id), plot = G.state.plots[idx];
    if (!c || G.state.level < c.level) return;
    if (!G.spendCoins(c.cost)) { Farm.setTool(null); return; }
    const irrigation = G.state.farmUpgrades ? G.state.farmUpgrades.irrigation : 0;
    const growSeconds = c.time * (1 - irrigation * 0.10);
    plot.crop = id; plot.t = G.now() + growSeconds * 1000;
    G.sfx('plant');
    G.fx.float(sx, sy - 20, `-${c.cost} 🪙`, '#fde047', 14);
  }

  function tapProducer(def) {
    const s = G.state, st = s.producers[def.id], now = G.now();
    const tile=producerTile(def);const p = Farm.toScreen(iso(tile[0], tile[1]).x, iso(tile[0], tile[1]).y);
    if (s.level < def.level) { G.sfx('error'); return G.ui.toast(`${def.name} unlocks at level ${def.level}`); }
    if (!st.owned) {
      const feedTxt = Object.keys(def.feed).length ? `Feed: ${Object.keys(def.feed).map((k) => def.feed[k] + ' ' + D.item(k).icon).join(' + ')}` : 'No feed needed';
      return G.ui.confirm(def.name, `<div class="big-emoji">${def.icon}</div>Produces <b>${def.yield} ${D.item(def.product).icon} ${D.item(def.product).name}</b> every ${G.fmtTime(def.time)}.<br>${feedTxt}`, `Build for ${G.fmt(def.cost)} 🪙`, () => {
        if (!G.spendCoins(def.cost)) return;
        st.owned = true; G.sfx('levelup'); G.fx.sparkle(p.x, p.y - 30, 12); G.track('buy', def.id); G.addXP(5);
      });
    }
    if (!st.running) {
      if (!G.hasItems(def.feed)) { G.sfx('error'); return G.ui.toast(`Need ${G.missingText(def.feed)} more to feed the ${def.name}. Grow some!`); }
      G.takeItems(def.feed);
      st.running = true; st.t = now + def.time * 1000;
      G.sfx(def.id === 'dock' ? 'fishing' : 'feed'); G.fx.float(p.x, p.y - 50, def.id === 'dock' ? 'Nets cast!' : 'Yum!', '#fff', 16);
      G.ui.refresh();
      return;
    }
    if (now >= st.t) {
      st.running = false;
      const it = D.item(def.product);
      G.addItem(def.product, def.yield);
      G.track('collect', def.product, def.yield);
      G.sfx(def.id === 'dock' ? 'catch' : 'collect'); G.fx.burst(p.x, p.y - 40, it.icon, 4, 20);
      G.fx.float(p.x, p.y - 60, `+${def.yield} ${it.icon}`, '#fff');
      G.addXP(def.xp);
      return;
    }
    G.ui.timerModal(def.icon, def.name, st.t, () => { st.t = G.now(); });
  }

  function tapLagoonFishing(x,y){
    const s=G.state,now=G.now(),ready=Number(s.lagoonFishingReadyAt)||0;
    if(now<ready){G.ui.toast('Mei is waiting for the next catch. '+G.fmtTime((ready-now)/1000)+' 🎣');return;}
    const amount=2+Math.floor(Math.random()*2);
    s.lagoonFishingReadyAt=now+30000;
    G.addItem('fish',amount);G.track('collect','fish',amount);
    const coins=12+amount*4;G.addCoins(coins);G.addXP(6);
    G.fx.burst(x,y-24,'🐟',7,24);G.fx.float(x,y-48,'+'+amount+' 🐟  +'+coins+' 🪙','#fff2b8',15);
    G.sfx('catch');G.save();G.ui.toast('Mei helped you land '+amount+' lagoon fish! +'+coins+' coins ✨');
  }

  function tapBuilding(b) {
    if (b.id === 'cafe') G.main.switchTab('cafe');
    if (b.id === 'aqua') G.main.switchTab('aqua');
  }

  Farm.setTool = (tool) => {
    Farm.tool = tool;
    const el = document.getElementById('toolchip');
    if (!tool) { el.classList.add('hidden'); return; }
    const c = D.crop(tool.id);
    el.innerHTML = `${c.icon} Planting <b>${c.name}</b> — tap empty plots <button id="toolchip-x">✕</button>`;
    el.classList.remove('hidden');
    document.getElementById('toolchip-x').onclick = (e) => { e.stopPropagation(); Farm.setTool(null); };
  };

  Farm.harvestAll = () => {
    const s=G.state,now=G.now();let harvested=0,totalXP=0;
    s.plots.forEach((pl,idx)=>{if(!pl.owned||!pl.crop||now<pl.t)return;const crop=D.crop(pl.crop);if(!crop)return;const tile=plotTile(idx);if(!tile)return;const p=Farm.toScreen(iso(tile[0],tile[1]).x,iso(tile[0],tile[1]).y);const amount=crop.yield+(s.farmUpgrades?s.farmUpgrades.compost:0);G.addItem(crop.id,amount);G.track('harvest',crop.id,amount);G.sfx('harvest');G.fx.burst(p.x,p.y-10,crop.icon,4,18);G.fx.float(p.x,p.y-30,'+'+amount+' '+crop.icon,'#fff');totalXP+=crop.xp;pl.crop=null;pl.watered=false;pl.t=0;harvested++;});
    if(!harvested)return G.ui.toast('Nothing is ready to harvest yet 🌱');
    G.addXP(totalXP);G.save();G.ui.refresh();G.ui.toast('Harvested '+harvested+' crop plot'+(harvested===1?'':'s')+'! 🌾');
  };
  Farm.plantAll = (id) => {
    const now = G.now(); let n = 0;
    G.state.plots.forEach((pl, idx) => {
      if (pl.owned && !pl.crop && G.state.coins >= D.crop(id).cost) {
        const [i, j] = plotTile(idx); const p = Farm.toScreen(iso(i, j).x, iso(i, j).y);
        plant(idx, id, p.x, p.y); n++;
      }
    });
    if (!n) G.ui.toast('No empty plots (or not enough coins)');
  };

  Farm.expandLand = () => {
    const s = G.state, next = D.landExpansions[s.islandExpansions];
    const cards = D.landExpansions.map((land, idx) => {
      const owned = s.islandExpansions > idx;
      const available = s.islandExpansions === idx;
      const locked = s.level < land.level;
      return `<div class="card ${owned ? '' : locked || !available ? 'locked' : ''}">
        <div class="ic">${owned ? '🌾' : idx === 0 ? '🌿' : idx === 1 ? '🌴' : idx === 2 ? '🦀' : '🏖️'}</div>
        <div class="nm">${land.name}</div>
        <div class="meta">${land.description}</div>
        <div class="meta">+${land.plots} crop beds · ${owned ? 'Opened' : locked ? '🔒 Level ' + land.level : '🪙 ' + G.fmt(land.cost)}</div>
        ${owned ? '<div class="lock">✓ Unlocked</div>' : locked ? '' : !available ? '<div class="lock">Unlock the previous field first</div>' : '<button class="btn land-buy" data-land="' + idx + '">Open land · ' + G.fmt(land.cost) + ' 🪙</button>'}
      </div>`;
    }).join('');
    G.ui.modal({ title: '🌴 Develop the Island', body: `<p class="muted">Grow your island carefully. Each new terrace opens ten permanent crop beds and more room to cultivate.</p><div class="cards">${cards}</div>`,
      onMount: (el) => el.querySelectorAll('.land-buy').forEach((b) => b.onclick = () => {
        const idx = Number(b.dataset.land), land = D.landExpansions[idx];
        if (s.islandExpansions !== idx || s.level < land.level) return G.ui.toast('Reach the required level and unlock the previous field first.');
        if (!G.spendCoins(land.cost)) return;
        s.islandExpansions++;
        G.save(); G.sfx('build'); G.ui.close(); G.ui.refresh();
        G.ui.toast(`${land.name} opened! Ten new crop beds are ready to clear. 🌱`);
      })
    });
  };

  Farm.upgradeFarm = () => {
    const s = G.state;
    const cards = D.farmUpgrades.map((def) => {
      const level = s.farmUpgrades[def.id] || 0, maxed = level >= def.max;
      const cost = def.costs[level];
      return '<div class="card">' +
        '<div class="ic">' + def.icon + '</div><div class="nm">' + def.name + '</div>' +
        '<div class="meta">' + def.description + '</div>' +
        '<div class="meta">Level ' + level + '/' + def.max + '</div>' +
        (maxed ? '<div class="lock">✓ Fully upgraded</div>' : '<button class="btn farm-upgrade" data-upgrade="' + def.id + '">Upgrade · ' + G.fmt(cost) + ' 🪙</button>') +
        '</div>';
    }).join('');
    G.ui.modal({ title: '🛠️ Farm Improvements', body: '<p class="muted">Invest in the land. These permanent improvements apply to new crops and future harvests.</p><div class="cards">' + cards + '</div>',
      onMount: (el) => el.querySelectorAll('.farm-upgrade').forEach((b) => b.onclick = () => {
        const def = D.farmUpgrades.find((x) => x.id === b.dataset.upgrade);
        const level = s.farmUpgrades[def.id] || 0;
        if (level >= def.max) return;
        if (!G.spendCoins(def.costs[level])) return;
        s.farmUpgrades[def.id] = level + 1;
        G.save(); G.sfx('build'); G.ui.close(); G.ui.refresh();
        G.ui.toast(def.name + ' upgraded to level ' + (level + 1) + '! ✨');
      })
    });
  };

  Farm.actions = () => [
    { icon: '🧺', label: 'Harvest All', f: () => Farm.harvestAll() },
    { icon: '🌱', label: 'Seeds', f: () => G.ui.seedPicker((id) => Farm.setTool({ type: 'seed', id }), true) },
    { icon: '🌴', label: 'Develop Land', f: () => Farm.expandLand() },
    { icon: '🛠️', label: 'Upgrades', f: () => Farm.upgradeFarm() },
    ...(G.Garden ? G.Garden.actions() : []),
    { icon: '🎯', label: 'Center', f: () => Farm.fit(G.main.w, G.main.h) },
  ];
})();
