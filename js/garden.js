/* Lucky Castaway - island garden editor and decoration placement */
(function(){
  const G=window.G,D=G.DATA;
  const Garden=G.Garden={
    editing:false,placingId:null,drag:null,preview:null,
    actions(){
      const a=[{icon:this.editing?'✅':'🧰',label:this.editing?'Finish Editing':'Edit Island',f:()=>this.toggle()},
        {icon:'🛍️',label:'Decoration Shop',f:()=>G.ui.islandDecorShop()}];
      if(this.placingId)a.push({icon:'✖️',label:'Cancel Placement',f:()=>this.cancelPlace()});
      return a;
    },
    toggle(){this.editing=!this.editing;this.drag=null;this.preview=null;G.Farm.editor.drag=null;G.Farm.editor.preview=null;G.ui.refresh();G.save();G.ui.toast(this.editing?'Hold and drag plots, trees, buildings, pens and decorations.':'Island layout saved!');},
    beginPlace(id){this.editing=true;this.placingId=id;this.drag=null;this.preview=null;G.ui.close();G.ui.refresh();G.ui.toast('Press and hold, then drag onto open land to place your '+(D.islandDecor.find(x=>x.id===id)||{}).name+'.');},
    cancelPlace(){this.placingId=null;this.drag=null;this.preview=null;G.ui.refresh();G.save();},
    tileAt(sx,sy){const w=G.Farm.toWorld(sx,sy);return G.Farm.worldTile(w.x,w.y);},
    pointerDown(sx,sy){
      if(!this.editing)return false;
      const items=G.state.islandDecorations;let hit=-1;
      for(let n=items.length-1;n>=0;n--){
        const wx=(items[n].i-items[n].j)*32,wy=(items[n].i+items[n].j-8)*16,p=G.Farm.toScreen(wx,wy);
        if(Math.hypot(sx-p.x,sy-(p.y-10*G.Farm.cam.zoom))<22*G.Farm.cam.zoom+10){hit=n;break;}
      }
      if(this.placingId){this.drag={type:'new',id:this.placingId,index:-1};this.preview=this.tileAt(sx,sy);return true;}
      if(hit>=0){this.drag={type:'move',index:hit};this.preview=this.tileAt(sx,sy);return true;}
      this.drag={type:'world'};G.Farm.editorDown(sx,sy);this.preview=this.tileAt(sx,sy);return true;
    },
    pointerMove(sx,sy,moved){if(!this.editing)return;if(this.drag&&this.drag.type==='world'){G.Farm.editorMove(sx,sy);return;}if(this.drag)this.preview=this.tileAt(sx,sy);},
    pointerUp(sx,sy,moved){
      if(!this.editing||!this.drag)return;
      const drag=this.drag;this.drag=null;const tile=this.tileAt(sx,sy);
      if(drag.type==='world'){G.Farm.editorUp(sx,sy,moved);this.preview=null;return;}
      if(drag.type==='empty'){this.preview=null;return;}
      if(drag.type==='move'&&!moved){this.preview=null;G.ui.decorItemMenu(drag.index);return;}
      if(drag.type==='new'||drag.type==='move'){
        const ignore=drag.type==='move'?drag.index:-1;
        if(G.Farm.canPlaceDecoration(tile.i,tile.j,ignore)){
          if(drag.type==='new'){
            const inv=G.state.decorInventory;
            if((inv[drag.id]||0)>0){inv[drag.id]--;G.state.islandDecorations.push({id:drag.id,i:tile.i,j:tile.j});this.placingId=null;G.sfx('coin');G.fx.sparkle(sx,sy,10);G.ui.toast('Decoration placed! ✨');}
          }else{G.state.islandDecorations[drag.index].i=tile.i;G.state.islandDecorations[drag.index].j=tile.j;G.sfx('tap');G.ui.toast('Moved!');}
          G.save();G.ui.refresh();
        }else G.ui.toast('Choose an open patch of grass or sand, away from buildings and plots.');
      }
      this.preview=null;
    },
    tap(sx,sy){
      const items=G.state.islandDecorations;
      for(let n=items.length-1;n>=0;n--){
        const p=G.Farm.toScreen((items[n].i-items[n].j)*32,(items[n].i+items[n].j-8)*16);
        if(Math.hypot(sx-p.x,sy-(p.y-10*G.Farm.cam.zoom))<24*G.Farm.cam.zoom+8){G.ui.decorItemMenu(n);return;}
      }
    },
    buy(id){
      const item=D.islandDecor.find(x=>x.id===id);if(!item)return;
      if(G.state.level<item.level)return G.ui.toast(item.name+' unlocks at level '+item.level+'.');
      if(!G.spendCoins(item.cost))return;
      G.state.decorInventory[id]=(G.state.decorInventory[id]||0)+1;G.track('buy','islandDecor',1);G.save();this.beginPlace(id);
    },
    pickup(index){
      const item=G.state.islandDecorations[index];if(!item)return;
      G.state.decorInventory[item.id]=(G.state.decorInventory[item.id]||0)+1;
      G.state.islandDecorations.splice(index,1);G.save();G.ui.refresh();G.ui.toast('Returned to decoration storage.');
    },
    drawItem(ctx,item,index,z,t){
      const def=D.islandDecor.find(x=>x.id===item.id);if(!def)return;
      const p=G.Farm.toScreen((item.i-item.j)*32,(item.i+item.j-8)*16);
      ctx.save();ctx.fillStyle='rgba(30,48,29,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+4*z,def.id.includes('Tree')?22*z:15*z,def.id.includes('Tree')?8*z:5*z,0,0,Math.PI*2);ctx.fill();
      const id=item.id, top=p.y-8*z;
      if(id==='frangipaniTree'||id==='hibiscusTree'){
        const tall=id==='hibiscusTree'?1.18:1, canopy=id==='hibiscusTree'?'#3e8750':'#4b9655';
        ctx.save();ctx.translate(p.x,top);ctx.scale(z*tall,z*tall);
        const trunk=ctx.createLinearGradient(-4,0,5,0);trunk.addColorStop(0,'#75452c');trunk.addColorStop(.5,'#b77a45');trunk.addColorStop(1,'#68402b');
        ctx.fillStyle=trunk;ctx.beginPath();ctx.moveTo(-4,7);ctx.quadraticCurveTo(-1,-10,-2,-31);ctx.quadraticCurveTo(2,-37,5,-30);ctx.lineTo(5,7);ctx.closePath();ctx.fill();
        ctx.strokeStyle='rgba(255,220,165,.42)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-1,-4);ctx.quadraticCurveTo(2,-17,1,-29);ctx.stroke();
        const blobs=[[-13,-34,15], [7,-39,17],[-3,-51,15],[-21,-45,11],[19,-29,12]];
        blobs.forEach(([x,y,r],n)=>{const leaf=ctx.createRadialGradient(x-r*.35,y-r*.5,1,x,y,r*1.25);leaf.addColorStop(0,n%2?'#a6d47b':'#b5dc87');leaf.addColorStop(.55,canopy);leaf.addColorStop(1,'#28633f');ctx.fillStyle=leaf;ctx.beginPath();ctx.ellipse(x,y,r,r*.72,(n-2)*.12,0,Math.PI*2);ctx.fill();});
        const bloom=id==='hibiscusTree'?'#f18ba9':'#fff0d1';
        for(let f=0;f<5;f++){const x=[-15,8,0,18,-7][f],y=[-42,-47,-57,-31,-30][f];ctx.fillStyle=bloom;for(let pet=0;pet<5;pet++){const a=pet*Math.PI*2/5;ctx.beginPath();ctx.ellipse(x+Math.cos(a)*3.4,y+Math.sin(a)*3.1,3.2,2.2,a,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#e7b54b';ctx.beginPath();ctx.arc(x,y,1.7,0,Math.PI*2);ctx.fill();}
        ctx.restore();
      }else if(id==='bench'||id==='stoneBench'){
        ctx.save();ctx.translate(p.x,top);
        const stone=id==='stoneBench',wood=ctx.createLinearGradient(0,-17,0,8);wood.addColorStop(0,stone?'#c7c7ad':'#dca56a');wood.addColorStop(1,stone?'#777f70':'#87512f');
        ctx.fillStyle=wood;G.rr(ctx,-18,-13,36,8,3);ctx.fill();G.rr(ctx,-18,-22,36,7,3);ctx.fill();
        ctx.fillStyle=stone?'#657366':'#74472b';G.rr(ctx,-18,-29,36,8,3);ctx.fill();
        ctx.fillStyle=stone?'#aab49b':'#edc18a';G.rr(ctx,-16,-28,32,4,2);ctx.fill();
        ctx.fillStyle=stone?'#657366':'#8a5836';ctx.fillRect(-14,-5,4,12);ctx.fillRect(10,-5,4,12);
        ctx.strokeStyle='rgba(255,238,201,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-14,-19);ctx.lineTo(14,-19);ctx.stroke();ctx.restore();
      }else if(id==='flowerbed'||id==='hibiscus'||id==='bougainvillea'||id==='floweringBush'){
        ctx.save();ctx.translate(p.x,top);
        ctx.fillStyle='#6c4931';G.rr(ctx,-17,-3,34,9,5);ctx.fill();
        for(let n=0;n<7;n++){const x=(n%4-1.5)*7,y=-8-Math.floor(n/4)*7,r=5+(n%3);ctx.fillStyle=['#3f8b4e','#579d56','#75ad5a'][n%3];ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
        for(let n=0;n<5;n++){const x=(n%3-1)*9,y=-12-Math.floor(n/3)*8;const color=id==='bougainvillea'?'#e77eae':id==='hibiscus'?'#ef7894':n%2?'#f8d77f':'#f5a8bd';ctx.fillStyle=color;for(let pet=0;pet<5;pet++){const a=pet*Math.PI*2/5;ctx.beginPath();ctx.ellipse(x+Math.cos(a)*2.8,y+Math.sin(a)*2.8,2.8,1.9,a,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#e8b94e';ctx.beginPath();ctx.arc(x,y,1.1,0,Math.PI*2);ctx.fill();}
        ctx.restore();
      }else if(id==='wildGrass'){
        ctx.save();ctx.translate(p.x,top);for(let n=0;n<11;n++){const x=(n-5)*2.4,lean=Math.sin(t*1.1+n)*2.5;ctx.strokeStyle=n%2?'#4e9252':'#85b76b';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x,5);ctx.quadraticCurveTo(x-lean,-5,x+lean,-13-(n%3)*2);ctx.stroke();}ctx.restore();
      }else{
        G.drawEmoji(ctx,def.icon,p.x,top,def.size*z,{alpha:1});
      }
      if(this.editing&&this.drag&&this.drag.type==='move'&&this.drag.index===index){ctx.strokeStyle='#fff2a8';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y-8*z,20*z,18*z,0,0,Math.PI*2);ctx.stroke();}
      ctx.restore();
    },
    drawOverlay(ctx,z){
      if(!this.editing)return;
      if(this.preview){
        const p=G.Farm.toScreen((this.preview.i-this.preview.j)*32,(this.preview.i+this.preview.j-8)*16);
        const ok=G.Farm.canPlaceDecoration(this.preview.i,this.preview.j,this.drag&&this.drag.type==='move'?this.drag.index:-1);
        ctx.save();ctx.globalAlpha=.8;ctx.strokeStyle=ok?'#dcfce7':'#fecaca';ctx.fillStyle=ok?'rgba(74,222,128,.15)':'rgba(248,113,113,.16)';ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(p.x,p.y,18*z,10*z,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
      }
      G.outlinedText(ctx,this.placingId?'Drag to place decoration':'EDIT MODE · Hold + drag island objects',G.main.w/2,118,13,'#fff');
      G.Farm.editorDraw(ctx,z);
    }
  };
})();