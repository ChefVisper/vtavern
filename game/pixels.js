// Integer-only drawing primitives for the tile atlas and wardrobe.
export const ink='#241e30',gold='#f2b958',cream='#ffe6ad',shade='#1c142956';
export function tint(hex,k){
  return '#'+hex.slice(1).match(/../g).map(v=>Math.min(255,Math.round(parseInt(v,16)*k)).toString(16).padStart(2,'0')).join('');
}
export function surface(w=32,h=w){
  const c=Object.assign(document.createElement('canvas'),{width:w,height:h}),ctx=c.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const r=(x,y,w,h,col)=>{if(w>0&&h>0){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}};
  function line(x,y,x2,y2,col,size=1){
    const n=Math.max(Math.abs(x2-x),Math.abs(y2-y),1);
    for(let i=0;i<=n;i++)r(Math.round(x+(x2-x)*i/n),Math.round(y+(y2-y)*i/n),size,size,col);
  }
  function oval(x,y,w,h,col){
    for(let i=0;i<h;i++){
      const dx=Math.round(w*.5*(1-Math.sqrt(1-((i+.5)*2/h-1)**2)));
      r(x+dx,y+i,w-2*dx,1,col);
    }
  }
  function box(x,y,w,h,col,edge=ink){
    r(x,y+1,w,h-2,edge);r(x+1,y,w-2,h,edge);r(x+1,y+1,w-2,h-2,col);
    r(x+2,y+1,w-4,1,'#fff5bf64');r(x+1,y+2,1,h-4,'#fff6cc26');
    r(x+2,y+h-3,w-3,2,'#20133554');r(x+w-2,y+2,1,h-4,'#20133530');
  }
  function wood(x,y,w,h){
    box(x,y,w,h,'#ac5d37');
    for(let i=4;i<h-3;i+=5){
      r(x+1,y+i,w-2,1,'#713733');r(x+2,y+i+1,w-4,1,'#dc8c4f');
      r(x+2+i%Math.max(1,w-7),y+i-2,Math.min(w-4,4),1,'#8c4433');
    }
  }
  return {c,ctx,r,box,line,oval,wood};
}
// North, east, south and west are bits 0 through 3. Only exposed edges
// get a rim, including on L, T and four-way connections.
export function panel(p,m,x,y,base,hi,lo,depth=4){
  const {r}=p,l=m&8?0:x,t=m&1?0:y,w=(m&2?32:32-x)-l,h=(m&4?32:32-y)-t;
  r(l,t,w,h,base);
  if(!(m&1)){r(l,t,w,1,ink);r(l,t+1,w,2,hi)}
  if(!(m&4)){r(l,t+h-depth-1,w,depth,lo);r(l,t+h-1,w,1,ink);r(l,t+h-depth-2,w,1,hi)}
  if(!(m&8)){r(l,t,1,h,ink);r(l+1,t+1,1,h-2,hi)}
  if(!(m&2)){r(l+w-1,t,1,h,ink);r(l+w-2,t+1,1,h-2,lo)}
  return [l,t,w,h];
}
