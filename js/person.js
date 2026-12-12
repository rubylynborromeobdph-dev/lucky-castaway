/* Lucky Castaway - handcrafted character art with distinct silhouettes and signature details */
(function () {
  const G=window.G;
  G.SKINS=['#ffdbac','#f1c27d','#c68642','#8d5524'];
  G.HAIRS=['#2b1d14','#6b3e1e','#d4a54a','#b4441f'];
  const villagerSheet = new Image();
  villagerSheet.src = 'assets/villager-sprites.svg';
  const villagerCells = { lola:[0,0], tomas:[128,0], mei:[256,0], chief:[0,190], kiko:[128,190], amara:[256,190] };
  G.drawPerson=function(ctx,x,y,s,o={}){
    if(o.spriteId && villagerCells[o.spriteId] && villagerSheet.complete && villagerSheet.naturalWidth){
      const [sx,sy]=villagerCells[o.spriteId], bob=o.walk>0?Math.abs(Math.sin((o.walk||0)*Math.PI*2))*2.2:Math.sin((o.t||0)*2.1+(o.seed||0))*0.8;
      const w=66*s,h=96*s;
      ctx.save();ctx.globalAlpha=.2;ctx.fillStyle='#243d2e';ctx.beginPath();ctx.ellipse(x,y+1.5*s,13*s,3.5*s,0,0,Math.PI*2);ctx.fill();ctx.restore();
      ctx.save();ctx.translate(x,y-bob*s);ctx.drawImage(villagerSheet,sx,sy,128,190,-w/2,-h,w,h);ctx.restore();return;
    }
    const facing='front'; // Keep every character front-facing; movement animation remains unchanged.
    const skin=o.skin||'#c68642',hair=o.hair||'#2b1d14',shirt=o.shirt||'#3b82f6',pants=o.pants||'#40516a';
    const t=o.t||0,phase=t+(o.seed||0),walk=o.walk||0,step=Math.sin(walk*Math.PI*2),stride=Math.max(0,Math.cos(walk*Math.PI*2));
    const bob=walk>0?-Math.pow(Math.max(0,step),1.35)*3.1:Math.sin(phase*2.1)*1.25;
    const kind=o.build||'classic',head=o.chibiScale||(kind==='kid'?1.48:kind==='elder'?1.4:1.45);
    const sway=Math.sin(phase*1.55),breath=1+Math.sin(phase*1.8)*.018,idleSway=walk>0?step*.095:Math.sin(phase*1.35)*.045;
    ctx.save();
    if(!o.noShadow){
      ctx.save();ctx.globalAlpha=.22;ctx.fillStyle='#263d2d';
      ctx.beginPath();ctx.ellipse(x,y+1.5*Math.max(.5,s),13*Math.max(.5,s),3.8*Math.max(.5,s),0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    ctx.translate(x,y+bob);ctx.scale(s*(o.look||1),s);if(o.rot)ctx.rotate(o.rot);
    ctx.lineCap='round';ctx.lineJoin='round';
    const line=(a,b,c,d)=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();};
    const fillRound=(x,y,w,h,r,color)=>{ctx.fillStyle=color;G.rr(ctx,x,y,w,h,r);ctx.fill();};
    // Footwear, leg stance and body proportions are intentionally different per villager.
    const legGap=kind==='broad'?8:kind==='slim'?6:kind==='kid'?5:7;
    if(!o.sit){
      const stride=step*(kind==='kid'?3.5:4.4), lift=stride>0?stride*.48:0, otherLift=stride<0?-stride*.48:0;
      ctx.strokeStyle=o.socks||'#f4e8d2';ctx.lineWidth=kind==='kid'?5:6;
      line(-legGap,-19,-legGap+stride,-7-lift);line(legGap,-19,legGap-stride,-7-otherLift);
      fillRound(-legGap-5+stride,-9-lift,11,5,2,o.shoes||'#3c3544');
      fillRound(legGap-5-stride,-9-otherLift,11,5,2,o.shoes||'#3c3544');
      ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillRect(-legGap-2+stride,-8-lift,3,1.2);
    }else{
      fillRound(-14,-16,28,10,4,pants);fillRound(-16,-6,12,6,3,o.shoes||'#3c3544');fillRound(4,-6,12,6,3,o.shoes||'#3c3544');
    }
    // Torso silhouette: broad, petite, tapered or rounded, never one shared capsule.
    ctx.save();ctx.translate(idleSway*5,-40);ctx.rotate(idleSway*.12);ctx.scale(kind==='broad'?1.17:kind==='slim'?.86:kind==='kid'?.9:kind==='elder'?1.05:1,1);
    ctx.scale(1,breath);
    const bodyGrad=ctx.createLinearGradient(-15,-17,15,14);bodyGrad.addColorStop(0,o.trim||shirt);bodyGrad.addColorStop(.55,shirt);bodyGrad.addColorStop(1,o.shadow||'#334155');
    ctx.fillStyle=bodyGrad;ctx.beginPath();
    if(kind==='broad'){ctx.moveTo(-9,-16);ctx.quadraticCurveTo(-18,-16,-17,-7);ctx.lineTo(-13,12);ctx.quadraticCurveTo(0,18,13,12);ctx.lineTo(17,-7);ctx.quadraticCurveTo(17,-16,9,-16);}
    else if(kind==='slim'){ctx.moveTo(-7,-16);ctx.quadraticCurveTo(-13,-15,-12,-6);ctx.lineTo(-9,13);ctx.quadraticCurveTo(0,16,9,13);ctx.lineTo(12,-6);ctx.quadraticCurveTo(13,-15,7,-16);}
    else if(kind==='kid'){ctx.moveTo(-8,-15);ctx.quadraticCurveTo(-13,-15,-14,-7);ctx.lineTo(-11,13);ctx.quadraticCurveTo(0,16,11,13);ctx.lineTo(14,-7);ctx.quadraticCurveTo(13,-15,8,-15);}
    else{ctx.moveTo(-8,-16);ctx.quadraticCurveTo(-15,-15,-14,-6);ctx.lineTo(-11,12);ctx.quadraticCurveTo(0,16,11,12);ctx.lineTo(14,-6);ctx.quadraticCurveTo(15,-15,8,-16);}
    ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(42,35,40,.3)';ctx.lineWidth=1;ctx.stroke();
    // Individual garment construction.
    if(o.outfit==='overalls'){
      fillRound(-10, -7,20,20,4,o.outfitColor||'#2774c7');
      ctx.strokeStyle=o.outfitColor||'#2774c7';ctx.lineWidth=4;line(-8,-14,-7,-5);line(8,-14,7,-5);
      ctx.fillStyle='#f7c94b';ctx.fillRect(-8,-6,3,3);ctx.fillRect(5,-6,3,3);
      ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1;line(-6,2,6,2);
    }else if(o.outfit==='dress'||o.outfit==='kimono'){
      ctx.fillStyle=o.outfitColor||'#db2777';ctx.beginPath();ctx.moveTo(-9,-7);ctx.lineTo(9,-7);ctx.lineTo(16,17);ctx.quadraticCurveTo(0,21,-16,17);ctx.closePath();ctx.fill();
      if(o.outfit==='kimono'){ctx.fillStyle=o.trim||'#fff0d2';ctx.beginPath();ctx.moveTo(-5,-15);ctx.lineTo(0,-3);ctx.lineTo(5,-15);ctx.lineTo(2,-17);ctx.lineTo(0,-8);ctx.lineTo(-2,-17);ctx.fill();}
      ctx.strokeStyle='rgba(255,255,255,.72)';ctx.lineWidth=1.5;line(-10,1,10,1);
      if(o.pattern==='flowers'){for(const px of [-8,0,8]){ctx.fillStyle=o.trim||'#ffe7a8';ctx.beginPath();ctx.arc(px,10,2,0,Math.PI*2);ctx.fill();}}
    }else if(o.outfit==='jacket'){
      ctx.fillStyle=o.outfitColor||'#7c3aed';ctx.beginPath();ctx.moveTo(-10,-15);ctx.lineTo(0,-8);ctx.lineTo(10,-15);ctx.lineTo(13,15);ctx.lineTo(-13,15);ctx.closePath();ctx.fill();
      ctx.strokeStyle=o.trim||'#f8dfad';ctx.lineWidth=2;line(0,-8,0,14);line(-9,-9,-5,-3);line(9,-9,5,-3);
      if(o.badge){ctx.fillStyle=o.badge;ctx.beginPath();ctx.arc(6,3,2.2,0,Math.PI*2);ctx.fill();}
    }else if(o.outfit==='vest'){
      ctx.fillStyle=o.outfitColor||'#a16207';ctx.beginPath();ctx.moveTo(-10,-15);ctx.lineTo(0,-8);ctx.lineTo(10,-15);ctx.lineTo(12,14);ctx.lineTo(-12,14);ctx.closePath();ctx.fill();
      ctx.fillStyle=o.trim||'#fef3c7';ctx.beginPath();ctx.moveTo(-4,-13);ctx.lineTo(0,-7);ctx.lineTo(4,-13);ctx.lineTo(2,4);ctx.lineTo(-2,4);ctx.fill();
    }else if(o.outfit==='stripe'||o.outfit==='sailor'){
      ctx.strokeStyle=o.trim||'#fef3c7';ctx.lineWidth=2;
      for(let yy=-5;yy<=10;yy+=6)line(-11,yy,11,yy);
      if(o.outfit==='sailor'){ctx.fillStyle=o.trim||'#fff';ctx.beginPath();ctx.moveTo(-7,-15);ctx.lineTo(0,-7);ctx.lineTo(7,-15);ctx.lineTo(3,-17);ctx.lineTo(0,-11);ctx.lineTo(-3,-17);ctx.fill();}
    }else{
      ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.2;line(0,-8,0,12);
      if(o.pattern==='pockets'){fillRound(-10,1,6,6,1,'rgba(255,255,255,.25)');fillRound(4,1,6,6,1,'rgba(255,255,255,.25)');}
    }
    // Apron, sash, collar and jewelry sit on top of the clothing.
    if(o.apron){fillRound(-9,-5,18,21,3,'#fff5df');ctx.strokeStyle='#d9b77d';ctx.lineWidth=1;ctx.strokeRect(-8,-4,16,19);fillRound(-4,8,8,5,1,'#e8b86f');}
    if(o.sash){ctx.strokeStyle=o.sash;ctx.lineWidth=4;line(-11,-13,10,9);}
    if(o.necklace){ctx.strokeStyle=o.necklace;ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(0,-14,7,.1*Math.PI,.9*Math.PI);ctx.stroke();ctx.fillStyle=o.necklace;ctx.beginPath();ctx.arc(0,-7,2.1,0,Math.PI*2);ctx.fill();}
    if(o.tie){ctx.fillStyle=o.tie;ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(3,-10);ctx.lineTo(0,1);ctx.lineTo(-3,-10);ctx.closePath();ctx.fill();}
    ctx.restore();
    // Arms animate differently for walking, waving, fishing and idle gestures.
    const armSwing=walk>0?step*1.05:sway*.2;
    const pose=o.pose||'relaxed';
    const arm=(side)=>{const shoulder=side*10,angle=(side===-1?(o.armL??armSwing):(o.armR??-armSwing));
      let elbowX=shoulder+side*Math.sin(angle)*9,elbowY=-45+Math.cos(angle)*8;
      if(pose==='hip'&&side===1){elbowX=side*18;elbowY=-35;}
      if(pose==='wave'&&side===1){elbowX=side*15;elbowY=-59+Math.sin(t*5)*2;}
      if(pose==='hold'&&side===1){elbowX=side*14;elbowY=-37;}
      ctx.strokeStyle=shirt;ctx.lineWidth=kind==='kid'?7:8;line(shoulder,-49,elbowX,elbowY);
      ctx.strokeStyle=skin;ctx.lineWidth=5;line(elbowX,elbowY,elbowX+side*4,elbowY+7);
      ctx.fillStyle=skin;ctx.beginPath();ctx.arc(elbowX+side*4,elbowY+7,3,0,Math.PI*2);ctx.fill();
    };
    arm(-1);arm(1);
    // Head is intentionally oversized and individually shaped.
    ctx.save();ctx.translate(0,-79);ctx.rotate(walk>0?-step*.018:Math.sin(phase*1.1)*.012);ctx.scale(head,head);if(facing==='side'){ctx.translate(4,0);ctx.scale(.76,1);}ctx.translate(0,79);
    const shape=o.faceShape||'soft';
    const hw=o.headWidth||1, hh=o.headHeight||1;
    ctx.save();ctx.translate(0,-81);ctx.scale(hw,hh);ctx.translate(0,81);
    ctx.fillStyle=skin;ctx.beginPath();
    if(shape==='broad'){
      ctx.moveTo(-18,-99);ctx.bezierCurveTo(-27,-100,-25,-83,-22,-73);ctx.bezierCurveTo(-20,-62,-12,-56,0,-56);ctx.bezierCurveTo(12,-56,20,-62,22,-73);ctx.bezierCurveTo(25,-83,27,-100,18,-99);ctx.bezierCurveTo(9,-107,-9,-107,-18,-99);
    }else if(shape==='oval'){
      ctx.moveTo(-17,-99);ctx.bezierCurveTo(-23,-91,-21,-72,-15,-63);ctx.bezierCurveTo(-8,-53,8,-53,15,-63);ctx.bezierCurveTo(21,-72,23,-91,17,-99);ctx.bezierCurveTo(8,-107,-8,-107,-17,-99);
    }else if(shape==='square'){
      ctx.moveTo(-17,-101);ctx.bezierCurveTo(-25,-101,-25,-91,-23,-81);ctx.lineTo(-20,-69);ctx.quadraticCurveTo(-17,-57,0,-57);ctx.quadraticCurveTo(17,-57,20,-69);ctx.lineTo(23,-81);ctx.bezierCurveTo(25,-91,25,-101,17,-101);ctx.quadraticCurveTo(0,-107,-17,-101);
    }else if(shape==='heart'){
      ctx.moveTo(-19,-96);ctx.bezierCurveTo(-25,-105,-9,-109,0,-101);ctx.bezierCurveTo(9,-109,25,-105,19,-96);ctx.bezierCurveTo(23,-84,19,-68,10,-61);ctx.quadraticCurveTo(0,-54,-10,-61);ctx.bezierCurveTo(-19,-68,-23,-84,-19,-96);
    }else if(shape==='round'){
      ctx.moveTo(-19,-99);ctx.bezierCurveTo(-27,-93,-24,-72,-16,-63);ctx.bezierCurveTo(-8,-54,8,-54,16,-63);ctx.bezierCurveTo(24,-72,27,-93,19,-99);ctx.bezierCurveTo(9,-108,-9,-108,-19,-99);
    }else{
      ctx.moveTo(-19,-98);ctx.bezierCurveTo(-25,-92,-23,-73,-16,-64);ctx.bezierCurveTo(-8,-55,8,-55,16,-64);ctx.bezierCurveTo(23,-73,25,-92,19,-98);ctx.bezierCurveTo(9,-106,-9,-106,-19,-98);
    }
    ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(77,45,35,.48)';ctx.lineWidth=1.1;ctx.stroke();
    ctx.fillStyle=skin;ctx.beginPath();if(facing==='side'){ctx.ellipse(19,-79,3.4,4.5,0,0,Math.PI*2);}else{ctx.ellipse(-20,-79,4,5,0,0,Math.PI*2);ctx.ellipse(20,-79,4,5,0,0,Math.PI*2);}ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.16)';ctx.beginPath();ctx.ellipse(-8,-91,5,8,-.3,0,Math.PI*2);ctx.fill();
    ctx.restore();
    // Natural hair system: a continuous scalp cap first, then connected locks and strand detail.
    // Hair follows the head, with a light island breeze and extra sway while walking.
    const hairWind=Math.sin(phase*1.35+(o.seed||0))*.018 + Math.sin(phase*2.7)*.006;
    const hairStride=walk>0?Math.sin(walk*Math.PI*2)*.035:0;
    ctx.save();ctx.translate(0,-91);ctx.rotate(hairWind+hairStride);ctx.translate(0,91);
    const hs=o.hairStyle||'swept', hairBase=o.hair||'#2b1d14', hairHi=o.hairHighlight||'rgba(255,220,170,.28)';
    ctx.fillStyle=hairBase;
    const scalp=()=>{
      ctx.beginPath();ctx.moveTo(-20,-77);
      ctx.bezierCurveTo(-24,-88,-25,-99,-17,-105);
      ctx.bezierCurveTo(-10,-113,10,-113,18,-104);
      ctx.bezierCurveTo(25,-96,23,-86,19,-77);
      ctx.bezierCurveTo(15,-88,9,-92,2,-91);
      ctx.bezierCurveTo(-7,-90,-13,-84,-20,-77);ctx.closePath();ctx.fill();
    };
    const strand=(pts,width=1.25,alpha=hairHi)=>{
      ctx.save();ctx.strokeStyle=alpha;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(pts[0],pts[1]);ctx.bezierCurveTo(pts[2],pts[3],pts[4],pts[5],pts[6],pts[7]);ctx.stroke();ctx.restore();
    };
    const waveLock=(side,x,drop,amp=3)=>{
      ctx.beginPath();ctx.moveTo(side*17,-95);
      ctx.bezierCurveTo(side*(24+amp),-86,side*(13-amp),-78,side*(20+amp),-68);
      ctx.bezierCurveTo(side*(25+amp),-59,side*(13-amp),-52,side*x,-47+drop);
      ctx.quadraticCurveTo(side*(x+3),-42+drop,side*(x+1),-38+drop);
      ctx.bezierCurveTo(side*(x-6),-45+drop,side*(x+7),-55,side*(x-1),-63);
      ctx.bezierCurveTo(side*(x-8),-74,side*(x+8),-82,side*17,-95);ctx.closePath();ctx.fill();
      strand([side*18,-88,side*22,-79,side*(x+2),-65,side*(x+1),-49+drop],1.1);
    };
    if(hs==='bald'){
      // Smooth scalp stays visible; only natural temple wisps and sideburns remain.
      ctx.fillStyle=hairBase;ctx.beginPath();
      ctx.ellipse(-18,-82,3.2,8,-.1,0,Math.PI*2);ctx.ellipse(18,-82,3.2,8,.1,0,Math.PI*2);ctx.fill();
      strand([-19,-85,-17,-80,-18,-76,-18,-73],1.2);
    }else{
      if(['longWavy','longStraight','longCurly','braids','locs'].includes(hs)){
        ctx.fillStyle=hairBase;
        if(hs==='longStraight'){
          ctx.beginPath();ctx.moveTo(-19,-95);ctx.quadraticCurveTo(-25,-82,-20,-66);ctx.lineTo(-17,-42);ctx.quadraticCurveTo(-12,-38,-10,-45);ctx.lineTo(-12,-76);ctx.lineTo(12,-76);ctx.lineTo(10,-45);ctx.quadraticCurveTo(13,-38,18,-43);ctx.lineTo(21,-67);ctx.quadraticCurveTo(25,-85,18,-97);ctx.fill();
        }else if(hs==='longCurly'){
          for(const side of [-1,1]){for(let j=0;j<6;j++){const yy=-88+j*8;ctx.beginPath();ctx.arc(side*(18+(j%2)*2),yy,5.1,0,Math.PI*2);ctx.fill();}}
        }else if(hs==='braids'||hs==='locs'){
          for(const side of [-1,1]){
            ctx.beginPath();ctx.moveTo(side*15,-94);ctx.bezierCurveTo(side*25,-82,side*12,-72,side*20,-61);ctx.bezierCurveTo(side*25,-51,side*15,-43,side*18,-35);ctx.lineWidth=hs==='locs'?6:4.8;ctx.strokeStyle=hairBase;ctx.lineCap='round';ctx.stroke();
            for(let j=0;j<5;j++){const yy=-83+j*9;ctx.beginPath();ctx.ellipse(side*(19+(j%2)*2),yy,3.4,4.8,side*.15,0,Math.PI*2);ctx.fill();}
            if(hs==='braids'){ctx.fillStyle=o.braidTie||'#e5b95d';ctx.beginPath();ctx.arc(side*18,-37,2.8,0,Math.PI*2);ctx.fill();ctx.fillStyle=hairBase;}
          }
        }else{waveLock(-1,17,0,4);waveLock(1,17,0,4);}
      }
      scalp();
      if(hs==='afro'||hs==='coily'||hs==='shortCurly'||hs==='curly'){
        const count=hs==='afro'?25:hs==='coily'?22:hs==='shortCurly'?15:18;
        const radius=hs==='afro'?22:hs==='shortCurly'?18:20;
        for(let i=0;i<count;i++){const a=Math.PI+(i/(count-1))*Math.PI;const xx=Math.cos(a)*radius,yy=-96+Math.sin(a)*(hs==='afro'?13:10);ctx.beginPath();ctx.arc(xx,yy,hs==='afro'?5.3:4.2,0,Math.PI*2);ctx.fill();}
        ctx.beginPath();ctx.ellipse(0,-101,hs==='afro'?22:19,hs==='afro'?13:10,0,Math.PI,Math.PI*2);ctx.fill();
      }else if(hs==='longWavy'){
        waveLock(-1,18,0,4);waveLock(1,18,0,4);
        strand([-11,-105,-3,-110,7,-106,12,-101],1.4);
      }else if(hs==='longStraight'){
        strand([-14,-104,-6,-108,6,-108,14,-102],1.3);
        strand([-18,-85,-20,-70,-17,-56,-17,-44],1.1);
        strand([18,-85,20,-70,17,-56,17,-44],1.1);
      }else if(hs==='bun'){
        ctx.beginPath();ctx.ellipse(12,-109,9,8,.2,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.moveTo(-19,-88);ctx.quadraticCurveTo(-24,-78,-19,-66);ctx.quadraticCurveTo(-14,-63,-13,-72);ctx.lineTo(-14,-91);ctx.fill();
        strand([-8,-105,-2,-109,6,-108,11,-105],1.2);
        ctx.fillStyle=o.bow||'#d9a441';ctx.beginPath();ctx.arc(12,-109,3,0,Math.PI*2);ctx.fill();ctx.fillStyle=hairBase;
      }else if(hs==='bob'){
        ctx.beginPath();ctx.moveTo(-19,-91);ctx.quadraticCurveTo(-25,-78,-20,-67);ctx.quadraticCurveTo(-16,-62,-13,-72);ctx.lineTo(-13,-90);ctx.moveTo(19,-91);ctx.quadraticCurveTo(25,-78,20,-67);ctx.quadraticCurveTo(16,-62,13,-72);ctx.lineTo(13,-90);ctx.fill();
        strand([-13,-104,-4,-108,6,-106,13,-101],1.2);
      }else if(hs==='short'||hs==='shortStraight'||hs==='sidepart'||hs==='swept'||hs==='messy'||hs==='undercut'){
        if(hs==='undercut'){ctx.fillRect(-20,-91,5,14);}
        ctx.beginPath();
        if(hs==='messy'){ctx.moveTo(-19,-94);ctx.lineTo(-18,-108);ctx.lineTo(-8,-103);ctx.lineTo(-2,-112);ctx.lineTo(5,-104);ctx.lineTo(15,-108);ctx.lineTo(19,-92);ctx.quadraticCurveTo(8,-98,0,-91);ctx.quadraticCurveTo(-10,-86,-19,-94);}
        else if(hs==='sidepart'){ctx.moveTo(-19,-92);ctx.quadraticCurveTo(-20,-108,-5,-109);ctx.quadraticCurveTo(10,-112,19,-98);ctx.quadraticCurveTo(8,-102,1,-98);ctx.quadraticCurveTo(-8,-94,-19,-92);}
        else{ctx.moveTo(-19,-92);ctx.quadraticCurveTo(-20,-108,-5,-109);ctx.quadraticCurveTo(10,-111,19,-98);ctx.quadraticCurveTo(8,-96,0,-94);ctx.quadraticCurveTo(-10,-91,-19,-92);}
        ctx.closePath();ctx.fill();
        strand([-13,-103,-6,-108,4,-107,11,-102],1.2);
      }
      // Fine flyaways and layered highlights soften the silhouette and add movement.
      const lockWave=Math.sin(phase*1.8+(o.seed||0))*1.35;
      if(['longWavy','longStraight','longCurly','braids','locs','bob'].includes(hs)){
        ctx.save();ctx.translate(-18,-74);ctx.rotate(lockWave*.012);ctx.strokeStyle=hairBase;ctx.lineWidth=hs==='braids'||hs==='locs'?2.2:3.1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-16);ctx.bezierCurveTo(-5,-7,3,1,-1,12);ctx.stroke();ctx.restore();
        ctx.save();ctx.translate(18,-74);ctx.rotate(-lockWave*.012);ctx.strokeStyle=hairBase;ctx.lineWidth=hs==='braids'||hs==='locs'?2.2:3.1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,-16);ctx.bezierCurveTo(5,-7,-3,1,1,12);ctx.stroke();ctx.restore();
      }
      ctx.save();ctx.globalAlpha=.7;ctx.strokeStyle=hairHi;ctx.lineWidth=.85;ctx.lineCap='round';
      if(['afro','coily','shortCurly','curly'].includes(hs)){for(let q=0;q<5;q++){const xx=-13+q*6;ctx.beginPath();ctx.arc(xx,-102-(q%2)*2,2.5,Math.PI*1.1,Math.PI*1.85);ctx.stroke();}}
      else{ctx.beginPath();ctx.moveTo(-13,-103);ctx.quadraticCurveTo(-4,-111,7,-106);ctx.stroke();ctx.beginPath();ctx.moveTo(-19,-84);ctx.quadraticCurveTo(-21,-72,-17,-59);ctx.stroke();ctx.beginPath();ctx.moveTo(19,-84);ctx.quadraticCurveTo(21,-72,17,-59);ctx.stroke();}
      ctx.restore();
      // Soft edge wisps and highlights prevent the hard helmet/wig outline.
      ctx.strokeStyle=hairHi;ctx.lineWidth=1.15;ctx.lineCap='round';
      if(!['afro','coily','shortCurly','curly'].includes(hs)){ctx.beginPath();ctx.moveTo(-15,-99);ctx.quadraticCurveTo(-7,-108,3,-106);ctx.stroke();}
    }
    if(o.hairAccessory){ctx.fillStyle=o.hairAccessory;ctx.beginPath();ctx.arc(-12,-99,3.5,0,Math.PI*2);ctx.arc(-7,-102,3,0,Math.PI*2);ctx.fill();}
    if(o.hat){ctx.fillStyle=o.hatColor||'#d7aa65';ctx.beginPath();ctx.ellipse(0,-101,23,5,0,0,Math.PI*2);ctx.fill();G.rr(ctx,-13,-114,26,14,5);ctx.fill();ctx.fillStyle=o.hatBand||'#f8e7bd';ctx.fillRect(-12,-105,24,3);}
    if(o.chefHat){fillRound(-12,-102,24,9,3,'#fff');ctx.beginPath();ctx.arc(-7,-102,7,0,Math.PI*2);ctx.arc(7,-102,7,0,Math.PI*2);ctx.arc(0,-108,8,0,Math.PI*2);ctx.fill();}
    ctx.restore(); // end independently animated hair group
    if(o.glasses){ctx.strokeStyle=o.glassesColor||'#344054';ctx.lineWidth=1.25;if(facing==='side'){ctx.beginPath();ctx.ellipse(7,-79,7.2,5.8,0,0,Math.PI*2);ctx.stroke();}else{G.rr(ctx,-14,-83,12,9,3);ctx.stroke();G.rr(ctx,2,-83,12,9,3);ctx.stroke();line(-2,-79,2,-79);}}
    // Truly different eye construction for every character, including lids and iris proportions.
    const style=o.eyeStyle||'soft', eyeY=style==='sleepy'?-78:-79;
    const blink=Math.pow(Math.max(0,Math.sin(phase*1.73+(o.seed||0)*2.1)),34);
    const iris=o.eyeColor||'#493047', gaze=Math.sin(phase*.7+(o.seed||0))*.8;
    const drawEye=(cx,which)=>{
      const side=which;
      ctx.save();ctx.translate(cx,eyeY);ctx.scale(1,Math.max(.09,1-blink*.94));
      ctx.fillStyle='#fffaf1';ctx.beginPath();
      if(style==='round'){ctx.ellipse(0,0,6.2,7.6,0,0,Math.PI*2);}
      else if(style==='droopy'||style==='sleepy'){ctx.ellipse(0,1,6.2,4.9,side*.08,0,Math.PI*2);}
      else if(style==='narrow'){ctx.moveTo(-6.5,0);ctx.quadraticCurveTo(0,-4.8,6.5,0);ctx.quadraticCurveTo(0,3.8,-6.5,0);}
      else if(style==='cat'){ctx.moveTo(-6,0);ctx.quadraticCurveTo(-1,-6,5,0);ctx.quadraticCurveTo(0,5,-6,0);ctx.lineTo(-9,-2);ctx.closePath();}
      else if(style==='monolid'){ctx.ellipse(0,0,6.2,4.2,0,0,Math.PI*2);}
      else if(style==='sparkle'){ctx.ellipse(0,0,5.5,6.7,0,0,Math.PI*2);}
      else{ctx.moveTo(-6,0);ctx.quadraticCurveTo(0,-5.2,6,0);ctx.quadraticCurveTo(0,5.2,-6,0);}
      ctx.fill();
      const irisY=style==='droopy'||style==='sleepy'?1.5:0;
      const irisGrad=ctx.createRadialGradient(gaze*.55-1,irisY-1,0,gaze*.55,irisY,style==='round'?5:4.3);
      irisGrad.addColorStop(0,'#fff0c7');irisGrad.addColorStop(.22,iris);irisGrad.addColorStop(1,'#342c36');
      ctx.fillStyle=irisGrad;ctx.beginPath();ctx.ellipse(gaze*.55,irisY,style==='round'?4:style==='monolid'?3.9:3.3,style==='round'?5:3.8,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(34,30,39,.42)';ctx.lineWidth=.65;ctx.stroke();
      ctx.fillStyle='#171827';ctx.beginPath();ctx.arc(gaze*.55,irisY+.8,1.8,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-1.25,-2.1,1.55,0,Math.PI*2);ctx.arc(1.9,1.1,.72,0,Math.PI*2);ctx.fill();
      // Soft upper lash line gives the eyes a finished, expressive chibi shape.
      ctx.strokeStyle=hair;ctx.lineWidth=style==='round'?1.05:1.35;ctx.lineCap='round';ctx.beginPath();
      if(style==='droopy'||style==='sleepy'){ctx.moveTo(-5.5,-.5);ctx.quadraticCurveTo(0,-3.8,5.5,-.5);}
      else{ctx.moveTo(-5.5,.2);ctx.quadraticCurveTo(0,-5.5,5.5,.2);}
      ctx.stroke();
      if(style==='cat'||style==='sparkle'){ctx.beginPath();ctx.moveTo(4.5,-2.2);ctx.lineTo(7,-5);ctx.stroke();}
      if(style==='monolid'||style==='droopy'||style==='sleepy'){ctx.strokeStyle=hair;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-5,-1.5);ctx.quadraticCurveTo(0,-4,5,-1.5);ctx.stroke();}
      if(style==='cat'){ctx.strokeStyle=hair;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(4,-1);ctx.lineTo(8,-4);ctx.stroke();}
      ctx.restore();
    };
    // Direction-aware faces: a true side profile or back view while walking.
    if(true){
      if(facing==='side'){
        // Three-quarter profile: retain a smaller far eye so the face reads as turned,
        // not as a single oversized eye. Keep features compact and avoid stray strokes.
        ctx.save();
        ctx.translate(3,-79);
        ctx.scale(.82,.9);
        ctx.translate(-3,79);
        ctx.save();
        ctx.translate(-4,-79);
        ctx.scale(.48,.68);
        ctx.translate(4,79);
        drawEye(-4,-1);
        ctx.restore();
        drawEye(7,1);
        ctx.strokeStyle=o.browColor||hair;
        ctx.lineWidth=1.25;
        if(o.mood==='angry') line(3,-88,10,-87);
        else if(o.mood==='sad'||o.mood==='worried') line(3,-88,10,-89);
        else line(3,-89,10,-89.5);
        // A small, softly curved nose and a single clean mouth line.
        ctx.strokeStyle='rgba(115,70,58,.72)';
        ctx.lineWidth=1.15;
        ctx.beginPath();
        ctx.moveTo(13,-76);
        ctx.quadraticCurveTo(17,-73,14,-70);
        ctx.stroke();
        ctx.strokeStyle='#984d55';
        ctx.lineWidth=1.35;
        ctx.beginPath();
        ctx.moveTo(8,-64);
        ctx.quadraticCurveTo(12,-62,15,-64);
        ctx.stroke();
        ctx.fillStyle='rgba(244,114,182,.18)';
        ctx.beginPath();
        ctx.ellipse(10,-70,2.6,1.7,0,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
      }else{
        if(style==='smile'){ctx.strokeStyle=hair;ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(-13,-78);ctx.quadraticCurveTo(-7,-72,-1,-78);ctx.moveTo(1,-78);ctx.quadraticCurveTo(7,-72,13,-78);ctx.stroke();}
        else{drawEye(-7,-1);drawEye(7,1);}
        ctx.strokeStyle=o.browColor||hair;ctx.lineWidth=style==='droopy'?2.8:2.1;
        if(o.mood==='angry'){line(-13,-89,-5,-86);line(13,-89,5,-86);}
        else if(o.mood==='sad'||o.mood==='worried'){line(-13,-87,-5,-90);line(13,-90,5,-87);}
        else if(o.mood==='excited'||o.mood==='joy'){line(-13,-91,-5,-94);line(13,-94,5,-91);}
        else if(style==='droopy'||style==='sleepy'){line(-12,-86,-5,-87);line(12,-87,5,-86);}
        else{line(-12,-89,-5,-90);line(12,-89,5,-90);}
        ctx.fillStyle='rgba(244,114,182,.3)';ctx.beginPath();ctx.ellipse(-14,-70,4,2.4,0,0,Math.PI*2);ctx.ellipse(14,-70,4,2.4,0,0,Math.PI*2);ctx.fill();
      }
      if(o.freckles){ctx.fillStyle='rgba(70,42,32,.75)';for(const side of (facing==='side'?[1]:[-1,1]))for(let j=0;j<4;j++){ctx.beginPath();ctx.arc(side*(10+(j%2)*2),-73+Math.floor(j/2)*3,.8,0,Math.PI*2);ctx.fill();}}
      if(o.beard){ctx.fillStyle=hair;ctx.beginPath();ctx.moveTo(facing==='side'?5:-12,-67);ctx.quadraticCurveTo(facing==='side'?12:0,-53,facing==='side'?18:12,-67);ctx.lineTo(8,-60);ctx.quadraticCurveTo(0,-55,-8,-60);ctx.closePath();ctx.fill();}
      if(facing!=='side'){
        ctx.fillStyle='#984d55';ctx.strokeStyle='#984d55';ctx.lineWidth=1.7;const mouth=o.mouthStyle;
        if(mouth==='grin'){ctx.beginPath();ctx.ellipse(0,-64,5.5,4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff4e8';ctx.fillRect(-3.5,-67,7,1.7);}
        else if(mouth==='pout'){ctx.beginPath();ctx.ellipse(0,-64,2.8,3.5,0,0,Math.PI*2);ctx.fill();}
        else if(mouth==='neutral'){line(-4,-63,4,-63);}
        else if(mouth==='cat'){ctx.beginPath();ctx.moveTo(-5,-65);ctx.quadraticCurveTo(-2,-60,0,-64);ctx.quadraticCurveTo(2,-60,5,-65);ctx.stroke();}
        else if(mouth==='smile'){ctx.beginPath();ctx.moveTo(-4,-65);ctx.quadraticCurveTo(0,-60,4,-65);ctx.stroke();}
        else if(o.mood==='shock'){ctx.beginPath();ctx.ellipse(0,-63,2.5,3.5,0,0,Math.PI*2);ctx.fill();}
        else if(o.mood==='sad'||o.mood==='worried'){ctx.beginPath();ctx.arc(0,-62,4,1.1*Math.PI,1.9*Math.PI);ctx.stroke();}
        else if(o.mood==='sleep'||o.mood==='tired'){line(-2,-63,2,-63);}
        else if(o.mood==='excited'||o.mood==='joy'||o.mood==='love'){ctx.beginPath();ctx.ellipse(0,-64,5,3.3,0,0,Math.PI*2);ctx.fill();}
        else{ctx.beginPath();ctx.moveTo(-4,-65);ctx.quadraticCurveTo(0,-60,4,-65);ctx.stroke();}
      }
      if(o.mood==='love'&&facing!=='side'){ctx.fillStyle='#fb7185';ctx.font='7px sans-serif';ctx.fillText('♥',-17,-91);ctx.fillText('♥',11,-91);}
      if(o.mood==='excited'&&facing!=='side'){ctx.strokeStyle='#fbbf24';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-21,-92);ctx.lineTo(-25,-97);ctx.moveTo(21,-92);ctx.lineTo(25,-97);ctx.stroke();}
      if(o.earrings){ctx.fillStyle=o.earrings;ctx.beginPath();ctx.arc(facing==='side'?20:-20,-72,2.2,0,Math.PI*2);ctx.fill();}
    }
    ctx.restore();ctx.restore();
  };
  G.playerLook=(extra={})=>{const p=(G.state&&G.state.player)||G.draftPlayer||{gender:'male'};const color=p.outfitColor||(p.gender==='female'?'#ec4899':'#3b82f6');return Object.assign({gender:p.gender,skin:p.skin,hair:p.hair,shirt:color,pants:p.pantsColor||'#40516a',outfit:p.outfit||'casual',outfitColor:color,build:'classic',hairStyle:p.hairStyle||'swept',faceShape:p.faceShape||'round',eyeStyle:p.eyeStyle||'soft',eyeColor:p.eyeColor||'#493047',mouthStyle:p.mouthStyle||'smile'},extra);};
})();