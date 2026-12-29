import {rooms,roomAt} from './house.js';
import {SIZE,dirs,key,inBounds,tile} from './world.js';

export const normalize=t=>t.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
const descriptions=[
  'Fresh air, potted herbs and the view outside. Balkon, temiz hava, fesleğen.',
  'Quiet conversation, books and the fireplace. Salon, şömine, kitaplık.',
  'Second bedroom, desk and spare bed. İkinci oda, misafir odası.',
  'Main bedroom with a private bath. Yatak odası, ebeveyn odası.',
  'Private shower attached to the main bedroom. Ebeveyn banyosu.',
  'The corridor linking the rooms. Koridor.',
  'Relax together on the sofa and watch TV. Oturma odası, televizyon.',
  'Front entrance and coat storage. Antre, giriş.',
  'Separate downstairs toilet. Tuvalet.',
  'Prepare food, cook, dine or make tea. Mutfak, yemek pişirmek, kahve, çay.',
  'Shared bathroom with a bathtub, shower and laundry. Banyo, duş.'
];
export const threshold=o=>o==='door'||o==='open';
export const boundary=o=>o==='wall'||o==='lamp'||o==='window'||o==='rail'||threshold(o);
const computed=new WeakMap();
export const invalidateRooms=s=>computed.delete(s.edits[s.node]);

// A door remains a boundary even when open. Furniture belongs to the room.
export function enclosure(s,x,y,n=s.node){
  if(!inBounds(x,y)||boundary(tile(s,x,y,n).obj))throw Error('Choose an interior tile.');
  const tiles=new Set([key(x,y)]),doors=new Set();
  for(const k of tiles){
    const x=k%SIZE,y=k>>6;
    if(x===0||y===0||x===SIZE-1||y===SIZE-1)throw Error('The room opens to the edge of the map. Finish its walls first.');
    for(const [dx,dy] of dirs){
      const nx=x+dx,ny=y+dy,obj=tile(s,nx,ny,n).obj;
      if(threshold(obj))doors.add(key(nx,ny));
      if(boundary(obj))continue;
      // The open arch between Hall and Entry is a named area boundary.
      // Renaming either side must not swallow the other one.
      if(s.world==='home'&&dy&&Math.min(y,ny)===33&&roomAt(x,33)==='Hall'&&roomAt(x,34)==='Entry')continue;
      tiles.add(key(nx,ny));
    }
  }
  if(!doors.size)throw Error('Add at least one door to the enclosed room.');
  return {tiles,doors};
}
function describe(room){
  let x=0,y=0;
  for(const k of room.tiles){x+=k%SIZE;y+=k>>6}
  return {...room,cx:x/room.tiles.size,cy:y/room.tiles.size};
}
function roomIndex(s,n){
  const edits=s.edits[n];
  if(computed.has(edits))return computed.get(edits);
  const list=[],taken=new Set();
  for(const tag of s.tags||[]){
    if(tag.node!==n)continue;
    try{
      const space=enclosure(s,tag.x,tag.y,n);
      if(taken.has(key(tag.x,tag.y)))continue;
      for(const k of space.tiles)taken.add(k);
      list.push(describe({...tag,...space}));
    }catch{/* A broken enclosure is inactive until repaired. */}
  }
  if(s.world==='home')rooms.forEach(([name,l,t,r,b],i)=>{
    const tiles=new Set();
    for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
      if(roomAt(x,y)===name&&!taken.has(key(x,y))&&!boundary(tile(s,x,y,n).obj))tiles.add(key(x,y));
    }
    if(tiles.size&&!list.some(v=>normalize(v.name)===normalize(name)))
      list.push(describe({name,description:descriptions[i],tiles,builtin:true,node:n}));
  });
  // Cache tile membership alongside the list so prompts, history and the
  // map agree without searching every room for each visible object.
  const byTile=[];
  for(const room of list)for(const k of room.tiles)byTile[k]=room;
  const index={list,byTile};
  computed.set(edits,index);
  return index;
}
export const zones=(s,n=s.node)=>roomIndex(s,n).list;
export const zoneAt=(s,p)=>inBounds(p.x,p.y)?roomIndex(s,p.node??s.node).byTile[key(p.x,p.y)]:undefined;
export function putTag(s,x,y,name,description){
  const {tiles}=enclosure(s,x,y);
  name=name.trim().slice(0,48);
  if(!name)throw Error('Enter a room name.');
  const tags=s.tags||[];
  const overlap=t=>t.node===s.node&&tiles.has(key(t.x,t.y));
  const prior=tags.find(overlap);
  if(zones(s).some(z=>normalize(z.name)===normalize(name)&&![...z.tiles].some(k=>tiles.has(k))))
    throw Error('This name is already in use in this region.');
  s.tags=tags.filter(t=>!overlap(t));
  const previous=prior?.name||zoneAt(s,{x,y})?.name;
  s.tags.push({node:s.node,x,y,name,description:description.trim().slice(0,500)});
  invalidateRooms(s);
  if(previous)for(const a of Object.values(s.people)){
    if(a.node!==s.node)continue;
    if(a.plan?.room===previous)a.plan.room=name;
    if(a.task?.room===previous)a.task.room=name;
  }
}
export function removeTag(s,tag){
  s.tags=s.tags.filter(t=>t.node!==tag.node||t.x!==tag.x||t.y!==tag.y);
  invalidateRooms(s);
}
const words=t=>normalize(t).match(/[\p{L}\d]+/gu)||[];
const noise=new Set('here there where this with have lets come room area that from your together please little some want need like would about just into then hadi icin oraya gidelim biraz benim bizim beraber gidip olan yerde'.split(' '));
const shares=(u,v)=>u===v||(Math.min(u.length,v.length)>=4&&(u.startsWith(v)||v.startsWith(u)||u.slice(0,5)===v.slice(0,5)));
export function matchRoom(s,message){
  const text=normalize(message).replaceAll('’',"'");
  if(/\b(don't|do not|never|gitme|gitmeyelim|vazgec)\b/.test(text))return;
  const tokens=words(message).filter(w=>!noise.has(w));
  const hints=[
    [/mutfag|mutfak/,'Kitchen'],[/ebeveyn banyo/,'En suite'],[/banyo/,'Bathroom'],[/tuvalet/,'WC'],[/oturma oda/,'Living room'],
    [/balkon/,'Balcony'],[/salon/,'Sitting room'],[/koridor/,'Hall'],[/yatak oda/,'Bedroom 1']
  ];
  let best=0,choice;
  for(const room of zones(s)){
    const name=normalize(room.name);
    const named=words(name).every(w=>words(text).some(t=>shares(w,t)));
    const desc=words(room.description+' '+name);
    const score=named?100+name.length:
      room.builtin&&hints.find(([re])=>re.test(text))?.[1]===room.name?80:
      tokens.filter(w=>w.length>=3&&desc.some(v=>shares(w,v))).length;
    if(score>best){best=score;choice=room}
  }
  return choice;
}
export function invitation(s,message){
  const text=normalize(message).replaceAll('’',"'");
  if(/\b(?:my|his|her|your|their|the) head\b|\b(?:not to|never) (?:go|walk|move)\b/.test(text))return;
  if(/^\s*(i|he|she|they|you)\s+(walk|go|head|move|approach)/.test(text))return;
  if(!/\b(go|going|meet|head|walk|come|lets|let's|follow|take me|join|find|want to|how about|hadi|gidelim|gecelim|gidek|gel|git|birlikte|bulusalim|gec|gidip|yapalim|dinlenelim|oturalim|istiyorum)\b/.test(text))return;
  return matchRoom(s,message);
}
