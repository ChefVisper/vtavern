import {identity,mainId} from './scene.js';
import {record,local,locationName} from './world.js';
import {sees} from './vision.js';
import {whereabouts,surroundings} from './spatial.js';
import {placeRule} from './prompt.js';
import {queuePart} from './journal.js';
import {parseLine,formatPart} from './roleplay.js';
import {live,visibleToUser,narrator,godKnowledge,fixNarration,witnessed,eventText} from './perspective.js';
import {clothingLore} from './appearance.js';
import {requestProse} from './providers.js';

// Author prose is attributed to the selected actor for sensory delivery.
// It never impersonates a player command or spends another actor's AP.
export function writeScene(s,id,text,target='',author=true){
  const a=s.people[id],recipient=s.people[target];
  if(!a||a.node!==s.node||!visibleToUser(s,a))return false;
  const batch=s.sequence+1,parts=parseLine(text);
  for(const part of parts){
    const audience=record(s,a,part.text,part.kind,target);
    const entry=s.log.at(-1);
    if(entry?.id===s.sequence){entry.batch=batch;if(author)entry.author=true}
    if(!author||!recipient||recipient===a||target===s.controlled||!audience.has(target)||!['say','act'].includes(part.kind))continue;
    const prior=s.pending[target];
    if(prior&&prior.from!==id)continue;
    const line=prior??{from:id,speech:'',actions:'',directed:true};
    queuePart(s,line,{...part,id:s.sequence});s.pending[target]=line;
  }
  return parts.length>0;
}

function writingSpace(s,a,observer,first,c){
  if(first){
    // Appending to a past message should use the message's last tile,
    // never the speaker's later position or the current furniture.
    if(observer!==a||c&&!c.on.location)return {};
    let last=first;
    for(let i=s.log.indexOf(first)+1;i<s.log.length;i++){
      const e=s.log[i];
      if(e.turn!==first.turn||e.from!==a.id||e.batch!==first.batch)break;
      last=e;
    }
    return last.at?{region:last.at.region,place:last.at.place}:{};
  }
  if(!visibleToUser(s,a)||a!==observer&&c&&!c.on.vision)return {};
  const here=whereabouts(s,a,c);
  if(a!==observer)delete here.travel;
  const {objects,blocks}=surroundings(s,a,c,observer);
  if(here.place&&(!c||c.on.vision))here.nearby=local(s)
    .filter(b=>b!==a&&sees(s,a,b)&&(a===observer||sees(s,observer,b))).slice(0,8)
    .map(b=>({name:identity(s,b),place:locationName(s,b)}));
  return {...here,blocks,objects:objects.slice(0,8)};
}
export function writingContext(s,id,prefix,first,director){
  const a=s.people[id],p=s.people[s.controlled];
  if(!a)throw Error('The original speaker is no longer available.');
  const observer=live(s)?p:a;
  const end=first?s.log.indexOf(first):s.log.length;
  const allKnown=s.options.rp==='god'&&a===p;
  const recent=s.log.slice(0,end).filter(e=>allKnown||witnessed(e,observer.id)).slice(-10)
    .map(e=>({from:e.from,speaker:s.people[e.from]?identity(s,s.people[e.from]):e.name,
      text:formatPart({...e,text:eventText(s,e)}).slice(0,420)}));
  const space=writingSpace(s,a,observer,first,director?.version===2?director:null);
  return {prefix:prefix.slice(-2400),recent,...space,main:identity(s,s.people[mainId(s)]),narration:narrator(s,a),
    actor:identity(s,a),controlled:identity(s,p),voice:a.include&&a===observer?{
      personality:a.personality?.slice(0,400),example:a.example?.slice(0,400)}:undefined,
    godKnowledge:first?undefined:godKnowledge(s,a),
    outfit:!first&&visibleToUser(s,a)?clothingLore(s,a,a===observer):undefined,
    style:s.options.tone,pace:s.options.pace};
}
export async function continueText(config,s,id,prefix,first,signal){
  const data=writingContext(s,id,prefix,first,config.director);
  let system='Complete a fictional chat message. Return only the new prose as plain text. No JSON, speaker labels or code fences. Finish the exact prefix naturally without repeating it. Match its language and tense. Use plain actions, quoted dialogue, *sounds*. Use observable behavior only. Write for narration.actor only. If this is the controlled character, you may decide for them in this draft alone. Respect narration.rule, outfit and recent evidence. Keep it to one brief beat.';
  if(data.place)system+=' '+placeRule;
  if(data.objects?.length)system+=' Only touch props in reach at this location.';
  let suffix=(await requestProse(config,system,data,signal)).trim();
  const echo=data.prefix.trim();
  if(echo&&suffix.startsWith(echo))suffix=suffix.slice(echo.length).trim();
  if(!suffix)throw Error('The model returned no continuation.');
  return prefix+(prefix&&!/\s$/.test(prefix)&&!/^([,.!?]|[’'])/u.test(suffix)?' ':'')+suffix;
}

// Restrict the separate player response channel to explicitly opted-in turns.
export function playerResponse(s,a,v,view){
  if(!s.options.allowControl||!view.playerResponse||a.id===s.controlled||typeof v.playerResponse!=='string')return;
  const player=s.people[s.controlled];
  return parseLine(v.playerResponse.slice(0,800)).map(part=>part.kind==='act'?fixNarration(s,player,part.text):formatPart(part)).join(' ');
}
