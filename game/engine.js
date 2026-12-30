import {writeScene} from './writing.js';
import {capture,changes} from './changes.js';
import {schedule,batches,deliveredRequest} from './schedule.js';
import {routine,spread,progressJob,learn,localAction,updateNeeds,satisfy,transfer,socialSnapshot} from './life.js';
import {sees} from './vision.js';
import {queuePart} from './journal.js';
import {identity,mainId,tick,turnTo} from './scene.js';
import {cleanAction,rememberAction,namedAction,temporaryAction} from './actions.js';
import {inReach,session,sessions,endAll,partner,activityCue,startActivity,endActivity,failedActivity,reconcile,progress,interruption,endsActivity} from './interactions.js';
import {zones,invitation,matchRoom} from './rooms.js';
import {chance} from './hearing.js';
import {walkable,pathTo,route,roomPath,swapStep,interactionPath} from './navigation.js';
import {interact} from './objects.js';
export {walkable,pathTo,route} from './navigation.js';
import {seats} from './house.js';
import {parseLine,remember,shiftBond,modelReply,hasNarration,physicalBeat} from './roleplay.js';
import {locationName,SIZE,nodes,objects,playerOf,local,tile,paint,inBounds,dirs,distance,occupant,record,relation} from './world.js';

export const maxAP=s=>Number.isSafeInteger(s?.options?.maxAP)&&s.options.maxAP>0?s.options.maxAP:6;
export function range(a,s){
  const has=id=>a.effects.some(e=>e.id===id);
  return has('sleep')?0:has('leg')?1:Math.max(1,maxAP(s)-2*has('tired')-3*has('wound')-has('drunk'));
}
export const remaining=(a,s)=>Math.max(0,range(a,s)-(a.spent||0));
// Freeze the remaining count so switching an effect back to timed is reversible.
// Only new applications inherit the catalog setting.
export function addEffect(s,a,id,left,infinite=s.catalog.effects[id]?.infinite===true){
  if(!Object.hasOwn(s.catalog.effects,id))return;
  const amount=Math.max(1,Math.min(9999,Math.trunc(Number(left))||s.catalog.effects[id].duration));
  const old=a.effects.find(e=>e.id===id);
  if(old){
    if(!old.infinite)old.left=Math.max(old.left,amount);
    if(infinite)old.infinite=true;
  }else a.effects.push({id,left:amount,...(infinite?{infinite:true}:{})});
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
export function perform(s,a,plan,budget=range(a,s),c){
  const ok=executePlan(s,a,plan,budget,c);
  if(c&&ok&&!a.plan)satisfy(a,c,plan.verb||plan.action);
  return ok;
}
function executePlan(s,a,plan,budget,c){
  if(!plan||!range(a,s))return false;
  if(plan.action==='end'){
    const pair=plan.activityKey?sessions(s,a).find(q=>q.key===plan.activityKey):session(s,a);
    if(plan.activityKey&&!pair)return false;
    return endActivity(s,a,undefined,pair);
  }
  if(plan.action==='self'||plan.action==='interact'&&plan.definition?.self){
    const def=plan.definition||namedAction(s,plan.label);
    if(!def)return false;
    const done=startActivity(s,a,null,def.name,{...def,self:true});
    if(done&&def.name==='Brushing Teeth')satisfy(a,c,'wash');
    return done;
  }
  const resuming=plan===a.plan;
  a.plan=null;
  const b=local(s).find(p=>p.id===plan.target && p!==a);
  const action=plan.action;
  const act=t=>record(s,a,t,'act',b?.id);
  if(action==='wait')return true;
  if(action==='give'||action==='consume')return transfer(s,a,plan,c);
  if(action==='cancel'){cancelRoute(s,a);return true}
  if(action==='interact'){
    if(!b||!plan.label)return false;
    const definition=resuming&&plan.definition?plan.definition:
      rememberAction(s,plan.definition||namedAction(s,plan.label)||temporaryAction(plan.label));
    plan={...plan,definition:cleanAction(definition),label:definition.name};
  }
  if(action==='stand'){a.lying=false;a.seated=false;act('stands up.');return true}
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
    const {minDistance,maxDistance}=plan.definition;
    const valid=q=>inReach(s,{...q,node:a.node},b,plan.definition);
    if(valid(a))path=[];
    else{
      // For a close activity outside the band, prefer the neighboring tile
      // when it is reachable this turn. Otherwise stop at the first valid tile.
      if(minDistance===0&&maxDistance===3){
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
  if(action==='use'&&c?.flags.staged&&plan.verb==='cook'&&plan.object==='oven'){
    if(distance(a,plan)!==1||tile(s,plan.x,plan.y)?.obj!=='oven')return false;
    (a.life??={}).job={x:plan.x,y:plan.y,node:a.node,left:2};
    act('starts preparing a meal at the stove.');return true;
  }
  if(action==='use'&&c&&plan.verb==='toilet'&&distance(a,plan)===1&&tile(s,plan.x,plan.y)?.obj==='toilet'){
    act('uses the toilet.');return true;
  }
  if(action==='use')return interact(s,a,plan);
  if(action==='visit'&&plan.room)act('arrives in '+plan.room+'.');
  if(action==='hug'&&b&&distance(a,b)===1){
    act('shares a hug with '+(b.id===mainId(s)?'you':identity(s,b))+'.');
    a.mood='Happy';bond(a,b);bond(b,a);
  } else if(action==='sit'||action==='eat'){
    a.seated=true;a.lying=false;act(action==='sit'?'sits down.':'sits at the table and starts eating.');
  } else if(action==='away')act('takes several steps back.');
  else if(action==='exit')act('steps through the door.');
  else if(action==='approach'&&path.length)act(b.id===mainId(s)?'steps closer to you.':'steps closer to '+identity(s,b)+'.');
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
  endAll(s,a,'left the region');
  Object.assign(a,dest,{node,plan:null,seated:false,lying:false,task:null});s.node=node;
  record(s,null,(a.id===mainId(s)?'You arrive at ':identity(s,a)+' arrives at ')+nodes(s)[node].name+'.');return true;
}
export const fold=str=>str.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
export function cycle(s){
  const cast=local(s),i=cast.indexOf(playerOf(s));
  return [...cast.slice(i+1),...cast.slice(0,i)];
}
export function address(s,message,id){
  const cast=cycle(s);
  const named=cast.find(a=>a.id===id)||cast.find(a=>fold(message).includes(fold(identity(s,a))));
  if(named)return named;
  const p=playerOf(s);
  if(partner(s,p))return partner(s,p);
  if(interruption(message)){
    const directed=cast.find(a=>a.task?.requestedBy===p.id||s.pending[a.id]?.from===p.id);
    if(directed)return directed;
  }
  return cast.filter(a=>chance(s,a,playerOf(s))>0&&range(a,s)).sort((a,b)=>distance(a,playerOf(s))-distance(b,playerOf(s)))[0];
}
// Match a player's explicit action, never a noun, a reported request or a
// passing mention of a destination. Dialogue and User prose bypass this path.
function narratedPlan(s,text,target,infer){
  if(s.options.chatActions===false)return;
  const p=playerOf(s),t=fold(text).trim().replace(/[.!…]+$/u,'').replaceAll('’',"'");
  if(!t||/[?!.]/.test(t)||/\b(?:not|never|don't|didn't|won't|wouldn't|can't|maybe|if|whether|gitme|gitmiyorum)\b/u.test(t))return;
  const name=fold(identity(s,p));
  const body=t.startsWith(name+' ')?t.slice(name.length+1):t.replace(p.id===mainId(s)?/^(?:i|you) +/:/^i +/,'');
  if((session(s,p)||p.plan?.action==='interact')&&/^(?:stop|end|quit|finish|let go|birak|bitir|dur)(?: (?:it|this|the activity))?$/.test(body))return {action:'end'};
  const other=target&&fold(identity(s,target));
  const startsWithOther=other&&body.startsWith(other+' ile ');
  const activity=startsWithOther?body.slice(other.length+5):body;
  const definition=activityCue(activity,s);
  if(definition){
    const aliases=[definition.name,...(definition.aliases||'').split(',')].map(v=>fold(v.trim())).filter(Boolean);
    const clean=activity.replace(/^(?:start|begin) /,'');
    const explicit=aliases.some(v=>clean===v||clean.startsWith(v+' '))||
      /^(?:thumb wrestl|arm wrestl|danc(?:e|ing) with |play(?:ing)? chess|hold(?:ing)? hands|shake hands)/.test(clean);
    if(explicit&&definition.self)return {action:'self',definition,label:definition.name};
    if(explicit&&target&&(!infer||namedAction(s,definition.name)))
      return {action:'interact',target:target.id,label:definition.name,definition};
  }
  if(/^(?:(?:lie|lay) down(?: on (?:the )?bed)?|lie on (?:the )?bed|go to bed|get into bed|yataga yat|uzan)$/.test(body)){
    const path=route(s,p,q=>tile(s,q.x,q.y).obj==='bed'&&(!occupant(s,q.x,q.y)||occupant(s,q.x,q.y)===p));
    if(path){const {x,y}=path.at(-1)||p;return {action:'use',object:'bed',verb:'rest',x,y}}
    return;
  }
  if(/^(?:(?:stand|stands|stood) up|ayaga kalk)$/.test(body))return {action:'stand'};
  if(/^(?:(?:sit|sits|sat)(?: down)?(?: (?:on|in|at) (?:the |a )?(?:chair|table|sofa|bench))?|otur|oturuyorum)$/.test(body))return {action:'sit'};
  if(target&&/^(?:hug|hugs|hugged|embrace|embraced)(?: |$)/.test(body)&&
    ['',other,'her','him','them'].includes(body.replace(/^\w+\s*/,'')))return {action:'hug',target:target.id};
  if(target&&/^(?:step back|steps back|back away|walk away)$/.test(body))return {action:'away',target:target.id};
  const move=body.match(/^(?:(?:walk(?:ed|s)?|move(?:d|s)?|go|went|run|head(?:ed|s)?) (?:to|towards?|into|over to|for) |approach(?:ed|es)? )(.+)$/);
  const turkish=body.match(/^(.+?) (?:dogru )?(?:yuru|yuruyorum|yurudum|yaklas|yaklasiyorum|git|gidiyorum)$/);
  if(/^(?:go|walk|run|head) outside$|^disari (?:cik|git)$/.test(body))return {action:'exit'};
  if(!move&&!turkish)return;
  const dest=(move||turkish)[1].replace(/^(?:the|a|an) /,'').trim();
  if(target&&(dest===other||['him','her','them'].includes(dest)||turkish&&[other+"'a",other+"'e",other+"'ya",other+"'ye"].includes(dest)))
    return {action:'approach',target:target.id};
  const room=zones(s).find(r=>fold(r.name)===dest)||
    (turkish&&/^(?:mutfaga|banyoya|tuvalete|salona|balkona|koridora|yatak odasina|oturma odasina)$/.test(dest)&&matchRoom(s,dest));
  if(room)return {action:'visit',room:room.name};
  const obj=Object.keys(objects).find(k=>dest===fold(objects[k])||dest===k);
  if(obj){
    const positions=[];
    for(let x=p.x-10;x<=p.x+10;x++)for(let y=p.y-10;y<=p.y+10;y++){
      if(tile(s,x,y)?.obj===obj&&sees(s,p,{x,y,node:p.node}))positions.push({x,y});
    }
    positions.sort((a,b)=>distance(p,a)-distance(p,b));
    if(positions[0])return {action:'visit',object:obj,...positions[0]};
  }
}
// Player input is applied immediately. An explicit End turn is the only
// entry point for NPC turns, effect timers, the clock and AP replenishment.
export function act(s,input,c){
  const prior=capture(s,local(s));
  const result=playerAction(s,input,c);
  changes(s,prior,input.text?.slice(0,150)||input.verb||input.action||'Player action');
  return result;
}
function playerAction(s,input,c){
  const p=playerOf(s);
  if(!range(p,s))return false;
  const batch=s.sequence+1;
  const parts=parseLine(input.text??(input.say?'"'+input.say+'"':''));
  const spoken=parts.filter(e=>e.kind==='say').map(e=>e.text).join(' ');
  const narration=parts.filter(e=>e.kind==='act').map(e=>e.text).join(' ');
  const recipient=parts.length?address(s,narration+' '+spoken,input.target):null;
  // A nearby witness can receive a line without becoming the named addressee.
  const directed=recipient&&(input.target===recipient.id||session(s,p)&&partner(s,p)?.id===recipient.id||
    fold(narration+' '+spoken).includes(fold(identity(s,recipient))));
  const before=p.spent||0;
  let done=false,heard=false;
  function execute(move){
    if(!move?.action)return false;
    const previous=p.plan;
    const ok=perform(s,p,move,remaining(p,s),c);
    if(!ok&&!p.plan&&move.action!=='interact')p.plan=previous;
    if(ok&&input.action!=='continue'&&move.action!=='self')p.task=null;
    if(ok)done=true;
    return ok;
  }
  if(!parts.length)execute(input.action==='continue'?p.plan:input);
  // Speak from the tile occupied at that point in the message. A later
  // movement in the same line must not change who heard the invitation.
  for(const part of parts){
    if(part.kind==='act'){
      const move=narratedPlan(s,part.text,recipient,input.infer);
      if(move&&(!execute(move)||p.plan||move.action==='end')){
        // Preserve the typed line without reporting uncompleted movement as
        // a witnessed fact or queueing the attempted action for a reply.
        record(s,p,part.text,'intent');
        continue;
      }
    }
    const witnesses=record(s,p,part.text,part.kind,recipient?.id);
    if(!recipient||!witnesses.has(recipient.id)||!['say','act'].includes(part.kind))continue;
    if(part.kind==='say')heard=true;
    // Delivery is captured here, not re-tested after the player moves.
    const previous=s.pending[recipient.id];
    const line=previous?.from===p.id?previous:{from:p.id,speech:'',actions:''};
    line.directed=!!(line.directed||directed);
    queuePart(s,line,{...part,id:s.sequence});
    s.pending[recipient.id]=line;
  }
  for(let i=s.log.length-1;i>=0&&s.log[i].id>=batch;i--)s.log[i].batch=batch;
  if(spoken&&!heard)record(s,null,(p.id===mainId(s)?'Your':identity(s,p)+'’s')+' words did not reach the intended listener.');
  if(parts.length||done||before!==p.spent)p.acted=true;
  return done||parts.length>0;
}
export function teleport(s,id,x,y){
  const a=s.people[id],obj=tile(s,x,y)?.obj;
  if(!a||!Number.isInteger(x)||!Number.isInteger(y)||!walkable(s,x,y,a)||obj==='door'||occupant(s,x,y))return false;
  endAll(s,a,'teleported');
  cancelRoute(s,a);
  Object.assign(a,{x,y,node:s.node,seated:seats.includes(obj),lying:obj==='bed'});
  for(const b of Object.values(s.people))if(b.plan?.target===a.id&&b.node!==a.node)cancelRoute(s,b);
  reconcile(s);
  return true;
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
  if(s.mainCharacter===id)delete s.mainCharacter;
  endAll(s,a,'left the world');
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
function pursue(s,a,t,c){
  const ok=perform(s,a,a.plan,remaining(a,s),c);
  if(!ok&&a.task){
    a.task.blocked=(a.task.blocked||0)+1;
    if(a.task.blocked>=3||!a.plan){
      a.goal='Find another way to '+a.task.goal.toLowerCase();
      a.task=null;a.plan=null;a.nextTask=t+2;
    }
  }else if(ok&&!a.plan)finishTask(s,a,t);
  return ok;
}
// Inspect the delivered fragments after visibility, hearing and real world
// actions have resolved. Never re-roll hearing or replay a model command.
function finishReply(s,a,batch,action){
  const delivered=s.log.filter(e=>e.id>=batch&&e.from===a.id);
  if(!delivered.length||delivered.some(hasNarration))return;
  const first=delivered[0],subject=mainId(s)===a.id?'You':identity(s,a);
  const player=playerOf(s);
  if(s.options.rp&&a!==player&&!sees(s,player,a))return;
  if(sees(s,player,a)){
    record(s,a,physicalBeat(a,subject,s.turn,action),'act',first.to);
    return;
  }
  // The player heard something but could not see the actor. Describe
  // only what reached the player, without exposing the hidden gesture.
  const speech=delivered.find(e=>e.kind==='say');
  const text=speech?subject+(subject==='You'?' speak':' speaks')+
    (/\?$/u.test(speech.text)?' with a slight rise in pitch.':' from out of sight.'):
    'The sound fades before its source comes into view.';
  const entry={...first,id:++s.sequence,kind:'act',text};
  s.log.push(entry);
  if(s.log.length>180)s.log.shift();
}
export async function advance(s,input={},model,director,report){
  const c=director?.version===2?director:null;
  if(typeof model!=='function')throw Error('AI connection required. Open Settings.');
  if(input.action||input.text||input.say)act(s,input,c);
  const p=playerOf(s),cast=cycle(s);
  const prior=capture(s,[p,...cast]),causes=new Map();
  const t=++s.rounds[s.node],check=s.options.interval>0&&t%s.options.interval===0;
  progress(s);
  const waiting=!p.acted&&!partner(s,p);
  if(waiting&&!session(s,p)){
    const you=mainId(s)===p.id;
    record(s,null,(you?'You':identity(s,p))+(range(p,s)?(you?' wait a moment.':' waits a moment.'):(you?' are asleep.':' is asleep.')));
  }
  for(const a of cast){
    if(a.plan?.target&&s.people[a.plan.target]?.node!==a.node){
      if(a.plan.action==='interact')failedActivity(s,a,a.plan.label,s.people[a.plan.target],'partner left');
      cancelRoute(s,a);
    }
  }
  const eligible=cast.filter(a=>range(a,s)&&!a.acted);
  let scheduled;
  if(c)scheduled=schedule(s,eligible,p,t,c,waiting?(input.target||''):null);
  else{
    const priority=eligible.filter(a=>s.pending[a.id]||partner(s,a)===p||a.lastActivity?.turn===s.turn);
    priority.sort((a,b)=>Number(!!s.pending[b.id])-Number(!!s.pending[a.id]));
    scheduled=new Set(priority.slice(0,s.options.budget));
    for(let i=0;scheduled.size<s.options.budget&&i<eligible.length;i++)scheduled.add(eligible[(t-1+i)%eligible.length]);
  }
  const generate=c?batches(s,scheduled,check,model,c):null;
  const fresh=new Set(),answered=new Set();
  const order=c?[...scheduled,...cast.filter(a=>!scheduled.has(a))]:cast;
  for(const a of order){
    if(!range(a,s)||a.acted)continue;
    const line=deliveredRequest(s,a,c);
    if(!line&&c&&s.pending[a.id])delete s.pending[a.id];
    const speaker=s.people[line?.from]||p;
    const message=line?.speech||line?.actions||'';
    const interrupt=line?.directive==='visit'?null:line?.directive||interruption(message);
    const requested=interrupt?null:line?.room?zones(s).find(z=>z.name===line.room):invitation(s,message);
    const active=session(s,a);
    const justEnded=a.lastActivity?.status==='ended'&&a.lastActivity.turn===s.turn;
    // Outside the request budget, continue accepted paths only. A pending
    // instruction waits for its recipient's model call before any more walking.
    const before=report&&socialSnapshot(a);
    let d=scheduled.has(a)?(c?await generate(a):await model(s,a,!!line,check)):null;
    if(!scheduled.has(a)||d?.deferred){
      let reason=d?.deferred?'Turn token limit':line?'Pending request':'Idle';
      if(!line){
        if(a.plan){pursue(s,a,t,c);reason='Continue route'}
        else if(c&&!active){
          if(progressJob(s,a,c))reason='Continue cooking';
          else{
            const step=localAction(s,a,c);
            if(step){
              const ok=perform(s,a,step,remaining(a,s),c);
              if(!ok){a.plan=null;a.life??={};a.life.retry=s.turn+3}
              reason=(ok?'Routine: ':'Blocked: ')+(step.verb||step.action);
            }
          }
        }
      }
      report?.(a,{local:reason,before,after:socialSnapshot(a)});
      continue;
    }
    answered.add(a);
    const requestedAction=d?.action,denied=d?.rejection;
    let applied=true;
    if(c){
      const life=a.life??={};
      life.noticed=s.sequence;life.decided=s.turn;life.lastRoutine=routine(s,a,c)?.task;
      if(['approach','away','hug','interact','give'].includes(d?.action)&&!sees(s,a,s.people[d.target])&&
          !(d.action==='approach'&&interrupt==='recall'&&speaker.id===d.target)){
        d={...d,action:'wait',rejection:'Target moved out of sight'};
      }
      if(d?.intention?.decision==='pause'){
        if(a.plan)life.paused={plan:a.plan,task:a.task};
        a.plan=a.task=null;
      }else if(d?.intention?.decision==='resume'&&life.paused&&!a.plan){
        Object.assign(a,life.paused);delete life.paused;
      }else if(['change','abandon'].includes(d?.intention?.decision)){
        delete life.paused;cancelRoute(s,a);
      }
      if(d?.action==='cancel'||d?.intention?.decision==='abandon'){
        delete life.paused;
        if(c.flags.staged)delete life.job;
      }
      if(d?.intention?.goal&&!d.goal)d.goal=d.intention.goal;
    }
    if(!d?.action)d={...d,action:'wait'};
    if(d.facing)turnTo(a,d.facing);
    if(d.action==='face')d={...d,action:'wait'};
    // Resolve a new instruction before touching the old route, including
    // when a model merely acknowledges a change with a wait response.
    if(interrupt&&d?.accept!==false){
      const recall=interrupt==='recall'&&speaker.node===a.node;
      if(active&&(endsActivity(message)||recall))endActivity(s,a,'by request');
      cancelRoute(s,a);
      d={...d,action:recall?'approach':'cancel',target:speaker.id,goal:''};
    }
    if(justEnded&&d?.action==='interact'&&d.target===a.lastActivity.with)d={action:'wait'};
    const completed=a.lastActivity?.status==='completed'&&a.lastActivity.turn===s.turn;
    if(completed&&d?.action==='interact'&&a.lastActivity.with===d.target&&a.lastActivity.name===d.label)d={action:'wait'};
    const agrees=d&&(d.accept===true||d.accept!==false&&d.action==='wait'
      &&!/\b(no|not|later|but|can[’']t|won[’']t|ama|sonra|hayir)\b/i.test(fold(d.say||''))
      &&/^(okay|ok\b|yes|sure|of course|all right|let[’']s|tamam|olur|hadi|i[’']ll (come|go|meet|follow|be (right )?there))/i.test(d.say||''));
    if(!active&&!justEnded&&!completed&&!interrupt&&!requested&&line&&
      d.action==='wait'&&agrees){
      const definition=activityCue(line.actions||'',s)||activityCue(line.speech||'',s);
      if(definition&&!definition.self&&sees(s,a,speaker))d={...d,action:'interact',target:speaker.id,label:definition.name,definition};
    }
    // All narrative fragments happen at the current tile. Only the validated
    // intent below may change position, create an activity or touch an object.
    const parts=d.parts?.length?[...d.parts]:modelReply(d).parts;
    const listener=s.people[d.target];
    let heard=false;
    const batch=s.sequence+1;
    const sources=line?.events?.map(e=>e.id)||[];
    for(const part of parts){
      const audience=record(s,a,part.text,part.kind,d.target);
      sources.push(s.sequence);
      if(c?.on.memory&&c.on.hearing&&c.flags.gossip&&c.flags.journal&&c.flags.rumor&&d.shareRumor&&part.kind==='say')
        spread(s,a,audience,part.text);
      if(part.kind==='say'&&audience.has(d.target))heard=true;
    }
    if(s.options.allowControl&&d.playerResponse&&sees(s,a,p)&&range(p,s))
      writeScene(s,p.id,d.playerResponse,a.id,false);
    if(heard&&listener&&listener!==a&&!listener.locked['bond:'+a.id]&&(!c||c.on.relations&&c.flags.bonds)){
      causes.set(listener.id,{...causes.get(listener.id),familiar:a.id,needs:'Conversation and elapsed time'});
      const r=relation(listener,a.id).slice();
      r[6]=Math.min(100,r[6]+1);listener.relations[a.id]=r;
    }
    if(c){
      learn(s,a,c,d,sources,locationName(s,a));
      if(heard&&listener){satisfy(a,c,'talk');satisfy(listener,c,'talk')}
    }
    if(d.remember)remember(a,d.remember,s.turn,{sources});
    if(d.relationship&&shiftBond(s,a,d.relationship))causes.set(a.id,{...causes.get(a.id),target:d.relationship.target,
      reason:d.relationship.reason||line?.actions?.slice(0,160)||line?.speech?.slice(0,160)||parts[0]?.text.slice(0,160)||'Interaction'});
    const current=causes.get(a.id)||{};
    if(heard||d.needChanges||!['wait','cancel'].includes(d.action)){
      current.needs=(heard?'Conversation':d.needChanges?'Scene response':d.verb||d.action)+' and elapsed time';
      causes.set(a.id,current);
    }
    if(d.mood)a.mood=d.mood;
    if(d.goal&&d.action==='wait'&&!a.task&&d.intention?.decision!=='pause')a.goal=d.goal;
    if(check&&!a.locked.effects&&d.effect&&!a.effects.some(e=>e.id===d.effect)){
      addEffect(s,a,d.effect);fresh.add(a.id+'|'+d.effect);
    }
    if(c&&d.action==='wait'&&d.intention?.decision!=='pause'&&!active&&!line)progressJob(s,a,c);
    const room=d.action==='visit'&&d.room?d.room:requested&&agrees?requested.name:null;
    if(room){
      beginTask(s,a,{room,requestedBy:line?.from,goal:d.goal||'Go to '+room,nextGoal:d.nextGoal});
      applied=pursue(s,a,t,c);
    }else if(d.action==='visit'&&d.object){
      beginTask(s,a,{object:d.object,x:d.x,y:d.y,goal:d.goal||'Go to the '+objects[d.object].toLowerCase(),nextGoal:d.nextGoal});
      applied=pursue(s,a,t,c);
    }else if(d.action==='self'){
      applied=perform(s,a,d,remaining(a,s),c);
    }else if(d.action==='wait'){
      if(a.plan)applied=pursue(s,a,t,c);
    }else{
      if(a.task)cancelRoute(s,a);
      if(d.goal)a.goal=d.goal;
      applied=perform(s,a,d,remaining(a,s),c);
    }
    finishReply(s,a,batch,d.action);
    report?.(a,{requestedAction,resolved:d.action,validation:d.rejection||denied||(applied?'Accepted':'Blocked by game rules'),
      before,after:socialSnapshot(a),delivered:s.log.filter(e=>e.id>=batch&&e.from===a.id).map(e=>e.text)});
    for(let i=s.log.length-1;i>=0&&s.log[i].id>=batch;i--)s.log[i].batch=batch;
  }
  for(const a of [p,...cast]){
    a.effects=a.effects.filter(e=>e.infinite||fresh.has(a.id+'|'+e.id)||--e.left>0);
    if(check&&!a.locked.effects&&a.plan&&!a.effects.some(e=>e.id==='tired'))addEffect(s,a,'tired');
  }
  reconcile(s);
  for(const a of answered)delete s.pending[a.id];
  if(c){
    if(!p.acted&&!session(s,p)&&range(p,s))progressJob(s,p,c);
    updateNeeds(s,[p,...cast],c);
  }
  for(const a of Object.values(s.people)){delete a.spent;delete a.acted}
  changes(s,prior,'Turn resolution and elapsed time',causes);
  tick(s);s.turn++;delete s.retry;
  if(c&&waiting&&!answered.size){
    if(!eligible.length)return 'No awake NPC available in this region.';
    if(!c.background)return 'No AI call · Background responses set to 0.';
    if(!c.flags.aiOnWait)return 'Local wait · AI on empty End Turn is off.';
    if(!c.flags.initiative)return 'Local wait · Select an NPC or enable initiative.';
  }
}
