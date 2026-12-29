import {identity,mainId} from './scene.js';
import {sees} from './vision.js';

export const live=s=>s.options.rp==='live';
export const visibleToUser=(s,a)=>a&&(!live(s)||a.id===s.controlled||sees(s,s.people[s.controlled],a));
export const witnessed=(e,id)=>!e.audience||e.audience.includes(id);
export const visibleLog=s=>live(s)?s.log.filter(e=>witnessed(e,s.controlled)):s.log;

// A reader's view is never an NPC's observation history. Thought rows are
// projected on demand so disabling or removing one also updates the log.
export function readerLog(s){
  const entries=visibleLog(s);
  const privateRows=[];
  for(const a of Object.values(s.people)){
    if(live(s)&&a.id!==s.controlled)continue;
    for(const thought of a.life?.thoughts||[]){
      if(thought.enabled===false||thought.turn<(entries[0]?.turn??0))continue;
      privateRows.push({turn:thought.turn,id:thought.at??Number.MAX_SAFE_INTEGER,from:a.id,kind:'thought',text:thought.text});
    }
  }
  if(!privateRows.length)return entries;
  // A revised chat message receives fresh event IDs but keeps its place.
  const pending=privateRows.sort((u,v)=>v.turn-u.turn||v.id-u.id),rows=[];
  for(const entry of entries){
    while(pending.length){
      const thought=pending.at(-1);
      if(thought.turn>entry.turn||thought.turn===entry.turn&&thought.id>=(entry.batch??entry.id))break;
      rows.push(pending.pop());
    }
    rows.push(entry);
  }
  return rows.concat(pending.reverse());
}
export function narrator(s,a){
  const main=mainId(s);
  return {actor:a.id,speaker:identity(s,a),main,subject:a.id===main?'you':identity(s,a),person:a.id===main?2:3,
    rule:'Only actor speaks and acts. In prose, you/your refers exclusively to main. '+(a.id===main?'Narrate this actor in second person.':'Narrate this actor in third person by name or pronoun.')+' Quoted speech uses natural pronouns.'};
}
// Correct unambiguous actor subjects without rewriting quotations or objects.
const escapeRe=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function second(verb){
  const w=verb.toLowerCase();
  return {am:'are',is:'are',was:'were',has:'have',does:'do',goes:'go',says:'say',lies:'lie',dies:'die'}[w]||
    (/ies$/.test(w)?w.slice(0,-3)+'y':/(?:sh|ch|ss|x|zz)es$/.test(w)?w.slice(0,-2):/[^s]s$/.test(w)?w.slice(0,-1):w);
}
const present=/^(?:accept|answer|approach|ask|begin|blink|bring|call|catch|choose|close|come|cross|decide|do|drop|feel|find|fold|follow|get|give|glance|go|grab|grin|have|head|hear|hold|hug|kiss|laugh|lay|lean|leave|lift|look|lower|make|move|nod|notice|offer|open|pick|place|pull|push|raise|reach|reply|return|roll|run|say|see|shake|shift|shrug|sit|smile|speak|stand|stare|start|step|stop|take|tell|think|tilt|touch|try|turn|walk|want|watch|wave|whisper|wink|write)$/i;
function third(verb){
  const w=verb.toLowerCase();
  const special={am:'is',are:'is',were:'was',have:'has',do:'does',go:'goes'};
  if(Object.hasOwn(special,w))return special[w];
  if(!present.test(w))return verb;
  return /[^aeiou]y$/.test(w)?w.slice(0,-1)+'ies':/(?:s|x|ch|sh|z)$/.test(w)?w+'es':w+'s';
}
function explicitSubject(text,name,pattern){
  return text.replace(pattern,(_,start,verb)=>start+name+' '+third(verb));
}
// Rebase old narrative references for the prompt only. The journal and
// quotation text retain their original POV for editing and undo.
export function eventText(s,e){
  if(!e.pov||e.pov===mainId(s)||!['act','intent','scene'].includes(e.kind))return e.text;
  const prior=s.people[e.pov],name=prior?identity(s,prior):'the former protagonist';
  return explicitSubject(e.text,name,/(^|[.!?]\s+)you\s+([a-z]+)\b/giu)
    .replace(/\b(?:yourself|yours|your|you)\b/gi,w=>/^yours?$/i.test(w)?name+'’s':name);
}
export function factText(s,f){
  if(!f.event||!f.text.startsWith('You said “'))return f.text;
  const speaker=s.people[f.from||s.log.find(e=>e.id===f.event)?.from];
  return speaker?identity(s,speaker)+f.text.slice(3):f.text;
}
export function pendingActions(s,line){
  if(!line?.actions||!line.events?.length)return line?.actions;
  const parts=line.events.filter(e=>e.kind==='act');
  if(!parts.length)return line.actions;
  const old=parts.some(e=>e.pov&&e.pov!==mainId(s));
  return old?parts.map(e=>eventText(s,e)).join(' ').slice(-2400):line.actions;
}
export function fixNarration(s,a,text){
  const main=s.people[mainId(s)],name=identity(s,main);
  if(!name)return text;
  // Expand opening contractions before inflection. Dialogue is handled on a separate channel.
  text=text.replace(/^I['’]m\b/,'I am').replace(/^You['’]re\b/i,'You are');
  const subject=a.id===main.id?'(?:'+escapeRe(name)+'|she|he|I|they)':escapeRe(name);
  const start=new RegExp('(^|[.!?]\\s+)'+subject+'\\s+([a-z]+)\\b','giu');
  let out=text.replace(start,(_,p,v)=>p+'You '+second(v));
  if(name!=='You'&&name!=='you'){
    const ref=new RegExp('(?<![\\p{L}\\d])'+escapeRe(name)+"(['’]s)?(?![\\p{L}\\d])",'gu');
    out=out.replace(ref,(_,poss)=>poss?'your':'you');
  }
  if(a.id!==main.id){
    const actor=identity(s,a);
    out=explicitSubject(out,actor,/(^|[.!?]\s+)I\s+([a-z]+)\b/gu);
    // Beat's opening subject is the speaker. Keep object references to
    // "you" and leave any later player decisions to the agency guard.
    if(/^you\s/i.test(text))out=out.replace(/^You\s+([a-z]+)\b/iu,(match,verb)=>{
      if(/^(?:choose|decide|want|feel|think)$/i.test(verb))return match;
      return present.test(verb)||/^(?:are|were|can|will|would|have|had|did|stood|sat|took|went|saw|said|[a-z]+ed)$/i.test(verb)
        ?actor+' '+third(verb):match;
    });
  }
  return out;
}

// Only the controlled character receives this context during God mode.
// Switching control never copies it to the next actor's personal memory.
export function godKnowledge(s,a){
  if(s.options.rp!=='god'||a.id!==s.controlled)return;
  return Object.values(s.people).filter(b=>b!==a).map(b=>({
    id:b.id,name:identity(s,b),position:[b.node,b.x,b.y],goal:b.goal,mood:b.mood,
    intentions:b.life?.intent,thought:b.life?.thoughts?.findLast(t=>t.enabled!==false)?.text,
    knowledge:b.life?.memories?.filter(m=>m.enabled!==false).slice(-8).map(m=>m.text),pins:b.pins,
    feelings:b.relations,customFeelings:b.life?.feelings,needs:b.life?.needs,dna:b.life?.dna,
    observations:b.memory.slice(-4).map(e=>eventText(s,e).slice(0,180))
  }));
}

// Guard common attempts to write the player's choices inside an NPC beat.
// Speech is kept separate, so an NPC can still ask “Will you come with me?”
export function restrictBeat(s,a,text){
  const p=s.people[s.controlled];
  if(p===a)return text;
  const subject=p.id===mainId(s)?'you':escapeRe(identity(s,p));
  const starts=new RegExp('^'+subject+'\\s+(?:decide|choose|agree|refuse|say|reply|walk|smile|nod|kiss|answer|reach|turn|take|give|grab|stand|sit|feel|think|want|accept|follow|leave|whisper|laugh|step|hug|open|close|look|move|begin|start|speak|ask|tell|run|pull|push|lean|shout|respond|return|shake|raise|promise|wave|hand)\\w*\\b','iu');
  return text.split(/(?<=[.!?])\s+/u).filter(line=>!starts.test(line)).join(' ');
}
