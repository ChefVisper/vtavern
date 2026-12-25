import {SIZE,regions,local,tile,paint,inBounds,key,dirs,distance,occupant,record,perceives,relation} from './world.js';

export function range(a){
  const has=id=>a.effects.some(e=>e.id===id);
  return has('sleep')?0:has('leg')?1:Math.max(1,6-2*has('tired')-3*has('wound')-has('drunk'));
}
const passable = ['', 'open', 'chair', 'door'];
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
  if(action==='stand'){a.seated=false;act('ayağa kalkıyor.');return true}
  if(action==='toggle'&&distance(a,plan)===1&&toggleDoor(s,plan)){
    act(tile(s,plan.x,plan.y).obj==='open'?'kapıyı açıyor.':'kapıyı kapatıyor.');return true;
  }
  let path;
  if(action==='walk'&&inBounds(plan.x,plan.y)) path=pathTo(s,a,plan);
  if(action==='sit'||action==='eat'){
    path=route(s,a,q=>tile(s,q.x,q.y).obj==='chair'
      &&(plan.x==null||(q.x===plan.x&&q.y===plan.y))
      &&(action!=='eat'||dirs.some(([dx,dy])=>tile(s,q.x+dx,q.y+dy)?.obj==='table')));
  }
  if(action==='exit'){
    // Continue one step beyond the threshold. An occupied door stays blocked.
    const door=route(s,a,q=>['door','open'].includes(tile(s,q.x,q.y).obj));
    if(door){
      const end=door.at(-1)||a, prev=door.at(-2)||a;
      const dx=end.x-prev.x, dy=end.y-prev.y||(!dx?1:0);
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
  if(!path){act('geçebileceği bir yol bulamıyor.');return false}
  let ap=range(a);
  for(const q of path){
    if(!ap)break;
    if(tile(s,q.x,q.y).obj==='door'){
      toggleDoor(s,q);act('kapıyı açıyor.');
      if(!--ap)break;
    }
    Object.assign(a,q,{seated:false});ap--;
  }
  if(path.length && distance(a,path.at(-1))>0){
    // Keep the movement goal, never replay speech, mood or an effect on the next turn.
    a.plan={action,target:plan.target,x:plan.x,y:plan.y};
    if(action==='away'||action==='exit') a.plan.destination=path.at(-1);
    act('hedefine doğru ilerliyor.');return true;
  }
  if(action==='hug'&&distance(a,b)===1){
    act((b.id==='p'?'Seninle':b.name+' ile')+' kucaklaşıyor.');
    a.mood='Mutlu';bond(a,b);bond(b,a);
  } else if(action==='sit'||action==='eat'){
    a.seated=true;act(action==='sit'?'sandalyeye oturuyor.':'masaya oturup yemeğe başlıyor.');
  } else if(action==='away')act('birkaç adım uzaklaşıyor.');
  else if(action==='exit')act('kapıdan geçiyor.');
  else if(action==='approach'&&path.length)act('yaklaşıyor.');
  else if(action==='walk'&&a.id!=='p'&&path.length)act('yer değiştiriyor.');
  return true;
}
export function travel(s,node,edge=false){
  if(!regions[node]||node===s.node)return false;
  const a=s.people.p, [x,y]=edge?[node>s.node?0:SIZE-1,a.y]:regions[node].spawn;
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
  record(s,null,regions[node].name+' bölgesine geldin.');return true;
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
  if(/yanima|gel|come here|yaklas/.test(t))return 'approach';
  return '';
}
function scripted(s,a,addressed,message){
  const p=s.people.p, t=s.rounds[s.node],is=k=>a.perks.some(v=>v.id===k);
  if(addressed){
    const action=parseIntent(message);
    const replies={away:'Peki, biraz uzaklaşayım.',hug:'Gel bakalım.',exit:'Kapıya doğru gidiyorum.',sit:'Biraz dinlenmek iyi olur.',eat:'Masada yer bulayım.',stand:'Kalkıyorum.',approach:'Geliyorum.'};
    const line=action?replies[action]:is('hot')?'Kısa keselim, işim başımdan aşkın.':is('quiet')?'Seni dinliyorum.':
      is('flowers')?'Merhaba! Dışarıda leylak kokusu hâlâ geliyor mu?':is('gambler')?'Bir el zar atmaya ne dersin?':is('kind')?'Selam, sana nasıl yardım edebilirim?':'Evet?';
    return {say:line,target:p.id,action:action||(distance(a,p)>4?'approach':'wait')};
  }
  if(a.plan)return a.plan;
  const scenes={
    alice:[
      [1,'katie','Ateşe o kadar yaklaşamam. Şu maşayı uzatsana.'],
      [4,'katie','Bir dakika… Zar senin kupanda!'],
      [7,'katie','Tamam, bir el daha. Kaybeden yarın çiçekleri suluyor.'],
      [10,'katie','Bu kez zarı ben atacağım.']
    ],
    katie:[[2,'alice','Dur, kupamın içinden bir ses geliyor.'],[5,'alice','Demek bunca zamandır şansımı içiyormuşum!'],[8,'alice','Anlaştık. Ama saksılar bu defa senin.']],
    bram:[[3,'p','Yoldan mı geldin? Sıcak çorba az önce indi.'],[9,'katie','Zarlar masada kalsın bu kez, Katie.']],
    emma:[[1,'john','Yeni şarkıyı yolda da çalar mısın?'],[6,'john','Sabah ilk ışıkta çıkıyoruz, unutma.']],
    john:[[3,'emma','Nakaratını bitirebilirsem söz.'],[8,'emma','Uyanmazsam kapıyı iki kez çal.']],
    mira:[[1,'p','Ateşe yaklaş, gece soğuk olacak.']],leo:[[1,'p','Son çuvalı da indirince pazar kapanıyor.']]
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
    if(other&&!is('quiet'))return {say:(is('flowers')?['Bahçedeki nergisler açmış.','Yarın pazara uğrayacak mısın?']:
      is('gambler')?['Bahse var mısın?','Şu zarı bir daha at.']:['Yarın hava açar mı dersin?','Biraz soluklanalım.','Ormanda yine ışık görmüşler.'])[t%(is('flowers')||is('gambler')?2:3)],target:other.id,action:'wait'};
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
// A round starts with the player's input and stops when the cyclic initiative returns to them.
export async function advance(s,input,model){
  const p=s.people.p,cast=cycle(s),message=range(p)?input.say?.trim():'';
  const recipient=message?address(s,message,input.target):null;
  for(const a of cast){
    if(a.plan?.target && s.people[a.plan.target]?.node!==a.node)a.plan=null;
  }
  if(message){
    p.plan=null;record(s,p,message,'say',recipient?.id);
    if(!recipient||!perceives(s,p,recipient,9))record(s,null,'Yanıt verebilecek kimse seni duymadı.');
  } else if(input.action||p.plan)perform(s,p,input.action?input:p.plan);
  else if(!range(p))record(s,null,'Uyuyorsun.');
  else record(s,null,'Bir süre bekledin.');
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
    const asked=a===recipient&&perceives(s,a,p,9);
    let decision;
    if(model&&scheduled.has(a))decision=await model(s,a,asked,check);
    decision ||= scripted(s,a,asked,message);
    if(decision.say){
      record(s,a,decision.say,'say',decision.target);
      const target=local(s).find(b=>b.id===decision.target);
      if(target&&target!==a&&perceives(s,a,target,9)){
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
