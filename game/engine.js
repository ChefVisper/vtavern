import {cleanAction,rememberAction,namedAction,temporaryAction} from './actions.js';
import {inReach,session,partner,activityCue,startActivity,endActivity,failedActivity,reconcile,progress,localActivity,interruption,endsActivity} from './interactions.js';
import {zones,zoneAt,invitation,matchRoom} from './rooms.js';
import {chance} from './hearing.js';
import {walkable,pathTo,route,roomPath,swapStep,interactionPath} from './navigation.js';
import {interact} from './objects.js';
export {walkable,pathTo,route} from './navigation.js';
import {seats} from './house.js';
import {parseLine,remember,shiftBond,modelReply} from './roleplay.js';
import {SIZE,nodes,objects,playerOf,local,tile,paint,inBounds,dirs,distance,occupant,record,perceives,relation} from './world.js';

export function range(a){
  const has=id=>a.effects.some(e=>e.id===id);
  return has('sleep')?0:has('leg')?1:Math.max(1,6-2*has('tired')-3*has('wound')-has('drunk'));
}
export const remaining=a=>Math.max(0,range(a)-(a.spent||0));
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
export function perform(s,a,plan,budget=range(a)){
  if(!plan||!range(a))return false;
  if(plan.action==='end')return endActivity(s,a);
  const resuming=plan===a.plan;
  a.plan=null;
  const b=local(s).find(p=>p.id===plan.target && p!==a);
  const action=plan.action;
  const act=t=>record(s,a,t,'act',b?.id);
  if(action==='wait')return true;
  if(action==='cancel'){cancelRoute(s,a);return true}
  if(action==='interact'){
    if(!b||!plan.label)return false;
    const definition=resuming&&plan.definition?plan.definition:
      rememberAction(s,plan.definition||namedAction(s,plan.label)||temporaryAction(plan.label));
    plan={...plan,definition:cleanAction(definition),label:definition.name};
  }
  if(action==='interact'&&session(s,a)){
    if(partner(s,a)===b&&session(s,a).name===plan.label)return true;
    return false;
  }
  if(action==='stand'){a.seated=false;act('stands up.');return true}
  if(action==='toggle'&&distance(a,plan)===1&&toggleDoor(s,plan)){
    act(tile(s,plan.x,plan.y).obj==='open'?'opens the door.':'closes the door.');return true;
  }
  let path;
  if(action==='walk'&&inBounds(plan.x,plan.y)) path=pathTo(s,a,plan);
  if(action==='visit'||action==='use'){
    path=plan.room?roomPath(s,a,plan.room):interactionPath(s,a,plan);
  }
  if(action==='sit'||action==='eat'){
    path=route(s,a,q=>seats.includes(tile(s,q.x,q.y).obj)
      &&(!occupant(s,q.x,q.y)||occupant(s,q.x,q.y)===a)
      &&(plan.x==null||(action==='eat'?distance(q,plan)===1:q.x===plan.x&&q.y===plan.y))
      &&(action!=='eat'||dirs.some(([dx,dy])=>tile(s,q.x+dx,q.y+dy)?.obj==='table')));
  }
  if(action==='exit'){
    // Continue one step beyond the threshold.
    const door=route(s,a,q=>['door','open'].includes(tile(s,q.x,q.y).obj)
      &&(s.world!=='home'||q.x===31&&q.y===45));
    if(door){
      const end=door.at(-1)||a, prev=door.at(-2)||a;
      const dx=s.world==='home'?0:end.x-prev.x, dy=s.world==='home'?1:end.y-prev.y||(!dx?1:0);
      const out={x:end.x+dx,y:end.y+dy};
      if(walkable(s,out.x,out.y,a))path=door.concat(out);
    }
  }
  if(action==='interact'){
    const band=plan.definition.range;
    const valid=q=>inReach(s,{...q,node:a.node},b,band);
    if(valid(a))path=[];
    else{
      // For a close activity outside the band, prefer the neighboring tile
      // when it is reachable this turn. Otherwise stop at the first valid tile.
      if(band==='close'){
        const near=route(s,a,q=>distance(q,b)===1&&valid(q),240,false);
        if(near&&near.length<=budget)path=near;
      }
      path??=route(s,a,q=>distance(q,b)>0&&valid(q));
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
  if(!path){
    if(plan.room&&zones(s).some(z=>z.name===plan.room))a.plan={action:'visit',room:plan.room};
    if(action==='interact')return failedActivity(s,a,plan.label,b,'no clear path');
    act('cannot find a clear path.');return false;
  }
  if(path.length&&!budget){
    a.plan=plan;
    return true;
  }
  let ap=budget;
  for(const q of path){
    if(!ap)break;
    if(tile(s,q.x,q.y).obj==='door'){
      if(!toggleDoor(s,q))return false;
      act('opens the door.');
    }
    swapStep(s,a,q);reconcile(s);ap--;
  }
  a.spent=(a.spent||0)+budget-ap;
  if(path.length && distance(a,path.at(-1))>0){
    // Keep the movement goal, never replay speech, mood or an effect on the next turn.
    a.plan={action,target:plan.target,x:plan.x,y:plan.y,room:plan.room,object:plan.object,verb:plan.verb,label:plan.label,definition:plan.definition};
    if(action==='away'||action==='exit') a.plan.destination=path.at(-1);
    act('moves closer to the destination.');return true;
  }
  if(action==='interact')return startActivity(s,a,b,plan.label,plan.definition);
  if(action==='use')return interact(s,a,plan);
  if(action==='visit'&&plan.room)act('arrives in '+plan.room+'.');
  if(action==='hug'&&b&&distance(a,b)===1){
    act('shares a hug with '+(b===playerOf(s)?'you':b.name)+'.');
    a.mood='Happy';bond(a,b);bond(b,a);
  } else if(action==='sit'||action==='eat'){
    a.seated=true;act(action==='sit'?'sits down.':'sits at the table and starts eating.');
  } else if(action==='away')act('takes several steps back.');
  else if(action==='exit')act('steps through the door.');
  else if(action==='approach'&&path.length)act('steps closer.');
  else if(action==='walk'&&a!==playerOf(s)&&path.length)act('moves across the room.');
  return true;
}
export function travel(s,node,edge=false){
  if(!nodes(s)[node]||node===s.node)return false;
  const a=playerOf(s), [x,y]=edge?[node>s.node?0:SIZE-1,a.y]:nodes(s)[node].spawn;
  let dest=null;
  for(let r=0;r<2*SIZE&&!dest;r++){
    for(let dx=-r;dx<=r&&!dest;dx++) for(const dy of [r-Math.abs(dx),Math.abs(dx)-r]){
      if(walkable(s,x+dx,y+dy,a,node)&&!s.order.some(id=>s.people[id].node===node&&s.people[id].x===x+dx&&s.people[id].y===y+dy)&&tile(s,x+dx,y+dy,node).obj!=='door'){
        dest={x:x+dx,y:y+dy};break;
      }
    }
  }
  if(!dest)return false;
  if(session(s,a)||a.plan?.action==='interact')endActivity(s,a,'left the region');
  Object.assign(a,dest,{node,plan:null,seated:false,task:null});s.node=node;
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
function scripted(s,a,addressed,message,speaker=playerOf(s)){
  const p=speaker, t=s.rounds[s.node],is=k=>a.perks.some(v=>v.id===k);
  if(addressed){
    const action=parseIntent(message);
    const [friendship,trust,,,fear,resentment]=relation(a,p.id);
    const guarded=fear>=65||resentment>=70;
    if(/sacinda|in your hair/.test(fold(message))){
      if(guarded)return {action:'wait',target:p.id,act:'holds up a hand.',say:'Just tell me which side. I can get it myself.',after:'checks a strand between two fingers.'};
      return {action:'approach',target:p.id,act:'brushes the ends of a loose strand between two fingers.',
        say:trust>=65?'Is it caught in the back? Here, can you get it for me?':'Which side? I can’t see a thing from this angle.',
        after:'turns a little to offer a better view.'};
    }
    const replies={away:'All right. I’ll give you some room.',hug:'Come here, then.',exit:'I’ll get the door.',sit:'I could use a rest.',eat:'Let’s find a table.',stand:'I’m up.',approach:'On my way.'};
    const line=action?replies[action]:is('hot')?'Make it quick. I’ve got my hands full.':is('quiet')?'I’m listening.':
      is('flowers')?'Did you smell the lilacs outside?':is('gambler')?'Fancy a game of dice?':is('kind')?'Need a hand?':'Yes?';
    const gestures=['pauses to listen.', 'tilts a little toward the sound.', 'takes a moment before answering.'];
    if(a.gear.neck==='charm')gestures.unshift('turns the moon pendant over between two fingers.');
    if(a.gear.head==='cap')gestures.push('adjusts the brim of the felt hat.');
    const say=!action&&guarded?'Go on. I’m listening from here.':
      !action&&friendship>=70&&trust>=70?'I was hoping to hear from you. Tell me what happened.':line;
    return {act:gestures[(t-1)%gestures.length],say:s.retry%2?(action?'Okay, give me a moment.':'Tell me a bit more.'):say,
      target:p.id,action:action||(!guarded&&perceives(s,a,p)&&distance(a,p)>4?'approach':'wait')};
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
  const line=!s.customOpening&&scenes[a.id]?.find(row=>row[0]===t);
  if(line&&s.people[line[1]]&&s.people[line[1]].node===s.node&&perceives(s,a,s.people[line[1]],9)){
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
  const cast=local(s),i=cast.indexOf(playerOf(s));
  return [...cast.slice(i+1),...cast.slice(0,i)];
}
export function address(s,message,id){
  const cast=cycle(s);
  const named=cast.find(a=>a.id===id)||cast.find(a=>fold(message).includes(fold(a.name)));
  if(named)return named;
  const p=playerOf(s);
  if(session(s,p))return partner(s,p);
  if(interruption(message)){
    const directed=cast.find(a=>a.task?.requestedBy===p.id||s.pending[a.id]?.from===p.id);
    if(directed)return directed;
  }
  return cast.filter(a=>chance(s,a,playerOf(s))>0&&range(a)).sort((a,b)=>distance(a,playerOf(s))-distance(b,playerOf(s)))[0];
}
function narratedPlan(s,text,target,infer){
  const t=fold(text);
  if((session(s,playerOf(s))||playerOf(s).plan?.action==='interact')&&endsActivity(text))return {action:'end'};
  const definition=activityCue(text,s);
  if(definition&&target){
    if(infer&&!namedAction(s,definition.name))return null;
    return {action:'interact',target:target.id,label:definition.name,definition};
  }
  if(/\b(stand up|stands up|stood up)\b|ayaga kalk/.test(t))return {action:'stand'};
  if(/\b(sit|sits|sat|otur)\b/.test(t))return {action:'sit'};
  if(/\b(hug|hugs|hugged|embrace|embraced)\b|sarild/.test(t)&&target)return {action:'hug',target:target.id};
  if(/\b(step back|steps back|back away|walk away)\b/.test(t)&&target)return {action:'away',target:target.id};
  if(!/\b(walk|walked|walks|move|moved|go|went|head|approach|approached|run)\b|yuru|yaklas/.test(t))return null;
  if(/outside|disari/.test(t))return {action:'exit'};
  const room=matchRoom(s,text);
  if(room)return {action:'visit',room:room.name};
  const obj=Object.keys(objects).find(k=>t.includes(fold(objects[k]))||t.split(/\W+/).includes(k));
  if(obj){
    const p=playerOf(s);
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
// Player input is applied immediately. An explicit End turn is the only
// entry point for NPC turns, effect timers, the clock and AP replenishment.
export function act(s,input){
  const p=playerOf(s);
  if(!range(p))return false;
  const parts=parseLine(input.text??(input.say?'"'+input.say+'"':''));
  const spoken=parts.filter(e=>e.kind==='say').map(e=>e.text).join(' ');
  const narration=parts.filter(e=>e.kind==='act').map(e=>e.text).join(' ');
  const recipient=parts.length?address(s,narration+' '+spoken,input.target):null;
  const before=p.spent||0;
  let done=false,heard=false;
  function execute(move){
    if(!move?.action)return false;
    const previous=p.plan;
    const ok=perform(s,p,move,remaining(p));
    if(!ok&&!p.plan&&move.action!=='interact')p.plan=previous;
    if(ok&&input.action!=='continue')p.task=null;
    if(ok)done=true;
    return ok;
  }
  if(!parts.length)execute(input.action==='continue'?p.plan:input);
  // Speak from the tile occupied at that point in the message. A later
  // movement in the same line must not change who heard the invitation.
  for(const part of parts){
    if(part.kind==='act'){
      const move=narratedPlan(s,part.text,recipient,input.infer);
      if(move&&(!execute(move)||p.plan||move.action==='end'))continue;
    }
    const witnesses=record(s,p,part.text,part.kind,recipient?.id);
    if(!recipient||!witnesses.has(recipient.id))continue;
    if(part.kind==='say')heard=true;
    // Delivery is captured here, not re-tested after the player moves.
    const previous=s.pending[recipient.id];
    const line=previous?.from===p.id?previous:{from:p.id,speech:'',actions:''};
    const field=part.kind==='say'?'speech':'actions';
    line[field]=(line[field]+' '+part.text).trim().slice(-2400);
    // Preserve the latest directive separately from earlier conversation.
    const directive=interruption(part.text);
    const room=invitation(s,part.text);
    if(directive||room){
      line.directive=directive||'visit';
      line.room=directive?undefined:room.name;
    }
    s.pending[recipient.id]=line;
  }
  if(spoken&&!heard)record(s,null,'Your words did not reach the intended listener.');
  if(parts.length||done||before!==p.spent)p.acted=true;
  return done||parts.length>0;
}
export function control(s,id){
  const a=s.people[id];
  if(!a||a===playerOf(s))return false;
  s.node=a.node;s.controlled=id;delete s.pending[id];
  return true;
}
export function removeActor(s,id){
  const a=s.people[id];
  if(!a||a===playerOf(s))return false;
  if(session(s,a))endActivity(s,a,'left the world');
  for(const entry of s.log)if(entry.from===id)entry.name=a.name;
  s.order=s.order.filter(k=>k!==id);delete s.people[id];delete s.pending[id];
  for(const b of Object.values(s.people)){
    delete b.relations[id];delete b.locked['bond:'+id];
    if(b.plan?.target===id){
      if(b.plan.action==='interact')failedActivity(s,b,b.plan.label,a,'partner left');
      cancelRoute(s,b);
    }
    if(s.pending[b.id]?.from===id)delete s.pending[b.id];
    for(const e of b.memory)if(e.from===id)e.name=a.name;
  }
  return true;
}

// Local agendas keep running outside the controlled character's line of sight.
// Each step has its own arrival event, deadline for the next step and location.
const routines={
  alice:[['Balcony','Bring in the basil','collects a handful of basil.'],['Kitchen','Deliver the herbs','sets the basil beside the sink.'],['Sitting room','Check the window latch','checks the latch against the wind.'],['Living room','Look for the missing puzzle piece','finds a puzzle piece under the sofa.']],
  katie:[['Kitchen','Prepare supper','puts a pot of soup on the stove.'],['Living room','Set out the bowls','sets bowls on the table.'],['Bedroom 2','Look for the recipe book','finds an old recipe in a drawer.']]
};
function ambient(s,a,t){
  if(t<(a.nextTask||4))return;
  const route=s.world==='home'?routines[a.id]:null;
  const step=a.stage||0;
  if(route){
    const [room,goal,result]=route[step%route.length];
    if(zones(s).some(z=>z.name===room))return {room,goal,result};
  }
  const possible=zones(s).filter(z=>!z.builtin&&zoneAt(s,a)!==z);
  if(possible.length){
    const room=possible[(step+s.order.indexOf(a.id))%possible.length];
    return {room:room.name,goal:'Visit '+room.name,result:'looks around '+room.name+'.'};
  }
  if(s.world==='home'){
    const alternate=zones(s).filter(z=>zoneAt(s,a)!==z&&['Living room','Kitchen','Sitting room','Balcony'].includes(z.name));
    const room=alternate[(step+s.order.indexOf(a.id))%alternate.length];
    if(room)return {room:room.name,goal:'Spend time in '+room.name,result:'takes a moment to look around.'};
  }
  if(t<10)return;
  const tasks=[['table','Check the tables','straightens a place setting.'],['bar','Check the counter','tidies the counter.'],['plant','Tend the plants','checks the soil.'],['fire','Tend the fire','checks the embers.'],['well','Fetch water','fills a flask.']];
  for(let i=0;i<tasks.length;i++){
    const [object,goal,result]=tasks[(step+i+s.order.indexOf(a.id))%tasks.length];
    for(let x=a.x-12;x<=a.x+12;x++)for(let y=a.y-12;y<=a.y+12;y++)
      if(tile(s,x,y)?.obj===object)return {object,x,y,goal,result};
  }
}
function cancelRoute(s,a){
  if(a.task)a.goal=a.task.previousGoal||'';
  a.task=null;a.plan=null;
  a.nextTask=s.rounds[a.node]+2;
}
function beginTask(s,a,task){
  const previousGoal=a.task?.previousGoal??a.goal;
  a.goal=task.goal;
  a.task={...task,previousGoal,started:s.turn};
  a.plan={action:'visit',room:task.room,object:task.object,x:task.x,y:task.y};
}
function finishTask(s,a,t){
  const task=a.task;
  if(!task)return;
  if(task.result)record(s,a,task.result,'act');
  remember(a,task.goal+' — completed on turn '+s.turn+'.',s.turn);
  a.goal=task.nextGoal||('Finished: '+task.goal);
  a.nextTask=t+3;
  if(task.result)a.stage=(a.stage||0)+1;
  a.task=null;
}
function pursue(s,a,t){
  const ok=perform(s,a,a.plan,remaining(a));
  if(!ok&&a.task){
    a.task.blocked=(a.task.blocked||0)+1;
    if(a.task.blocked>=3||!a.plan){
      a.goal='Find another way to '+a.task.goal.toLowerCase();
      a.task=null;a.plan=null;a.nextTask=t+2;
    }
  }else if(ok&&!a.plan)finishTask(s,a,t);
}
export async function advance(s,input={},model){
  if(input.action||input.text||input.say)act(s,input);
  const p=playerOf(s),cast=cycle(s);
  const t=++s.rounds[s.node],check=s.options.interval>0&&t%s.options.interval===0;
  progress(s);
  if(!p.acted&&!session(s,p))record(s,null,p.name+(range(p)?(p.name==='You'?' wait a moment.':' waits a moment.'):(p.name==='You'?' are asleep.':' is asleep.')));
  for(const a of cast){
    if(a.plan?.target&&s.people[a.plan.target]?.node!==a.node){
      if(a.plan.action==='interact')failedActivity(s,a,a.plan.label,s.people[a.plan.target],'partner left');
      cancelRoute(s,a);
    }
  }
  const eligible=cast.filter(a=>range(a)&&!a.acted);
  const priority=eligible.filter(a=>s.pending[a.id]||partner(s,a)===p||a.lastActivity?.turn===s.turn);
  priority.sort((a,b)=>Number(!!s.pending[b.id])-Number(!!s.pending[a.id]));
  const scheduled=new Set(priority.slice(0,s.options.budget));
  for(let i=0;scheduled.size<s.options.budget&&i<eligible.length;i++)scheduled.add(eligible[(t-1+i)%eligible.length]);
  const fresh=new Set();
  for(const a of cast){
    if(!range(a)||a.acted)continue;
    const line=s.pending[a.id],speaker=s.people[line?.from]||p;
    const message=line?.speech||line?.actions||'';
    const interrupt=line?.directive==='visit'?null:line?.directive||interruption(message);
    const requested=interrupt?null:line?.room?zones(s).find(z=>z.name===line.room):invitation(s,message);
    const active=session(s,a);
    const justEnded=a.lastActivity?.status==='ended'&&a.lastActivity.turn===s.turn;
    let d;
    if(model&&scheduled.has(a))d=await model(s,a,!!line,check);
    // Resolve a new instruction before touching the old route, including
    // when a model merely acknowledges a change with a wait response.
    if(interrupt&&d?.accept!==false){
      const recall=interrupt==='recall'&&speaker.node===a.node;
      if(active&&(endsActivity(message)||recall))endActivity(s,a,'by request');
      cancelRoute(s,a);
      const speech=d?.say||(recall?'Coming back.':'I’ll stop here.');
      d={...d,action:recall?'approach':'cancel',target:speaker.id,say:speech,goal:''};
    }
    if(justEnded&&d?.action==='interact'&&d.target===a.lastActivity.with)d={action:'wait'};
    const completed=a.lastActivity?.status==='completed'&&a.lastActivity.turn===s.turn;
    if(completed&&d?.action==='interact'&&a.lastActivity.with===d.target&&a.lastActivity.name===d.label)d={action:'wait'};
    if(!d&&completed)d={action:'wait',act:'acknowledges the '+a.lastActivity.name+'.'};
    if(!d&&active&&!interrupt&&!requested)d=localActivity(s,a);
    const agrees=d&&(d.accept===true||d.accept!==false&&d.action==='wait'
      &&!/\b(no|not|later|but|can[’']t|won[’']t|ama|sonra|hayir)\b/i.test(fold(d.say||''))
      &&/^(okay|ok\b|yes|sure|of course|all right|let[’']s|tamam|olur|hadi|i[’']ll (come|go|meet|follow|be (right )?there))/i.test(d.say||''));
    if(!active&&!justEnded&&!completed&&!interrupt&&!requested&&line&&
      (!d||d.action==='wait'&&d.accept!==false&&(agrees||!d.say&&!d.act))){
      const definition=activityCue(line.actions||'',s)||activityCue(line.speech||'',s);
      if(definition&&perceives(s,a,speaker,10))d={...d,action:'interact',target:speaker.id,label:definition.name,definition};
    }
    if(!d&&requested)d={action:'visit',room:requested.name,target:speaker.id,say:s.retry%2?'I’ll meet you there.':'All right, let’s go.'};
    if(!d&&justEnded&&!requested)d={action:'wait',act:'pauses after '+a.lastActivity.name+'.'};
    if(!d&&!line&&a.plan){pursue(s,a,t);continue}
    if(!d&&!line){
      const task=ambient(s,a,t);
      if(task){beginTask(s,a,task);pursue(s,a,t);continue}
    }
    d ||= scripted(s,a,!!(line?.speech||requested||/in your hair|sacinda/.test(fold(message))),message,speaker);
    if(d===a.plan){pursue(s,a,t);continue}
    // All narrative fragments happen at the current tile. Only the validated
    // intent below may change position, create an activity or touch an object.
    const parts=d.parts?.length?[...d.parts]:modelReply(d).parts;
    if(d.say&&!parts.some(o=>o.kind==='say'))parts.push({kind:'say',text:d.say});
    const listener=s.people[d.target];
    let heard=false;
    for(const part of parts){
      const audience=record(s,a,part.text,part.kind,d.target);
      if(part.kind==='say'&&audience.has(d.target))heard=true;
    }
    if(heard&&listener&&listener!==a&&!listener.locked['bond:'+a.id]){
      const r=relation(listener,a.id).slice();
      r[6]=Math.min(100,r[6]+1);listener.relations[a.id]=r;
    }
    if(d.remember)remember(a,d.remember,s.turn);
    if(d.relationship)shiftBond(s,a,d.relationship);
    if(d.mood)a.mood=d.mood;
    if(d.goal&&d.action==='wait'&&!a.task)a.goal=d.goal;
    if(check&&!a.locked.effects&&d.effect&&!a.effects.some(e=>e.id===d.effect)){
      addEffect(s,a,d.effect);fresh.add(a.id+'|'+d.effect);
    }
    const room=d.action==='visit'&&d.room?d.room:requested&&agrees?requested.name:null;
    if(room){
      beginTask(s,a,{room,requestedBy:line?.from,goal:d.goal||'Go to '+room,nextGoal:d.nextGoal});
      pursue(s,a,t);
    }else if(d.action==='visit'&&d.object){
      beginTask(s,a,{object:d.object,x:d.x,y:d.y,goal:d.goal||'Go to the '+objects[d.object].toLowerCase(),nextGoal:d.nextGoal});
      pursue(s,a,t);
    }else if(d.action==='wait'){
      if(a.plan)pursue(s,a,t);
      else if(!session(s,a)&&!justEnded&&!line&&!d.say&&!d.act&&!d.goal){
        const task=ambient(s,a,t);
        if(task){beginTask(s,a,task);pursue(s,a,t)}
      }
    }else{
      if(a.task)cancelRoute(s,a);
      if(d.goal)a.goal=d.goal;
      perform(s,a,d,remaining(a));
    }
  }
  for(const a of [p,...cast]){
    a.effects=a.effects.filter(e=>fresh.has(a.id+'|'+e.id)||--e.left>0);
    if(check&&!a.locked.effects&&a.plan&&!a.effects.some(e=>e.id==='tired'))addEffect(s,a,'tired');
  }
  reconcile(s);
  for(const a of Object.values(s.people)){delete a.spent;delete a.acted}
  for(const a of [p,...cast])delete s.pending[a.id];
  s.turn++;delete s.retry;
}
