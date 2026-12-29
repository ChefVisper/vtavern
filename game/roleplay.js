import {shiftCustom} from './traits.js';
import {sees} from './vision.js';
import {dimensions,relation} from './world.js';

// Only dialogue reaches the speech channel. A starred sound can be heard,
// while a highlighted detail stays visual and never issues movement orders.
export const audible=kind=>kind==='say'||kind==='sound';
export function cueKind(text){
  const sound=/\b(?:sounds?|noise|clicks?|clacks?|clinks?|clangs?|thuds?|knocks?|taps?|bangs?|rustl\w*|footsteps?|swish|whoosh|sigh\w*|snap\w*|crash\w*|smash\w*|creak\w*|whistl\w*|whispers?|rings?|rattl\w*|gasps?|cough\w*|laugh\w*|chuckl\w*|drip\w*|splash\w*|hiss\w*|tick\w*|squeak\w*|rumbl\w*|boom|bam|crack\w*|ding|beep|buzz\w*|patter\w*|tık|tak|pat|çat|güm)\b|ses[iı]?(\s|$)|çıt|gürült|tıkırt|fısılt|vızılt|gıcır|şangır|kahkaha|öksür|hışırt|çınla|uğult|ıslık|şırılt/iu;
  return sound.test(text)?'sound':'cue';
}
export function parseLine(text){
  const parts=[];
  const add=(kind,value)=>{
    value=value.trim();
    if(value)parts.push({kind,text:value});
  };
  const re=/"([^"]+)"|“([^”]+)”|\*([^*]+)\*/gu;
  let offset=0;
  for(const m of text.matchAll(re)){
    add('act',text.slice(offset,m.index));
    if(m[3])add(cueKind(m[3]),m[3]);else add('say',m[1]||m[2]);
    offset=m.index+m[0].length;
  }
  add('act',text.slice(offset));return parts;
}
export function formatPart({kind,text}){
  if(kind==='say')return '“'+text+'”';
  if(kind==='sound'||kind==='cue')return '*'+text+'*';
  return text;
}
export function remember(a,text,turn,origin={}){
  const value=String(text).trim().slice(0,220);
  if(!value||a.facts.some(f=>f.text===value))return;
  a.facts.push({turn,text:value,...origin});
  if(a.facts.length>96)a.facts.shift();
}
export function recall(a){
  const tokens=t=>new Set(t.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]);
  const cues=tokens(a.memory.slice(-4).map(e=>e.text).join(' '));
  const ranked=a.facts.map((f,i)=>({f,score:i/100+[...tokens(f.text)].filter(w=>cues.has(w)).length*2}));
  return ranked.sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.f).sort((a,b)=>a.turn-b.turn);
}
export function shiftBond(s,a,change){
  if(!change||!Object.hasOwn(s.people,change.target)||a.locked['bond:'+change.target])return false;
  const other=s.people[change.target];
  if(other===a||!sees(s,a,other)||!change.delta||typeof change.delta!=='object')return false;
  const values=relation(a,other.id).slice();
  let applied=false;
  for(const [i,name] of dimensions.entries()){
    const d=change.delta[name];
    if(!Number.isInteger(d)||!d)continue;
    const next=Math.min(100,Math.max(0,values[i]+Math.max(-5,Math.min(5,d))));
    if(next!==values[i]){values[i]=next;applied=true}
  }
  if(applied)a.relations[other.id]=values;
  return shiftCustom(s,a,'feelings',change.delta,other.id)||applied;
}
// Action-first model output. Legacy mixed replies use the same grammar
// as the composer, including silent passages without quotation marks.
export function modelReply(v){
  const clean=value=>typeof value==='string'?value.trim().slice(0,3000):'';
  const parts=[];
  const append=(kind,value)=>{
    const text=clean(value);
    if(text&&parts.length<14)parts.push({kind,text});
  };
  const narrative=value=>{
    for(const part of parseLine(clean(value)))append(part.kind,part.text);
  };
  // Some adapters keep the physical prose under a legacy field name.
  const beat=clean(v.beat)||clean(v.act)||clean(v.narration)||clean(v.behavior);
  if(beat&&beat!==clean(v.reply))narrative(beat);
  append('sound',clean(v.sound).replace(/^\*|\*$/g,''));
  if(clean(v.reply))narrative(v.reply);
  else{
    const speech=clean(v.say);
    if(/["“][^"”]+["”]/.test(speech))narrative(speech);
    else append('say',speech);
  }
  narrative(v.after);
  const join=kind=>parts.filter(o=>o.kind===kind).map(o=>o.text).join(' ');
  return {parts,say:join('say'),act:join('act')};
}

// An empty quote, a stray period and a speaker label are not narration.
export function hasNarration(part){
  if(part.kind!=='act')return false;
  const text=part.text.trim();
  return !text.endsWith(':')&&/\p{L}/u.test(text)&&!/^(?:none|null|n\/a|wait|action|beat|silence)[.!]?$/i.test(text);
}

// Last resort for models that return only dialogue or cues. Keep the
// character on their tile, without inventing props, contact or a decision.
export function physicalBeat(a,subject,turn,action){
  const poses=a.lying?[
    'shifts slightly, settling onto one shoulder.',
    'rests one hand against the other.',
    'draws one elbow closer to the body.'
  ]:a.seated?[
    'leans forward, forearms resting on both knees.',
    'settles back in the seat.',
    'shifts in the seat and straightens up.'
  ]:[
    'shifts weight from one foot to the other.',
    'loosens a shoulder with a small roll.',
    'folds both hands together for a moment.',
    'straightens up and takes a slow breath.',
    'rubs a thumb across the opposite palm.'
  ];
  if(!a.lying&&!a.seated&&action==='approach')poses.unshift('leans forward, ready to step closer.');
  const start=(turn+a.look)%poses.length;
  const choices=poses.slice(start).concat(poses.slice(0,start));
  const phrase=choices.find(t=>!a.memory.slice(-10).some(e=>e.from===a.id&&e.text.endsWith(t)))||choices[0];
  return subject+' '+(subject==='You'?phrase.replace(/^(\w+)s\b/,'$1'):phrase);
}
