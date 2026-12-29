import {factText} from './perspective.js';
import {traitRows,meaning,setTrait,shiftCustom} from './traits.js';
import {clamp,clean,rates,kinds,personality} from './director.js';
import {record,distance,tile,relation} from './world.js';
import {sees} from './vision.js';
import {zones,zoneAt,threshold} from './rooms.js';
import {audible} from './roleplay.js';

export function weather(s,c){
  if(c.climate!=='auto')return c.climate;
  const period=Math.floor((s.time?.minutes??1170)/180);
  return ['clear','fog','rain','clear','clear','storm','rain','snow','clear'][(period*5+3)%9];
}
const relief={eat:'hunger',drink:'thirst',rest:'fatigue',wash:'hygiene',read:'boredom',sit:'discomfort',
  hug:'stress',interact:'loneliness',talk:'loneliness',tend:'stress',toilet:'bladder'};
export function satisfy(a,c,action){
  const k=relief[action];
  if(!k||!c?.on.needs||!c.flags[k])return;
  const needs=(a.life??={}).needs??={};
  needs[k]=Math.max(0,(needs[k]??20)-65);
}
export function updateNeeds(s,actors,c){
  const dt=(s.time?.step??5)*c.speed/6000;
  if(!dt||!c.on.needs)return;
  for(const a of actors){
    const needs=(a.life??={}).needs??={};
    const asleep=a.lying||a.effects.some(e=>e.id==='sleep');
    const alone=c.flags.privacy&&!actors.some(b=>a!==b&&distance(a,b)<4);
    const exposed=c.on.weather&&c.flags.climateEffects&&!zoneAt(s,a)&&!threshold(tile(s,a.x,a.y,a.node)?.obj)&&['storm','rain','snow'].includes(weather(s,c));
    for(const {id,d,value} of traitRows(s,a,'needs'))if(d.rate)setTrait(a,'needs',id,value+dt*d.rate);
    for(const k in rates){
      if(!c.flags[k])continue;
      const recovering=asleep&&['fatigue','stress','discomfort'].includes(k)||k==='privacy'&&alone||k==='discomfort'&&a.seated;
      needs[k]=clamp((needs[k]??20)+dt*c.rates[k]*(recovering?-3:exposed&&k==='discomfort'?2:1));
    }
  }
}
function urgent(a,c){
  return c.on.needs?Object.entries(a.life?.needs||{}).filter(([k,n])=>c.flags[k]&&n>=c.threshold).sort((u,v)=>v[1]-u[1]):[];
}
export function routine(s,a,c){
  if(!c.on.routines)return;
  const hour=Math.floor((s.time?.minutes??1170)/60)%24;
  return a.life?.schedule?.find(r=>r.start<=r.end?hour>=r.start&&hour<r.end:hour>=r.start||hour<r.end);
}
export function localAction(s,a,c){
  if(!c.flags.autopilot||a.plan||a.task||a.life?.retry>s.turn||c.on.intentions&&a.life?.intent?.paused)return;
  const r=routine(s,a,c);
  if(r?.room&&zones(s).some(z=>z.name===r.room)&&zoneAt(s,a)?.name!==r.room)return {action:'visit',room:r.room};
  for(const [k] of urgent(a,c)){
    if(k==='hunger')return {action:'eat'};
    if(k==='discomfort'&&!a.seated)return {action:'sit'};
    const choice={thirst:['drink','fridge','bar','well'],hygiene:['wash','sink','bath','shower'],fatigue:['rest','bed'],
      boredom:['read','shelf'],stress:['tend','plant','flowers'],bladder:['toilet','toilet']}[k];
    if(!choice||k==='fatigue'&&a.lying||!c.on.vision)continue;
    for(let d=0;d<=8;d++)for(let x=a.x-d;x<=a.x+d;x++)for(let y=a.y-d;y<=a.y+d;y++){
      if(Math.max(Math.abs(a.x-x),Math.abs(a.y-y))!==d||!sees(s,a,{x,y,node:a.node}))continue;
      const object=tile(s,x,y)?.obj;
      if(choice.slice(1).includes(object))return {action:'use',verb:choice[0],object,x,y};
    }
  }
}
// A paused job stays at its original fixture. Resume only in reach.
export function progressJob(s,a,c){
  const job=a.life?.job;
  if(!job||c.on.intentions&&a.life?.intent?.paused||!c.flags.staged||job.node!==a.node||distance(a,job)!==1||a.plan)return;
  if(tile(s,job.x,job.y)?.obj!=='oven'){delete a.life.job;return}
  if(--job.left>0)record(s,a,'stirs the pan and checks the heat.','act');
  else{
    delete a.life.job;
    if(c.on.inventory&&bag(a).length<32)(a.life.items??=[]).push({id:crypto.randomUUID(),name:'Cooked meal',type:'food'});
    record(s,a,'takes the meal off the heat and serves it.','act');
  }
  return true;
}
export const bag=a=>a.life?.items||[];
export const reachable=(s,a,b)=>a!==b&&a.node===b.node&&distance(a,b)===1&&sees(s,a,b);
export function transfer(s,a,d,c){
  if(!c?.on.inventory)return false;
  const list=bag(a),i=list.findIndex(item=>item.id===d.item),b=s.people[d.target];
  if(i<0)return false;
  const item=list[i];
  if(d.action==='give'){
    if(!b||!reachable(s,a,b)||bag(b).length>=32)return false;
    ((b.life??={}).items??=[]).push(item);
    record(s,a,'gives '+item.name+' to '+b.name+'.','act',b.id);
  }else if(d.action==='consume'&&['food','drink'].includes(item.type)){
    satisfy(a,c,item.type==='food'?'eat':'drink');
    record(s,a,'consumes '+item.name+'.','act');
  }else return false;
  list.splice(i,1);return true;
}
const encoder=new TextEncoder();
function take(list,budget){
  const result=[];
  for(const e of list){
    const cost=Math.ceil(encoder.encode(JSON.stringify(e)).length/3.3)+1;
    if(cost<=budget){budget-=cost;result.push(e)}
  }
  return result;
}
function memories(s,a,c,v){
  if(!c.on.memory||!c.recall)return [];
  const words=str=>new Set(str.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]);
  const cues=words([v.place,v.request?.speech,v.request?.actions,v.self.goal,...v.nearby.map(b=>b.name),
    ...v.history.slice(-4).map(e=>e.text)].join(' '));
  const entries=[...a.facts.filter(f=>c.flags.episode&&(!f.event||c.on.hearing)).map(f=>({text:factText(s,f),turn:f.turn,kind:'episode'})),
    ...(a.life?.memories||[]).filter(f=>f.enabled!==false&&c.flags[f.kind])];
  const ranked=entries.map(f=>{
    let score=(f.importance??40)/20+(f.confidence??100)/100+3/(1+(s.turn-(f.turn??s.turn))/15);
    for(const word of words(f.text))if(cues.has(word))score+=3;
    if(v.place&&f.place===v.place)score+=1;
    return {f,score};
  }).sort((u,v)=>v.score-u.score);
  return take(ranked.slice(0,24).map(({f:{sources,...rest}})=>rest),c.recall);
}
export function sceneV2(s,a,c,v){
  const {on,flags}=c,life=a.life||{};
  if(!on.identity){
    delete v.self.characterDescription;delete v.self.traits;delete v.self.outfit;
    for(const b of v.nearby)delete b.characterDescription;
  }
  if(!on.vision)delete v.vision;
  if(!on.world)for(const key of ['worldContext','notes','direction','roomGuide'])delete v[key];
  if(!on.style){delete v.performance;delete v.pace;delete v.tone}
  if(!on.activity){delete v.currentAction;delete v.activity;delete v.route;delete v.commitment}
  if(!on.intentions){delete v.self.goal;delete v.self.motivation;delete v.commitment}
  else if(life.intent)v.intention=life.intent;
  if(on.dna){
    v.personality=personality(a,c,v.dna={});
    for(const {d,value} of traitRows(s,a,'dna')){
      v.dna[d.name]=value;
      (v.dnaGuide??={})[d.name]=meaning(d);
    }
  }
  if(!on.history)delete v.performance;
  if(!flags.effects)v.allowedEffects=[];
  if(!on.activity&&v.turnFocus.startsWith('Advance the shared'))v.turnFocus='Respond naturally.';
  if(!on.intentions&&!v.request)v.turnFocus='Respond naturally.';
  if(!on.memory||!flags.pinned)delete v.pinned;
  v.history=on.history?take(v.history.filter(e=>audible(e.kind)?on.hearing:on.vision).reverse(),c.historySize).reverse():[];
  v.recall=memories(s,a,c,v);
  if(on.needs){
    const scores=Object.entries(rates).filter(([k])=>flags[k]).map(([k])=>[k,life.needs?.[k]??20]);
    for(const {d,value} of traitRows(s,a,'needs')){
      scores.push([d.name,value]);
      (v.needGuide??={})[d.name]=meaning(d);
    }
    if(scores.length){
      v.needs=Object.fromEntries(scores.sort((u,w)=>w[1]-u[1]).map(([k,n])=>[k,Math.round(n*100)/100]));
      v.urgentAt=c.threshold;
    }
  }
  v.routine=routine(s,a,c);
  if(on.weather)v.weather=weather(s,c);
  if(on.inventory&&bag(a).length)v.inventory=bag(a).slice();
  if(on.activity&&flags.staged&&life.job)v.cooking={remaining:life.job.left,inReach:life.job.node===a.node&&distance(a,life.job)===1};
  if(on.thoughts)v.previousThought=life.thoughts?.findLast(t=>t.enabled!==false)?.text;
  // Do not pay for empty descriptions or the whole catalog on every turn.
  v.actionCatalog=v.actionCatalog.slice(0,12);
  if(!v.request&&!v.activity&&!v.nearby.length)v.actionCatalog=v.actionCatalog.filter(o=>o.self);
  if(v.nearby.length>8){
    const focus=new Set([v.request?.from,v.activity?.with,v.controlled]);
    v.nearby.sort((a,b)=>Number(focus.has(b.id))-Number(focus.has(a.id))||a.distance-b.distance);
    v.nearby.length=8;
  }
  return v;
}
export function proposal(v,c,view){
  const {on,flags}=c,out={};
  if(on.memory&&flags.journal&&flags.rumor&&flags.gossip&&v.shareRumor===true)out.shareRumor=true;
  if(on.needs&&view.needGuide&&v.needChanges)out.needChanges=Object.fromEntries(Object.keys(view.needGuide)
    .filter(k=>Number.isInteger(v.needChanges[k])).map(k=>[k,v.needChanges[k]]));
  if(on.thoughts)out.thought=clean(v.thought,300);
  if(on.intentions&&['continue','change','pause','abandon','resume'].includes(v.intention?.decision)){
    out.intention={decision:v.intention.decision,goal:clean(v.intention.goal),next:clean(v.intention.next),private:clean(v.intention.private)};
  }
  const m=v.memory;
  if(on.memory&&flags.journal&&kinds.includes(m?.kind)&&flags[m.kind]&&clean(m.text)){
    out.memory={text:clean(m.text,240),kind:m.kind,importance:clamp(m.importance),confidence:clamp(m.confidence)};
  }
  if(on.inventory&&view.inventory?.some(i=>i.id===v.item))out.item=v.item;
  return out;
}
export function learn(s,a,c,d,sources,place){
  if(c.on.needs&&d.needChanges)shiftCustom(s,a,'needs',d.needChanges);
  if(!d.thought&&!d.memory&&!d.intention)return;
  const life=a.life??={};
  if(c.on.thoughts&&d.thought){
    (life.thoughts??=[]).push({turn:s.turn,text:d.thought,sources,at:sources.at(-1)??s.sequence});
    life.thoughts=life.thoughts.slice(-16);
  }
  if(c.on.memory&&d.memory&&c.flags.journal&&c.flags[d.memory.kind]){
    const list=life.memories??=[];
    if(!list.some(e=>e.text===d.memory.text&&e.kind===d.memory.kind)){
      const source=a.memory.findLast(e=>e.from!==a.id&&e.kind==='say'&&sources.includes(e.id));
      list.push({...d.memory,turn:s.turn,place,source:source?.name||'self',sources});
      if(list.length>96)list.shift();
    }
  }
  if(c.on.intentions&&d.intention){
    const {decision,...fields}=d.intention;
    const enduring=life.intent?.long?{long:life.intent.long}:{};
    if(decision==='abandon'){
      if(enduring.long)life.intent=enduring;
      else delete life.intent;
    }
    else life.intent={...(decision==='change'?enduring:life.intent),...Object.fromEntries(Object.entries(fields).filter(([,v])=>v)),paused:decision==='pause'};
  }
}
export function socialSnapshot(a){
  return {position:[a.x,a.y],goal:a.goal,mood:a.mood,route:a.plan?.action,relationships:{...a.relations},
    effects:a.effects.map(e=>e.id),items:bag(a).map(i=>i.name),memories:a.life?.memories?.length||0,needs:{...a.life?.needs}};
}

// Only the exact line delivered to a listener can propagate as hearsay.
// Never copy the speaker's private memory or expose the unspoken truth.
export function spread(s,a,audience,text){
  for(const id of audience){
    if(id===a.id)continue;
    const b=s.people[id],list=((b.life??={}).memories??=[]);
    const quote=clean(text,240);
    if(list.some(e=>e.kind==='rumor'&&e.source===a.name&&e.text===quote))continue;
    list.push({kind:'rumor',text:quote,turn:s.turn,source:a.name,importance:60,
      confidence:Math.min(85,relation(b,a.id)[1]),sources:[s.sequence]});
    if(list.length>96)list.shift();
  }
}
