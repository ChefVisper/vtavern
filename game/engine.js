import {seats,rooms} from './house.js';
import {parseLine,remember,shiftBond} from './roleplay.js';
import {SIZE,nodes,objects,local,tile,paint,inBounds,key,dirs,distance,occupant,record,perceives,relation} from './world.js';

export function range(a){
  const has=id=>a.effects.some(e=>e.id===id);
  return has('sleep')?0:has('leg')?1:Math.max(1,6-2*has('tired')-3*has('wound')-has('drunk'));
}
const passable = ['', 'open', 'door',...seats];
export function walkable(s,x,y,a,n=s.node) {
  const t=tile(s,x,y,n);
  return t && passable.includes(t.obj) && !s.order.some(id=>{
    const b=s.people[id];return b!==a && b.node===n && b.x===x && b.y===y;
  });
}
// Breadth-first search gives the shortest cardinal route on our uniform tile grid.
export function route(s,a,goal,limit=SIZE*SIZE){
  const source=key(a.x,a.y), previous=new Int32Array(SIZE*SIZE).fill(-1);
  const queue=[source], occupied=new Set(local(s).filter(b=>b!==a).map(b=>key(b.x,b.y)));
  previous[source]=source;
  for(let i=0;i<queue.length&&i<limit;i++){
    const k=queue[i],x=k%SIZE,y=Math.floor(k/SIZE);
    if(goal({x,y})){
      const path=[];
      for(let j=k;j!==source;j=previous[j])path.push({x:j%SIZE,y:Math.floor(j/SIZE)});
      return path.reverse();
    }
    // A seat is a valid destination but never a shortcut through furniture.
    if(k!==source&&seats.includes(tile(s,x,y).obj))continue;
    for(const [dx,dy] of dirs){
      const nx=x+dx,ny=y+dy,j=key(nx,ny);
      if(!inBounds(nx,ny)||previous[j]!==-1||occupied.has(j)||!passable.includes(tile(s,nx,ny).obj))continue;
      previous[j]=k;queue.push(j);
    }
  }
  return null;
}
export const pathTo=(s,a,b)=>route(s,a,q=>q.x===b.x&&q.y===b.y);
export function addEffect(s,a,id,left){
  if(!Object.hasOwn(s.catalog.effects,id))return;
  const amount=Math.max(1,Math.min(9999,Math.trunc(Number(left))||s.catalog.effects[id].duration));
  const old=a.effects.find(e=>e.id===id);
  if(old)old.left=Math.max(old.left,amount);
  else a.effects.push({id,left:amount});
}
function bond(a,b){
  if(a.locked["bond:"+b.id])return;
  const r=relation(a,b.id).slice();
  for(const i of [0,1,6]) r[i]=Math.min(100,r[i]+(i===0?3:1));
  a.relations[b.id]=r;
}
function toggleDoor(s,q){
  const t=tile(s,q.x,q.y);
  if(!t||!['door','open'].includes(t.obj)||occupant(s,q.x,q.y))return false;
  return paint(s,q.x,q.y,t.obj==='door'?'open':'door');
}
export function perform(s,a,plan){
  a.plan=null;
  if(!plan||!range(a))return false;
  const b=local(s).find(p=>p.id===plan.target && p!==a);
  const action=plan.action;
  const act=t=>record(s,a,t,'act',b?.id);
  if(action==='wait')return true;
  if(action==='stand'){a.seated=false;act('stands up.');return true}
  if(action==='toggle'&&distance(a,plan)===1&&toggleDoor(s,plan)){
    act(tile(s,plan.x,plan.y).obj==='open'?'opens the door.':'closes the door.');return true;
  }
  let path;
  if(action==='walk'&&inBounds(plan.x,plan.y)) path=pathTo(s,a,plan);
  if(action==='visit'){
    if(plan.room && s.world==='home'){
      const box=rooms.find(([name])=>name===plan.room);
      if(box){
        const [,l,t,r,bottom]=box;
        path=route(s,a,q=>q.x>=l&&q.x<=r&&q.y>=t&&q.y<=bottom&&!tile(s,q.x,q.y).obj);
      }
    }else if(inBounds(plan.x,plan.y)&&tile(s,plan.x,plan.y).obj===plan.object){
      path=route(s,a,q=>distance(q,plan)===1&&!seats.includes(tile(s,q.x,q.y).obj));
    }
  }
  if(action==='sit'||action==='eat'){
    path=route(s,a,q=>seats.includes(tile(s,q.x,q.y).obj)
      &&(plan.x==null||(q.x===plan.x&&q.y===plan.y))
      &&(action!=='eat'||dirs.some(([dx,dy])=>tile(s,q.x+dx,q.y+dy)?.obj==='table')));
  }
  if(action==='exit'){
    // Continue one step beyond the threshold. An occupied door stays blocked.
    const door=route(s,a,q=>['door','open'].includes(tile(s,q.x,q.y).obj)
      &&(s.world!=='home'||q.x===31&&q.y===45));
    if(door){
      const end=door.at(-1)||a, prev=door.at(-2)||a;
      const dx=s.world==='home'?0:end.x-prev.x, dy=s.world==='home'?1:end.y-prev.y||(!dx?1:0);
      const out={x:end.x+dx,y:end.y+dy};
      if(walkable(s,out.x,out.y,a))path=door.concat(out);
    }
  }
  if(action==='approach'||action==='hug'){
    if(b)path=route(s,a,q=>distance(q,b)===1);
  }
  if(action==='away'&&b){
    const d=distance(a,b);
    path=route(s,a,q=>distance(q,b)>=d+4,500)||route(s,a,q=>distance(q,b)>d,500);
  }
  if(plan.destination) path=pathTo(s,a,plan.destination);
  if(!path){act('cannot find a clear path.');return false}
  let ap=range(a);
  for(const q of path){
    if(!ap)break;
    if(tile(s,q.x,q.y).obj==='door'){
      toggleDoor(s,q);act('opens the door.');
      if(!--ap)break;
    }
    Object.assign(a,q,{seated:false});ap--;
  }
  if(path.length && distance(a,path.at(-1))>0){
    // Keep the movement goal, never replay speech, mood or an effect on the next turn.
    a.plan={action,target:plan.target,x:plan.x,y:plan.y,room:plan.room,object:plan.object};
    if(action==='away'||action==='exit') a.plan.destination=path.at(-1);
    act('moves closer to the destination.');return true;
  }
  if(action==='hug'&&distance(a,b)===1){
    act('shares a hug with '+(b.id==='p'?'you':b.name)+'.');
    a.mood='Happy';bond(a,b);bond(b,a);
  } else if(action==='sit'||action==='eat'){
    a.seated=true;act(action==='sit'?'sits down.':'sits at the table and starts eating.');
  } else if(action==='away')act('takes several steps back.');
  else if(action==='exit')act('steps through the door.');
  else if(action==='approach'&&path.length)act('steps closer.');
  else if(action==='walk'&&a.id!=='p'&&path.length)act('moves across the room.');
  return true;
}
export function travel(s,node,edge=false){
  if(!nodes(s)[node]||node===s.node)return false;
  const a=s.people.p, [x,y]=edge?[node>s.node?0:SIZE-1,a.y]:nodes(s)[node].spawn;
  let dest=null;
  for(let r=0;r<2*SIZE&&!dest;r++){
    for(let dx=-r;dx<=r&&!dest;dx++) for(const dy of [r-Math.abs(dx),Math.abs(dx)-r]){
      if(walkable(s,x+dx,y+dy,a,node)&&tile(s,x+dx,y+dy,node).obj!=='door'){
        dest={x:x+dx,y:y+dy};break;
      }
    }
  }
  if(!dest)return false;
  Object.assign(a,dest,{node,plan:null,seated:false});s.node=node;
  record(s,null,'You arrive at '+nodes(s)[node].name+'.');return true;
}
export const fold=str=>str.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
export function parseIntent(str){
  const t=fold(str);
  if(/uzaklas|geri cek|geri git|yalniz birak|go away|back off/.test(t))return 'away';
  if(/saril|kucakla|hug/.test(t))return 'hug';
  if(/disari|kapiya|cikalim|go outside|leave/.test(t))return 'exit';
  if(/yemek|yiyelim|sofra|eat/.test(t))return 'eat';
  if(/otur|sit down/.test(t))return 'sit';
  if(/ayaga|stand up/.test(t))return 'stand';
  if(/yanima|\bgel\b|come (here|closer)|yaklas|sacinda|in your hair|let me (see|look)|show me/.test(t))return 'approach';
  return '';
}
function scripted(s,a,addressed,message){
  const p=s.people.p, t=s.rounds[s.node],is=k=>a.perks.some(v=>v.id===k);
  if(addressed){
    const action=parseIntent(message);
    if(/sacinda|in your hair/.test(fold(message))){
      return {action:'approach',target:p.id,act:'touches a lock of hair.',say:'Where? Can you get it?'};
    }
    const replies={away:'All right. I’ll give you some room.',hug:'Come here, then.',exit:'I’ll get the door.',sit:'I could use a rest.',eat:'Let’s find a table.',stand:'I’m up.',approach:'On my way.'};
    const line=action?replies[action]:is('hot')?'Make it quick. I’ve got my hands full.':is('quiet')?'I’m listening.':
      is('flowers')?'Did you smell the lilacs outside?':is('gambler')?'Fancy a game of dice?':is('kind')?'Need a hand?':'Yes?';
    return {say:line,target:p.id,action:action||(distance(a,p)>4?'approach':'wait')};
  }
  if(a.plan)return a.plan;
  const scenes=s.world==='home'?{
    katie:[[1,'alice','The forecast said it would clear by eight.'],[5,'alice','What about tomato soup? We can use the basil.']],
    alice:[[2,'katie','The pot is too small for all that rain.'],[6,'katie','I’ll bring a few leaves down with me.']]
  }:{
    alice:[
      [1,'katie','The fire’s too hot. Pass me the tongs?'],
      [4,'katie','Wait a second. It’s in your mug!'],
      [7,'katie','One more round. Loser waters the flowers tomorrow.'],
      [10,'katie','I’m rolling this time.']
    ],
    katie:[[2,'alice','Hang on. Something just rattled in my drink.'],[5,'alice','So that’s where all my luck went.'],[8,'alice','Deal. You get the heavy pots, though.']],
    bram:[[3,'p','Long walk? Soup just came off the stove.'],[9,'katie','Keep those dice on the table, Katie.']],
    emma:[[1,'john','Will you play the new song on the road?'],[6,'john','First light tomorrow, remember?']],
    john:[[3,'emma','If I can finish the chorus.'],[8,'emma','Knock twice if I’m still asleep.']],
    mira:[[1,'p','Come closer to the fire. It’ll be a cold night.']],leo:[[1,'p','Last sack, then I’m closing up.']]
  };
  const line=scenes[a.id]?.find(row=>row[0]===t);
  if(line&&s.people[line[1]].node===s.node&&perceives(s,a,s.people[line[1]],9)){
    return {say:line[2],target:line[1],action:'wait'};
  }
  if(a.id==='john'&&t===2)return {action:'sit'};
  if(a.id==='emma'&&t===9)return {action:'stand'};
  if((t+s.order.indexOf(a.id)*3)%11===0 && !a.seated){
    const near=dirs.map(([dx,dy])=>({x:a.x+dx,y:a.y+dy})).filter(q=>walkable(s,q.x,q.y,a));
    if(near.length)return {action:'walk',...near[t%near.length]};
  }
  if((t>10||!scenes[a.id])&&(t+s.order.indexOf(a.id)*2)%7===0){
    const other=local(s).filter(b=>b!==a&&b!==p&&perceives(s,a,b,5)).sort((b,c)=>distance(a,b)-distance(a,c))[0];
    if(other&&!is('quiet'))return {say:(is('flowers')?['The daffodils are out.','Are you going to the market tomorrow?']:
      is('gambler')?['Care to bet on it?','Give those dice another roll.']:['Clear skies tomorrow, you think?','Give me a minute.','Someone saw lights in the woods again.'])[t%(is('flowers')||is('gambler')?2:3)],target:other.id,action:'wait'};
  }
  return {action:'wait'};
}
export function cycle(s){
  const cast=local(s),i=cast.indexOf(s.people.p);
  return [...cast.slice(i+1),...cast.slice(0,i)];
}
export function address(s,message,id){
  const cast=cycle(s);
  const named=cast.find(a=>a.id===id)||cast.find(a=>fold(message).includes(fold(a.name)));
  if(named)return named;
  return cast.filter(a=>perceives(s,a,s.people.p,9)&&range(a)).sort((a,b)=>distance(a,s.people.p)-distance(b,s.people.p))[0];
}
function narratedPlan(s,text,target){
  const t=fold(text);
  if(/\b(stand up|stands up|stood up)\b|ayaga kalk/.test(t))return {action:'stand'};
  if(/\b(sit|sits|sat|otur)\b/.test(t))return {action:'sit'};
  if(/\b(hug|hugs|hugged|embrace|embraced)\b|sarild/.test(t)&&target)return {action:'hug',target:target.id};
  if(/\b(step back|steps back|back away|walk away)\b/.test(t)&&target)return {action:'away',target:target.id};
  if(!/\b(walk|walked|walks|move|moved|go|went|head|approach|approached|run)\b|yuru|yaklas/.test(t))return null;
  if(/outside|disari/.test(t))return {action:'exit'};
  const room=rooms.find(([name])=>t.includes(fold(name)));
  if(room&&s.world==='home')return {action:'visit',room:room[0]};
  const obj=Object.keys(objects).find(k=>t.includes(fold(objects[k]))||t.split(/\W+/).includes(k));
  if(obj){
    const p=s.people.p;
    const positions=[];
    for(let x=p.x-10;x<=p.x+10;x++)for(let y=p.y-10;y<=p.y+10;y++){
      if(tile(s,x,y)?.obj===obj&&perceives(s,p,{x,y,node:p.node},10))positions.push({x,y});
    }
    positions.sort((a,b)=>distance(p,a)-distance(p,b));
    if(positions[0])return {action:'visit',object:obj,...positions[0]};
    return null;
  }
  if(target&&(t.includes(fold(target.name))||/approach|toward|yaklas/.test(t)))return {action:'approach',target:target.id};
  return null;
}
// A round starts with the player's input and stops when the cyclic initiative returns to them.
export async function advance(s,input,model){
  const p=s.people.p,cast=cycle(s);
  const parts=range(p)?parseLine(input.text??(input.say?'"'+input.say+'"':'')):[];
  const spoken=parts.filter(e=>e.kind==='say').map(e=>e.text).join(' ');
  const narration=parts.filter(e=>e.kind==='act').map(e=>e.text).join(' ');
  const message=spoken||narration;
  const recipient=message?address(s,message,input.target):null;
  for(const a of cast){
    if(a.plan?.target && s.people[a.plan.target]?.node!==a.node)a.plan=null;
  }
  if(message){
    p.plan=null;
    const move=narratedPlan(s,narration,recipient);
    let moved=false;
    for(const part of parts){
      if(move&&!moved&&part.kind==='act'){
        moved=true;
        if(!perform(s,p,move))continue;
        if(p.plan)continue;
      }
      record(s,p,part.text,part.kind,recipient?.id);
    }
    if(spoken&&(!recipient||!perceives(s,p,recipient,9)))record(s,null,'No one in earshot responds.');
  } else if(input.action||p.plan)perform(s,p,input.action?input:p.plan);
  else if(!range(p))record(s,null,'You are asleep.');
  else record(s,null,'You wait a moment.');
  const t=++s.rounds[s.node];
  const check=s.options.interval>0&&t%s.options.interval===0;
  const eligible=cast.filter(a=>range(a)&&(a===recipient?perceives(s,a,p,9):!a.plan));
  const first=eligible.indexOf(recipient);
  const scheduled=new Set();
  if(first!==-1)scheduled.add(recipient);
  for(let i=0;scheduled.size<s.options.budget&&i<eligible.length;i++)scheduled.add(eligible[(t-1+i)%eligible.length]);
  const fresh=new Set();
  for(const a of cast){
    if(!range(a))continue;
    const asked=a===recipient&&perceives(s,a,p,9)&&a.memory.some(e=>e.turn===s.turn&&e.from==='p');
    let decision;
    if(model&&scheduled.has(a))decision=await model(s,a,asked,check);
    decision ||= scripted(s,a,asked&&(!!spoken||/in your hair|sacinda/.test(fold(message))),message);
    if(decision.act)record(s,a,decision.act,'act',decision.target);
    if(decision.remember)remember(a,decision.remember,s.turn);
    if(decision.relationship)shiftBond(s,a,decision.relationship);
    if(decision.say){
      record(s,a,decision.say,'say',decision.target);
      const target=local(s).find(b=>b.id===decision.target);
      if(target&&target!==a&&!target.locked['bond:'+a.id]&&perceives(s,a,target,9)){
        const r=relation(target,a.id).slice();r[6]=Math.min(100,r[6]+1);target.relations[a.id]=r;
      }
    }
    if(decision.mood)a.mood=decision.mood;
    if(check&&!a.locked.effects&&decision.effect&&!a.effects.some(e=>e.id===decision.effect)){
      addEffect(s,a,decision.effect);fresh.add(a.id+'|'+decision.effect);
    }
    if(asked)a.plan=null;
    if(decision.action!=='wait')perform(s,a,decision);
  }
  for(const a of [p,...cast]){
    a.effects=a.effects.filter(e=>fresh.has(a.id+'|'+e.id)||--e.left>0);
    if(check&&!a.locked.effects&&a.plan&&!a.effects.some(e=>e.id==='tired'))addEffect(s,a,'tired');
  }
  s.turn++;
}
