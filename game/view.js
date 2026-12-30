import {visibleToUser,live} from './perspective.js';
import {visionMap,sightField} from './vision.js';
import {bearings,identity,clock} from './scene.js';
import {hearingMap} from './hearing.js';
import {zones} from './rooms.js';
import {drawTerrain,character,colors,mini} from './art.js';
import {local,SIZE,nodes,playerOf,tile,key,inBounds} from './world.js';
export function viewport(board,get,tap,placing=()=>false,preview=()=>null){
  const ctx=board.getContext('2d',{alpha:false}), small=document.querySelector('#mini canvas');
  const miniCtx=small.getContext('2d');
  let hits=[];
  let cx=32.5,cy=32.5,zoom=1,z=32,left=0,top=0,drag=null,hover=null,pointer=null,building=false,ticket;
  function center(onPlayer=true){
    const p=playerOf(get());
    if(p.node!==get().node)onPlayer=false;
    cx=onPlayer?p.x+.5:32.5;cy=onPlayer?p.y+.5:32.5;draw();
  }
  function reset(){
    zoom=1;
    center();
  }
  function scale(factor){
    zoom=Math.max(.17,Math.min(3,zoom*factor));
    if(Math.abs(zoom-1)<.01)zoom=1;
    draw();
  }
  function cell(e){
    const box=board.getBoundingClientRect();
    return {x:Math.floor((e.clientX-box.left-left)/z),y:Math.floor((e.clientY-box.top-top)/z)};
  }
  function draw(){
    const s=get(),w=board.clientWidth,h=board.clientHeight;
    if(!w||!h)return;
    const d=Math.min(window.devicePixelRatio||1,2);
    if(board.width!==Math.round(w*d)||board.height!==Math.round(h*d)){
      board.width=Math.round(w*d);board.height=Math.round(h*d);
    }
    ctx.setTransform(d,0,0,d,0,0);ctx.imageSmoothingEnabled=false;
    z=Math.max(4,Math.round(zoom*Math.max(Math.min(24,w/16,h/15),Math.min(w/23,h/17))));
    cx=Math.max(0,Math.min(SIZE,cx));cy=Math.max(0,Math.min(SIZE,cy));
    left=Math.round(w/2-cx*z);top=Math.round(h/2-cy*z);
    // Zooming or re-centering can move another tile beneath a stationary mouse.
    if(pointer)hover=cell(pointer);
    ctx.fillStyle='#141519';ctx.fillRect(0,0,w,h);
    const draft=building?preview(hover):null;
    const lights=[],sight=live(s)?sightField(s,playerOf(s)):null;
    // Joins and contact shadows must not expose items outside Live vision.
    const lookup=sight?((world,x,y,node)=>inBounds(x,y)&&sight[key(x,y)]?tile(world,x,y,node):null):
      draft&&!draft.error?draft.lookup:tile;
    for(let ix=Math.floor(-left/z);ix<(w-left)/z;ix++){
      const shift=Math.floor(ix/SIZE),n=s.node+shift;
      if(shift&&(sight||!s.options.neighbors||Math.abs(shift)>1||!nodes(s)[n]))continue;
      for(let y=Math.max(0,Math.floor(-top/z));y<Math.min(SIZE,(h-top)/z);y++){
        if(sight&&!sight[y*SIZE+ix])continue;
        drawTerrain(ctx,s,ix-shift*SIZE,y,n,left+ix*z,top+y*z,z,lights,lookup);
      }
    }
    const light=clock(s).period;
    ctx.fillStyle=({Dawn:'#e7946b22',Morning:'#e6cf9310',Afternoon:'#4a393610',Evening:'#130e1a38',Night:'#0c153c68'})[light];
    ctx.fillRect(0,0,w,h);
    if(z>=10){
      for(const [x,y,r] of lights){
        const g=ctx.createRadialGradient(x,y,0,x,y,r*z);
        g.addColorStop(0,'#ffb34069');g.addColorStop(.45,'#ff8c282d');g.addColorStop(1,'#ff921c00');
        ctx.fillStyle=g;ctx.fillRect(x-r*z,y-r*z,r*z*2,r*z*2);
      }
    }
    ctx.fillStyle='#13141ac9';ctx.fillRect(0,0,Math.max(0,left),h);
    ctx.fillRect(left+SIZE*z,0,w,h);
    if(s.options.grid||building){
      ctx.lineWidth=1;ctx.strokeStyle='#f5eed12b';ctx.beginPath();
      for(let i=0;i<=SIZE;i++){
        ctx.moveTo(left+i*z+.5,top);ctx.lineTo(left+i*z+.5,top+SIZE*z);
        ctx.moveTo(left,top+i*z+.5);ctx.lineTo(left+SIZE*z,top+i*z+.5);
      }
      ctx.stroke();
    }
    const shade=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.25,w/2,h/2,Math.hypot(w,h)/2);
    shade.addColorStop(0,'#0c0b1500');shade.addColorStop(.7,'#0c0b1525');shade.addColorStop(1,'#07081191');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    if(s.options.visionOverlay){
      const selected=s.people[s.options.viewer];
      const eyes=live(s)?[playerOf(s)]:selected&&selected.node===s.node?[selected]:local(s).filter(a=>a!==playerOf(s));
      const field=visionMap(s,eyes);
      const colors=['#090d31a6','#46bcff52','#4be5a164'];
      for(let y=Math.max(0,Math.floor(-top/z));y<Math.min(SIZE,(h-top)/z);y++)
        for(let x=Math.max(0,Math.floor(-left/z));x<Math.min(SIZE,(w-left)/z);x++){
          ctx.fillStyle=colors[field[y*SIZE+x]];
          ctx.fillRect(left+x*z,top+y*z,z,z);
        }
      ctx.strokeStyle='#b8ffe1';ctx.lineWidth=2;
      for(const a of eyes)ctx.strokeRect(left+a.x*z,top+a.y*z,z,z);
    }else if(s.options.overlay){
      const listener=s.people[s.options.listener];
      const ears=live(s)?[playerOf(s)]:listener&&listener.node===s.node?[listener]:local(s).filter(a=>a!==playerOf(s));
      const overlay=hearingMap(s,ears);
      for(let y=Math.max(0,Math.floor(-top/z));y<Math.min(SIZE,(h-top)/z);y++)
        for(let x=Math.max(0,Math.floor(-left/z));x<Math.min(SIZE,(w-left)/z);x++){
          ctx.fillStyle=overlay[y*SIZE+x];
          ctx.fillRect(left+x*z,top+y*z,z,z);
        }
      ctx.strokeStyle='#faf6c4';ctx.lineWidth=2;
      for(const ear of ears)ctx.strokeRect(left+ear.x*z,top+ear.y*z,z,z);
    }
    const sorted=local(s).filter(a=>visibleToUser(s,a)).sort((a,b)=>a.y-b.y||a.x-b.x);
    if(building||s.options.roomNames){
      for(const room of zones(s)){
        if(sight&&!sight[Math.round(room.cy)*SIZE+Math.round(room.cx)])continue;
        const x=left+(room.cx+.5)*z;
        let y=top+(room.cy+.5)*z;
        const name=room.name.slice(0,25);
        ctx.font='600 12px system-ui';ctx.textAlign='center';
        const width=ctx.measureText(name).width+14;
        const overlaps=actor=>Math.abs(left+(actor.x+.5)*z-x)<(width+z)/2&&
          y>=top+actor.y*z-z-28&&y<=top+(actor.y+1)*z+10;
        if(sorted.some(overlaps)){
          y+=Math.max(26,z*1.35);
          if(sorted.some(overlaps))continue;
        }
        ctx.fillStyle='#10121dd9';ctx.fillRect(x-width/2,y-10,width,21);
        ctx.fillStyle='#ffe7bb';ctx.fillText(name,x,y+5);
      }
    }
    if(hover&&!draft){
      const x=left+hover.x*z,y=top+hover.y*z;
      ctx.fillStyle='#fff4cf29';ctx.fillRect(x,y,z,z);
      ctx.strokeStyle='#ffe5aece';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,z-1,z-1);
    }
    const labels=[];hits=[];
    for(const a of sorted){
      const x=left+a.x*z,y=top+a.y*z,player=a===playerOf(s);
      if(x < -z||x>w+z||y < -z||y>h+z*2)continue;
      ctx.fillStyle='#100c1788';ctx.beginPath();ctx.ellipse(x+z/2,y+z*.89,z*.5,z*.18,0,0,Math.PI*2);ctx.fill();
      if(player){
        ctx.fillStyle='#ffe98433';ctx.fillRect(x,y,z,z);
        ctx.lineWidth=2;ctx.strokeStyle='#ffcf77';ctx.strokeRect(x+1,y+1,z-2,z-2);
      }
      const sprite=character(a.look,a,s.catalog.clothes);
      const sw=Math.round(z*1.08),sh=a.lying?z:Math.round(sw*(a.seated?1.2:sprite.height/sprite.width));
      hits.push({left:x,top:y+z-sh,right:x+z,bottom:y+z,a});
      if(a.lying){
        ctx.save();ctx.translate(x+z/2,y+z*.54);ctx.rotate(Math.PI/2);
        ctx.drawImage(sprite,-z*.43,-z*.55,z*.86,z*1.1);ctx.restore();
      }else ctx.drawImage(sprite,Math.round(x+(z-sw)/2),y+z-sh,sw,sh);
      if(z>=15||player){
        const [dx,dy]=bearings[a.facing||'S'],r=Math.max(3,Math.min(6,z*.14));
        ctx.save();ctx.translate(x+z*(.5+dx*.47),y+z*(.5+dy*.47));ctx.rotate(Math.atan2(dy,dx));
        ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(-r*.6,r*.75);ctx.lineTo(-r*.6,-r*.75);ctx.closePath();
        ctx.fillStyle=player?'#ffdc93':'#fbf9f5';ctx.strokeStyle='#18161c';ctx.lineWidth=1.4;
        ctx.fill();ctx.stroke();ctx.restore();
      }
      if(s.options.labels&&z>=17||player)labels.push({x:x+z/2,y:y+z-sh-4,a,player});
    }
    const bodies=hits.slice(),placed=[];
    for(const {x,y,a,player} of labels){
      const font=z>32?13:11;
      ctx.font='600 '+font+'px system-ui, sans-serif';
      const title=identity(s,a),name=title.length>12?title.slice(0,11)+'…':title;
      const bw=Math.ceil(ctx.measureText(name).width)+13,bh=font+7;
      if(x<0||x>w)continue;
      let bx=Math.max(2,Math.min(w-bw-2,Math.round(x-bw/2)));
      let by=Math.round(y-bh-(player?8:0));
      const overlaps=()=>placed.some(r=>Math.abs(r.y-by)<bh+1&&r.x<bx+bw&&r.right>bx)||
        bodies.some(r=>r.left<bx+bw&&r.right>bx&&r.top<by+bh&&r.bottom>by);
      while(by>=2&&overlaps())by-=bh+2;
      const sideways=by<2;
      if(sideways){
        // At the top edge a cut-off label can cover the actor's hair.
        by=Math.max(2,Math.round(y+6));
        bx=Math.round(x+z/2+4);
        if(bx+bw>w-2||overlaps())bx=Math.round(x-z/2-bw-4);
        if(bx<2||overlaps())continue;
      }
      hits.push({left:bx,top:by,right:bx+bw,bottom:by+bh,a});
      placed.push({x:bx,right:bx+bw,y:by});
      ctx.fillStyle=player?'#f4c37a':'#19171be8';
      ctx.beginPath();ctx.roundRect(bx,by,bw,bh,5);ctx.fill();
      if(player&&!sideways){
        ctx.beginPath();ctx.moveTo(x-5,by+bh+2);ctx.lineTo(x+5,by+bh+2);ctx.lineTo(x,by+bh+7);ctx.fill();
      }
      ctx.fillStyle=player?'#2b1d15':'#fff4e5';ctx.textAlign='center';ctx.fillText(name,bx+bw/2,by+font+1);
    }
    if(draft){
      const color=draft.error?'#ff6967':'#63ffad';
      ctx.save();
      for(const q of draft.cells){
        const x=left+q.x*z,y=top+q.y*z;
        ctx.fillStyle=color+'52';ctx.fillRect(x,y,z,z);
        ctx.strokeStyle='#112324a6';ctx.lineWidth=3;ctx.strokeRect(x+1.5,y+1.5,z-3,z-3);
        ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,z-2,z-2);
        if(draft.error){
          ctx.beginPath();ctx.moveTo(x+z*.28,y+z*.28);ctx.lineTo(x+z*.72,y+z*.72);
          ctx.moveTo(x+z*.72,y+z*.28);ctx.lineTo(x+z*.28,y+z*.72);ctx.stroke();
        }
      }
      ctx.restore();
    }
    document.querySelector('output').textContent=Math.round(100*zoom)+'%';
  }
  function lazy(){if(!ticket)ticket=requestAnimationFrame(()=>{ticket=null;draw()})}
  board.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    pointer=hover=null;
    board.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,cx,cy,id:e.pointerId,moved:false};
  };
  board.onpointermove=e=>{
    if(!drag){if(e.pointerType==='mouse'){
      pointer={clientX:e.clientX,clientY:e.clientY};
      const q=cell(e);
      if(q.x!==hover?.x||q.y!==hover?.y){hover=q;lazy()}
    }return}
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(drag.moved){cx=drag.cx-dx/z;cy=drag.cy-dy/z;hover=null;lazy()}
  };
  board.onpointerleave=()=>{pointer=hover=null;lazy()};
  board.onpointercancel=()=>{pointer=hover=drag=null;lazy()};
  board.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved){
      const rect=board.getBoundingClientRect(), x=e.clientX-rect.left,y=e.clientY-rect.top;
      const hit=!building&&!placing()&&hits.findLast(b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom);
      tap(hit?{x:hit.a.x,y:hit.a.y}:cell(e),e.pointerType!=='mouse');
    }
    drag=hover=null;
    pointer=building&&e.pointerType==='mouse'?{clientX:e.clientX,clientY:e.clientY}:null;
    lazy();
  };
  board.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.25:.8)};
  new ResizeObserver(lazy).observe(board);
  return {reset,center,scale,draw,framePair(a,b){
    // Leave space for the activity card above the two name labels.
    cx=(a.x+b.x+1)/2;cy=(a.y+b.y+1)/2-Math.min(2,38/z);
    draw();
  },refresh(editing){
    building=editing;mini(miniCtx,get());draw();
  },follow(){
    const a=playerOf(get());
    if(Math.abs(a.x+.5-cx)*z>board.clientWidth*.34||Math.abs(a.y+.5-cy)*z>board.clientHeight*.30)center();
  }};
}
